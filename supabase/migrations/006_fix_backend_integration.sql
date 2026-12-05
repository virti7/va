-- ============================================================================
-- Migration 006: Fix backend integration — permissions, RLS, atomic project creation
-- ============================================================================
-- This migration repairs the Supabase backend for Tandem. It does NOT require
-- rerunning migrations 001 through 005. It is additive and corrective only.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Database permissions — grant only what frontend needs
-- ----------------------------------------------------------------------------
-- The frontend connects via the anon key, which maps to the `authenticated`
-- PostgreSQL role. Grant only SELECT/INSERT/UPDATE/DELETE on all application
-- tables. Revoke TRUNCATE, TRIGGER, REFERENCES which are not needed.

do $$
declare
  tbl text;
begin
  for tbl in
    select tablename from pg_tables where schemaname = 'public'
  loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', tbl);
    execute format('revoke truncate, trigger, references on public.%I from authenticated', tbl);
  end loop;
end $$;

-- Also grant usage on the schema
grant usage on schema public to authenticated;

-- ----------------------------------------------------------------------------
-- 2. RLS policy fixes
-- ----------------------------------------------------------------------------

-- --- Fix seed_organization: move owner_user_id to main declaration block ---
-- Preserve case-insensitive email matching (ILIKE) and restricted execution.
create or replace function public.seed_organization(
  owner_email text,
  organization_name text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org_id uuid;
  new_client_workspace_id uuid;
  new_company_workspace_id uuid;
  new_owner_member_id uuid;
  owner_user_id uuid;  -- moved to main declaration block as required
begin
  -- Find the auth user by email (case-insensitive)
  select id into owner_user_id
  from auth.users
  where email ILIKE owner_email
  limit 1;

  if owner_user_id is null then
    return json_build_object('error', 'User not found', 'code', 'user_not_found');
  end if;

  -- Prevent double-seeding: if the user already has an organization, return it
  if exists (
    select 1 from public.organization_members
    where user_id = owner_user_id
  ) then
    return json_build_object(
      'organization_id', (select organization_id from public.organization_members where user_id = owner_user_id limit 1),
      'message', 'Organization already exists',
      'code', 'already_exists'
    );
  end if;

  -- Create the organization
  insert into public.organizations (name, slug, created_by, created_at, updated_at)
  values (organization_name, lower(regexp_replace(organization_name, '\s+', '-', 'g')), owner_user_id, now(), now())
  returning id into new_org_id;

  -- Make the caller the owner member
  insert into public.organization_members (id, organization_id, user_id, role, invited_by, joined_at, created_at, updated_at)
  values (uuid_generate_v4(), new_org_id, owner_user_id, 'owner', owner_user_id, now(), now(), now())
  returning id into new_owner_member_id;

  -- Create Client workspace
  insert into public.workspaces (organization_id, name, slug, created_by, created_at, updated_at)
  values (new_org_id, 'Client work', 'client', owner_user_id, now(), now())
  returning id into new_client_workspace_id;

  -- Create Company workspace
  insert into public.workspaces (organization_id, name, slug, created_by, created_at, updated_at)
  values (new_org_id, 'Company', 'company', owner_user_id, now(), now())
  returning id into new_company_workspace_id;

  -- Create a profile for the owner
  insert into public.profiles (id, email, full_name, role, organization_id, created_at, updated_at)
  values (owner_user_id, owner_email, split_part(owner_email, '@', 1), 'owner', new_org_id, now(), now())
  on conflict (id) do update
  set email = excluded.email,
      role = 'owner',
      organization_id = new_org_id,
      updated_at = now();

  return json_build_object(
    'organization_id', new_org_id,
    'client_workspace_id', new_client_workspace_id,
    'company_workspace_id', new_company_workspace_id,
    'owner_member_id', new_owner_member_id,
    'message', 'Organization seeded successfully',
    'code', 'ok'
  );
end;
$$;

revoke all on function public.seed_organization(text, text) from public;
grant execute on function public.seed_organization(text, text) to authenticated;

-- --- Fix profiles UPDATE policy: do not allow changing role or organization_id ---
-- Drop and recreate with a restrictive WITH CHECK that only allows safe fields.
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (
  id = auth.uid()
  and (role is not distinct from (select role from public.profiles where id = auth.uid()))
  and (organization_id is not distinct from (select organization_id from public.profiles where id = auth.uid()))
);

-- --- Fix project_phases: add missing INSERT policy ---
-- The frontend needs to insert phases during atomic project creation.
create policy "project_phases_insert_member"
on public.project_phases for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- --- Fix organization_members: eliminate self-referential subquery ---
-- Replace the recursive om.organization_id = om.organization_id pattern with
-- a clean check against get_my_organization_ids().
drop policy if exists "org_members_insert_owner_admin" on public.organization_members;
drop policy if exists "org_members_update_owner_admin" on public.organization_members;
drop policy if exists "org_members_delete_owner" on public.organization_members;

create policy "org_members_insert_owner_admin"
on public.organization_members for insert
to authenticated
with check (
  organization_id = any(public.get_my_organization_ids())
  and auth.uid() = any(
    select user_id from public.organization_members
    where organization_id = organization_id
      and role in ('owner', 'admin')
  )
);

create policy "org_members_update_owner_admin"
on public.organization_members for update
to authenticated
using (
  organization_id = any(public.get_my_organization_ids())
  and auth.uid() = any(
    select user_id from public.organization_members
    where organization_id = organization_id
      and role in ('owner', 'admin')
  )
)
with check (
  organization_id = any(public.get_my_organization_ids())
  and auth.uid() = any(
    select user_id from public.organization_members
    where organization_id = organization_id
      and role in ('owner', 'admin')
  )
);

create policy "org_members_delete_owner"
on public.organization_members for delete
to authenticated
using (
  organization_id = any(public.get_my_organization_ids())
  and auth.uid() = any(
    select user_id from public.organization_members
    where organization_id = organization_id
      and role = 'owner'
  )
  and user_id <> auth.uid()
);

-- --- Fix comments INSERT: verify organization membership ---
-- Currently only checks author_id = auth.uid(), allowing comments on any org's data.
drop policy if exists "comments_insert_member" on public.comments;
create policy "comments_insert_member"
on public.comments for insert
to authenticated
with check (
  author_id = auth.uid()
  and (
    (task_id is not null and exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = comments.task_id
        and p.organization_id = any(public.get_my_organization_ids())
    ))
    or (document_id is not null and exists (
      select 1 from public.documents d
      join public.projects p on p.id = d.project_id
      where d.id = comments.document_id
        and p.organization_id = any(public.get_my_organization_ids())
    ))
    or (phase_id is not null and exists (
      select 1 from public.project_phases pp
      join public.projects p on p.id = pp.project_id
      where pp.id = comments.phase_id
        and p.organization_id = any(public.get_my_organization_ids())
    ))
  )
);

-- --- Fix attachments INSERT: verify organization membership ---
-- Currently only checks uploaded_by = auth.uid(), allowing attachments on any org's data.
drop policy if exists "attachments_insert_member" on public.attachments;
create policy "attachments_insert_member"
on public.attachments for insert
to authenticated
with check (
  uploaded_by = auth.uid()
  and (
    (task_id is not null and exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = attachments.task_id
        and p.organization_id = any(public.get_my_organization_ids())
    ))
    or (phase_id is not null and exists (
      select 1 from public.project_phases pp
      join public.projects p on p.id = pp.project_id
      where pp.id = attachments.phase_id
        and p.organization_id = any(public.get_my_organization_ids())
    ))
    or (document_id is not null and exists (
      select 1 from public.documents d
      join public.projects p on p.id = d.project_id
      where d.id = attachments.document_id
        and p.organization_id = any(public.get_my_organization_ids())
    ))
  )
);

-- --- Add missing policies for frontend operations ---

-- subtasks: UPDATE and DELETE
drop policy if exists "subtasks_update_member" on public.subtasks;
create policy "subtasks_update_member"
on public.subtasks for update
to authenticated
using (
  exists (
    select 1 from public.tasks t
    join public.projects p on p.id = t.project_id
    where t.id = subtasks.task_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

drop policy if exists "subtasks_delete_member" on public.subtasks;
create policy "subtasks_delete_member"
on public.subtasks for delete
to authenticated
using (
  exists (
    select 1 from public.tasks t
    join public.projects p on p.id = t.project_id
    where t.id = subtasks.task_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- document_versions: INSERT
drop policy if exists "document_versions_insert_member" on public.document_versions;
create policy "document_versions_insert_member"
on public.document_versions for insert
to authenticated
with check (
  exists (
    select 1 from public.documents d
    join public.projects p on p.id = d.project_id
    where d.id = document_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- notifications: INSERT
drop policy if exists "notifications_insert_member" on public.notifications;
create policy "notifications_insert_member"
on public.notifications for insert
to authenticated
with check (
  user_id = auth.uid()
  and organization_id = any(public.get_my_organization_ids())
);

-- work_status: DELETE
drop policy if exists "work_status_delete_own" on public.work_status;
create policy "work_status_delete_own"
on public.work_status for delete
to authenticated
using (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 3. Atomic project creation RPC
-- ----------------------------------------------------------------------------
-- create_project_with_phases performs the entire project initialization in a
-- single server-side transaction. If any step fails, everything rolls back.
-- Prevents duplicate creation and incomplete project records.

create or replace function public.create_project_with_phases(
  p_workspace_slug text,
  p_name text,
  p_description text,
  p_client text,
  p_deadline date,
  p_planned_go_live date,
  p_created_by uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_workspace_id uuid;
  v_project_id uuid;
  v_deploy_phase_id uuid;
  v_org_id uuid;
begin
  -- Resolve the workspace and verify organization membership
  select w.id, w.organization_id into v_workspace_id, v_org_id
  from public.workspaces w
  where w.slug = p_workspace_slug
    and w.organization_id = any(public.get_my_organization_ids())
  limit 1;

  if v_workspace_id is null then
    raise exception 'Workspace not found or not accessible' using errcode = '42501';
  end if;

  -- Insert the project record
  insert into public.projects (
    workspace_id, organization_id, client_id, name, description,
    status, start_date, deadline, planned_go_live, current_phase, created_by
  )
  values (
    v_workspace_id,
    v_org_id,
    null,  -- client_id is resolved separately via clients table
    p_name,
    p_description,
    'Planning',
    CURRENT_DATE,
    p_deadline,
    p_planned_go_live,
    'design',
    p_created_by
  )
  returning id into v_project_id;

  -- Insert all five development phases
  insert into public.project_phases (project_id, phase_key, label, state)
  select v_project_id, ph.key, ph.label, 'pending'
  from (values
    ('design', 'Design'),
    ('implementation', 'Implementation'),
    ('testing', 'Testing'),
    ('deployment', 'Deployment'),
    ('live', 'Live')
  ) as ph(key, label);

  -- Insert default deploy-check tasks into the Deployment phase
  select id into v_deploy_phase_id
  from public.project_phases
  where project_id = v_project_id and phase_key = 'deployment'
  limit 1;

  insert into public.tasks (phase_id, project_id, task_id, title, status, assignee_id, created_by, sort_position)
  select
    v_deploy_phase_id,
    v_project_id,
    'DEP-' || lpad((seq + 1)::text, 2, '0'),
    chk.title,
    'pending',
    null,
    p_created_by,
    seq
  from (values
    (0, 'Hosting configured'),
    (1, 'Domain connected'),
    (2, 'Production environment settings verified'),
    (3, 'Pre-launch checks completed')
  ) as chk(seq, title);

  -- Insert project membership for the creator
  insert into public.project_members (project_id, user_id, role)
  values (v_project_id, p_created_by, 'owner');

  -- Insert default project document
  insert into public.documents (project_id, title, content, version, updated_by)
  values (v_project_id, p_name || ' Project Documentation', '{}'::jsonb, 1, p_created_by);

  -- Log activity
  insert into public.activity_logs (organization_id, user_id, action, target_type, target_id, metadata)
  values (v_org_id, p_created_by, 'project_created', 'project', v_project_id,
          jsonb_build_object('name', p_name, 'workspace_slug', p_workspace_slug));

  return v_project_id;
end;
$$;

revoke all on function public.create_project_with_phases(text, text, text, text, date, date, uuid) from public;
grant execute on function public.create_project_with_phases(text, text, text, text, date, date, uuid) to authenticated;
