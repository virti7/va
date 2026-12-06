-- ============================================================================
-- Migration 007: Repair partner access, task assignment, and realtime sync
-- ============================================================================
-- Run this in the Supabase SQL Editor AFTER migrations 001-006.
--
-- This migration is additive and non-destructive:
--   * It never deletes projects, tasks, users, profiles, or organizations.
--   * It never disables RLS and never grants service-role access.
--   * It repairs missing project_members rows so both organization members can
--     update shared tasks (assignment, completion, editing, deletion).
--   * It keeps future shared projects in sync with organization membership.
--   * It is safe to re-run: every object is created with IF NOT EXISTS /
--     CREATE OR REPLACE / DROP ... IF EXISTS semantics.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Member directory RPC
-- ----------------------------------------------------------------------------
-- Resolves organization members from organization_members + auth.users, with a
-- LEFT JOIN to profiles. This keeps the partner visible even if their profile
-- row has a stale or null organization_id. Callable only by members of the org.
create or replace function public.get_organization_members(p_organization_id uuid)
returns table (
  user_id uuid,
  email text,
  full_name text,
  role text,
  joined_at timestamptz
)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1
    from public.organization_members me
    where me.organization_id = p_organization_id
      and me.user_id = auth.uid()
  ) then
    return;
  end if;

  return query
  select
    om.user_id,
    au.email::text,
    coalesce(
      nullif(p.full_name, ''),
      nullif(au.raw_user_meta_data->>'full_name', ''),
      split_part(coalesce(au.email, ''), '@', 1)
    )::text as full_name,
    om.role,
    om.joined_at
  from public.organization_members om
  join auth.users au on au.id = om.user_id
  left join public.profiles p on p.id = om.user_id
  where om.organization_id = p_organization_id
  order by
    case om.role when 'owner' then 0 when 'admin' then 1 else 2 end,
    coalesce(au.email, '');
end;
$$;

revoke all on function public.get_organization_members(uuid) from public;
grant execute on function public.get_organization_members(uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 2. Let organization members read each other's profiles
-- ----------------------------------------------------------------------------
-- The old policy required profiles.organization_id to match. A member whose
-- profile was created without that value was invisible to their partner, which
-- made the header show only one member and the sidebar show "Not connected".
drop policy if exists "profiles_select_own_org" on public.profiles;
create policy "profiles_select_own_org"
on public.profiles for select
to authenticated
using (
  id = auth.uid()
  or organization_id = any(public.get_my_organization_ids())
  or exists (
    select 1
    from public.organization_members om
    where om.user_id = profiles.id
      and om.organization_id = any(public.get_my_organization_ids())
  )
);

-- Safe repair: fill a missing profile.organization_id when the user belongs to
-- exactly one organization. Does not overwrite an existing value.
update public.profiles p
set organization_id = single_org.organization_id,
    updated_at = now()
from (
  select user_id, min(organization_id::text)::uuid as organization_id
  from public.organization_members
  group by user_id
  having count(*) = 1
) as single_org
where p.id = single_org.user_id
  and p.organization_id is null;

-- ----------------------------------------------------------------------------
-- 3. Repair existing project membership
-- ----------------------------------------------------------------------------
-- ROOT CAUSE of "Could not update assignment": tasks UPDATE is guarded by
-- project_members. Projects created before the fix only had the creator as a
-- project member, so the other organization member could read a task but not
-- update it. Add every organization member to every project in that org.
insert into public.project_members (project_id, user_id, role, joined_at)
select
  p.id,
  om.user_id,
  case when p.created_by = om.user_id then 'owner' else om.role end,
  coalesce(om.joined_at, now())
from public.projects p
join public.organization_members om on om.organization_id = p.organization_id
on conflict (project_id, user_id) do nothing;

-- ----------------------------------------------------------------------------
-- 4. Keep future projects and new members in sync
-- ----------------------------------------------------------------------------
-- Every newly created project gets all current organization members. This runs
-- after INSERT and is idempotent with the explicit insert in
-- create_project_with_phases (ON CONFLICT DO NOTHING).
create or replace function public.sync_project_organization_members()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_members (project_id, user_id, role, joined_at)
  select
    new.id,
    om.user_id,
    case when om.user_id = new.created_by then 'owner' else om.role end,
    coalesce(om.joined_at, now())
  from public.organization_members om
  where om.organization_id = new.organization_id
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_projects_sync_org_members on public.projects;
create trigger trg_projects_sync_org_members
after insert on public.projects
for each row execute function public.sync_project_organization_members();

-- When someone joins the organization, add them to the organization's existing
-- shared projects as well.
create or replace function public.sync_new_org_member_projects()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.project_members (project_id, user_id, role, joined_at)
  select
    p.id,
    new.user_id,
    case when p.created_by = new.user_id then 'owner' else new.role end,
    coalesce(new.joined_at, now())
  from public.projects p
  where p.organization_id = new.organization_id
  on conflict (project_id, user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_org_members_sync_projects on public.organization_members;
create trigger trg_org_members_sync_projects
after insert on public.organization_members
for each row execute function public.sync_new_org_member_projects();

-- The trigger above now inserts the creator's membership during the project
-- insert. Make the existing RPC's explicit creator insert idempotent so project
-- creation cannot fail with a duplicate key error.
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
  select w.id, w.organization_id into v_workspace_id, v_org_id
  from public.workspaces w
  where w.slug = p_workspace_slug
    and w.organization_id = any(public.get_my_organization_ids())
  limit 1;

  if v_workspace_id is null then
    raise exception 'Workspace not found or not accessible' using errcode = '42501';
  end if;

  insert into public.projects (
    workspace_id, organization_id, client_id, name, description,
    status, start_date, deadline, planned_go_live, current_phase, created_by
  )
  values (
    v_workspace_id,
    v_org_id,
    null,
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

  insert into public.project_phases (project_id, phase_key, label, state)
  select v_project_id, ph.key, ph.label, 'pending'
  from (values
    ('design', 'Design'),
    ('implementation', 'Implementation'),
    ('testing', 'Testing'),
    ('deployment', 'Deployment'),
    ('live', 'Live')
  ) as ph(key, label);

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

  insert into public.project_members (project_id, user_id, role)
  values (v_project_id, p_created_by, 'owner')
  on conflict (project_id, user_id) do nothing;

  insert into public.documents (project_id, title, content, version, updated_by)
  values (v_project_id, p_name || ' Project Documentation', '{}'::jsonb, 1, p_created_by);

  insert into public.activity_logs (organization_id, user_id, action, target_type, target_id, metadata)
  values (v_org_id, p_created_by, 'project_created', 'project', v_project_id,
          jsonb_build_object('name', p_name, 'workspace_slug', p_workspace_slug));

  return v_project_id;
end;
$$;

revoke all on function public.create_project_with_phases(text, text, text, text, date, date, uuid) from public;
grant execute on function public.create_project_with_phases(text, text, text, text, date, date, uuid) to authenticated;

-- ----------------------------------------------------------------------------
-- 5. Validate assignees against the project organization
-- ----------------------------------------------------------------------------
-- The foreign key only proves the assignee exists in auth.users. This trigger
-- ensures an assigned user is actually a member of the project's organization,
-- while still allowing reassignment and removal (NULL) in both directions.
create or replace function public.validate_task_assignee_organization()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_check boolean;
begin
  if tg_op = 'INSERT' then
    v_check := new.assignee_id is not null;
  else
    v_check := new.assignee_id is not null
               and new.assignee_id is distinct from old.assignee_id;
  end if;

  if v_check then
    if not exists (
      select 1
      from public.projects p
      join public.organization_members om on om.organization_id = p.organization_id
      where p.id = new.project_id
        and om.user_id = new.assignee_id
    ) then
      raise exception 'Assignee must be a member of the project organization'
        using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_tasks_validate_assignee on public.tasks;
create trigger trg_tasks_validate_assignee
before insert or update of assignee_id on public.tasks
for each row execute function public.validate_task_assignee_organization();

-- ----------------------------------------------------------------------------
-- 6. Enable realtime for shared project data
-- ----------------------------------------------------------------------------
-- Tables must be part of the supabase_realtime publication for postgres_changes
-- events to reach the other partner. Adding an existing table raises
-- duplicate_object, which is intentionally ignored so this is re-runnable.
do $$
declare
  tbl text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array array[
      'tasks',
      'projects',
      'project_members',
      'organization_members',
      'profiles',
      'project_phases',
      'updates'
    ]
    loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      exception
        when duplicate_object then null;
        when undefined_table then null;
      end;
    end loop;
  end if;
end $$;

-- Ask PostgREST to pick up the new RPC immediately.
notify pgrst, 'reload schema';

-- ----------------------------------------------------------------------------
-- 7. Verification (optional)
-- ----------------------------------------------------------------------------
-- Uncomment and run these queries after applying the migration to confirm the
-- repair. They are read-only.
--
-- select p.name,
--        count(pm.*) as project_members
-- from public.projects p
-- left join public.project_members pm on pm.project_id = p.id
-- group by p.id, p.name
-- order by p.name;
--
-- select om.organization_id, om.user_id, om.role, p.email, p.full_name
-- from public.organization_members om
-- left join public.profiles p on p.id = om.user_id
-- order by om.organization_id, om.role, p.email;
