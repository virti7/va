-- ============================================================================
-- Migration 002: Row Level Security policies
-- ============================================================================
-- Enable RLS on every table containing private agency data.
-- All policies are scoped to authenticated organization membership.
-- No unrestricted USING (true) policies are used for private data.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper: security-definer function to get the caller's organization memberships.
-- Fixed search path, schema-qualified, restricted execution.
-- ----------------------------------------------------------------------------
create or replace function public.get_my_organization_ids()
returns uuid[]
language plpgsql
security definer
set search_path = public
as $$
declare
  result uuid[];
begin
  select array_agg(organization_id)
  into result
  from public.organization_members
  where user_id = auth.uid();
  return coalesce(result, array[]::uuid[]);
end;
$$;

revoke all on function public.get_my_organization_ids() from public;
grant execute on function public.get_my_organization_ids() to authenticated;

-- ----------------------------------------------------------------------------
-- profiles
-- ----------------------------------------------------------------------------
alter table public.profiles enable row level security;

create policy "profiles_select_own_org"
on public.profiles for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "profiles_insert_own"
on public.profiles for insert
to authenticated
with check (id = auth.uid());

create policy "profiles_update_own"
on public.profiles for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- ----------------------------------------------------------------------------
-- organizations
-- ----------------------------------------------------------------------------
alter table public.organizations enable row level security;

create policy "organizations_select_member"
on public.organizations for select
to authenticated
using (id = any(public.get_my_organization_ids()));

create policy "organizations_insert_owner"
on public.organizations for insert
to authenticated
with check (created_by = auth.uid());

create policy "organizations_update_member"
on public.organizations for update
to authenticated
using (id = any(public.get_my_organization_ids()))
with check (id = any(public.get_my_organization_ids()));

-- ----------------------------------------------------------------------------
-- organization_members
-- ----------------------------------------------------------------------------
alter table public.organization_members enable row level security;

create policy "org_members_select_org"
on public.organization_members for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "org_members_insert_owner_admin"
on public.organization_members for insert
to authenticated
with check (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

create policy "org_members_update_owner_admin"
on public.organization_members for update
to authenticated
using (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
)
with check (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

-- Owner deletion restricted: only owners can remove members (and not themselves as last owner)
create policy "org_members_delete_owner"
on public.organization_members for delete
to authenticated
using (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role = 'owner'
  )
  and user_id <> auth.uid()
);

-- ----------------------------------------------------------------------------
-- invitations
-- ----------------------------------------------------------------------------
alter table public.invitations enable row level security;

create policy "invitations_select_org"
on public.invitations for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "invitations_insert_owner_admin"
on public.invitations for insert
to authenticated
with check (
  organization_id = any(public.get_my_organization_ids())
  and invited_by = auth.uid()
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

create policy "invitations_delete_owner_admin"
on public.invitations for delete
to authenticated
using (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

-- ----------------------------------------------------------------------------
-- workspaces
-- ----------------------------------------------------------------------------
alter table public.workspaces enable row level security;

create policy "workspaces_select_org"
on public.workspaces for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "workspaces_insert_owner_admin"
on public.workspaces for insert
to authenticated
with check (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

create policy "workspaces_update_owner_admin"
on public.workspaces for update
to authenticated
using (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
)
with check (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

-- ----------------------------------------------------------------------------
-- clients
-- ----------------------------------------------------------------------------
alter table public.clients enable row level security;

create policy "clients_select_org"
on public.clients for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "clients_insert_owner_admin"
on public.clients for insert
to authenticated
with check (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.organization_members om
    where om.organization_id = organization_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

-- ----------------------------------------------------------------------------
-- projects
-- ----------------------------------------------------------------------------
alter table public.projects enable row level security;

create policy "projects_select_member"
on public.projects for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "projects_insert_member"
on public.projects for insert
to authenticated
with check (
  organization_id = any(public.get_my_organization_ids())
  and created_by = auth.uid()
);

create policy "projects_update_member"
on public.projects for update
to authenticated
using (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.project_members pm
    where pm.project_id = projects.id and pm.user_id = auth.uid()
  )
)
with check (
  organization_id = any(public.get_my_organization_ids())
  and exists (
    select 1 from public.project_members pm
    where pm.project_id = projects.id and pm.user_id = auth.uid()
  )
);

-- ----------------------------------------------------------------------------
-- project_members
-- ----------------------------------------------------------------------------
alter table public.project_members enable row level security;

create policy "project_members_select_project"
on public.project_members for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "project_members_insert_owner_admin"
on public.project_members for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    join public.organization_members om on om.organization_id = p.organization_id
    where p.id = project_id
      and om.user_id = auth.uid()
      and om.role in ('owner', 'admin')
  )
);

-- ----------------------------------------------------------------------------
-- project_phases
-- ----------------------------------------------------------------------------
alter table public.project_phases enable row level security;

create policy "project_phases_select_project"
on public.project_phases for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "project_phases_update_member"
on public.project_phases for update
to authenticated
using (
  exists (
    select 1 from public.projects p
    join public.project_members pm on pm.project_id = p.id
    where p.id = project_id
      and pm.user_id = auth.uid()
      and p.organization_id = any(public.get_my_organization_ids())
  )
)
with check (
  exists (
    select 1 from public.projects p
    join public.project_members pm on pm.project_id = p.id
    where p.id = project_id
      and pm.user_id = auth.uid()
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- tasks
-- ----------------------------------------------------------------------------
alter table public.tasks enable row level security;

create policy "tasks_select_project"
on public.tasks for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "tasks_insert_member"
on public.tasks for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    join public.project_members pm on pm.project_id = p.id
    where p.id = project_id
      and pm.user_id = auth.uid()
      and p.organization_id = any(public.get_my_organization_ids())
  )
  and created_by = auth.uid()
);

create policy "tasks_update_member"
on public.tasks for update
to authenticated
using (
  exists (
    select 1 from public.projects p
    join public.project_members pm on pm.project_id = p.id
    where p.id = project_id
      and pm.user_id = auth.uid()
      and p.organization_id = any(public.get_my_organization_ids())
  )
)
with check (
  exists (
    select 1 from public.projects p
    join public.project_members pm on pm.project_id = p.id
    where p.id = project_id
      and pm.user_id = auth.uid()
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "tasks_delete_member"
on public.tasks for delete
to authenticated
using (
  exists (
    select 1 from public.projects p
    join public.project_members pm on pm.project_id = p.id
    where p.id = project_id
      and pm.user_id = auth.uid()
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- subtasks
-- ----------------------------------------------------------------------------
alter table public.subtasks enable row level security;

create policy "subtasks_select_task"
on public.subtasks for select
to authenticated
using (
  exists (
    select 1 from public.tasks t
    join public.projects p on p.id = t.project_id
    where t.id = subtasks.task_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "subtasks_insert_member"
on public.subtasks for insert
to authenticated
with check (
  exists (
    select 1 from public.tasks t
    join public.projects p on p.id = t.project_id
    where t.id = subtasks.task_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- documents
-- ----------------------------------------------------------------------------
alter table public.documents enable row level security;

create policy "documents_select_project"
on public.documents for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "documents_insert_member"
on public.documents for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
  and (updated_by is null or updated_by = auth.uid())
);

create policy "documents_update_member"
on public.documents for update
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
)
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- document_versions
-- ----------------------------------------------------------------------------
alter table public.document_versions enable row level security;

create policy "document_versions_select_document"
on public.document_versions for select
to authenticated
using (
  exists (
    select 1 from public.documents d
    join public.projects p on p.id = d.project_id
    where d.id = document_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- updates
-- ----------------------------------------------------------------------------
alter table public.updates enable row level security;

create policy "updates_select_project"
on public.updates for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "updates_insert_member"
on public.updates for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
  and author_id = auth.uid()
);

-- ----------------------------------------------------------------------------
-- comments
-- ----------------------------------------------------------------------------
alter table public.comments enable row level security;

create policy "comments_select_related"
on public.comments for select
to authenticated
using (
  (
    task_id is not null and exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = comments.task_id
        and p.organization_id = any(public.get_my_organization_ids())
    )
  )
  or (
    document_id is not null and exists (
      select 1 from public.documents d
      join public.projects p on p.id = d.project_id
      where d.id = document_id
        and p.organization_id = any(public.get_my_organization_ids())
    )
  )
  or (
    phase_id is not null and exists (
      select 1 from public.project_phases pp
      join public.projects p on p.id = pp.project_id
      where pp.id = phase_id
        and p.organization_id = any(public.get_my_organization_ids())
    )
  )
);

create policy "comments_insert_member"
on public.comments for insert
to authenticated
with check (author_id = auth.uid());

-- ----------------------------------------------------------------------------
-- attachments
-- ----------------------------------------------------------------------------
alter table public.attachments enable row level security;

create policy "attachments_select_related"
on public.attachments for select
to authenticated
using (
  (
    task_id is not null and exists (
      select 1 from public.tasks t
      join public.projects p on p.id = t.project_id
      where t.id = attachments.task_id
        and p.organization_id = any(public.get_my_organization_ids())
    )
  )
  or (
    phase_id is not null and exists (
      select 1 from public.project_phases pp
      join public.projects p on p.id = pp.project_id
      where pp.id = phase_id
        and p.organization_id = any(public.get_my_organization_ids())
    )
  )
  or (
    document_id is not null and exists (
      select 1 from public.documents d
      join public.projects p on p.id = d.project_id
      where d.id = document_id
        and p.organization_id = any(public.get_my_organization_ids())
    )
  )
);

create policy "attachments_insert_member"
on public.attachments for insert
to authenticated
with check (uploaded_by = auth.uid());

-- ----------------------------------------------------------------------------
-- feedback
-- ----------------------------------------------------------------------------
alter table public.feedback enable row level security;

create policy "feedback_select_project"
on public.feedback for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "feedback_insert_member"
on public.feedback for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
  and author_id = auth.uid()
);

create policy "feedback_update_author"
on public.feedback for update
to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

-- ----------------------------------------------------------------------------
-- payments
-- ----------------------------------------------------------------------------
alter table public.payments enable row level security;

create policy "payments_select_project"
on public.payments for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "payments_insert_member"
on public.payments for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- expenses
-- ----------------------------------------------------------------------------
alter table public.expenses enable row level security;

create policy "expenses_select_project"
on public.expenses for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "expenses_insert_member"
on public.expenses for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- investments
-- ----------------------------------------------------------------------------
alter table public.investments enable row level security;

create policy "investments_select_project"
on public.investments for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "investments_insert_member"
on public.investments for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- infrastructure
-- ----------------------------------------------------------------------------
alter table public.infrastructure enable row level security;

create policy "infrastructure_select_project"
on public.infrastructure for select
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "infrastructure_insert_member"
on public.infrastructure for insert
to authenticated
with check (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

create policy "infrastructure_update_member"
on public.infrastructure for update
to authenticated
using (
  exists (
    select 1 from public.projects p
    where p.id = project_id
      and p.organization_id = any(public.get_my_organization_ids())
  )
);

-- ----------------------------------------------------------------------------
-- work_status
-- ----------------------------------------------------------------------------
alter table public.work_status enable row level security;

create policy "work_status_select_org"
on public.work_status for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "work_status_upsert_own"
on public.work_status for insert
to authenticated
with check (user_id = auth.uid() and organization_id = any(public.get_my_organization_ids()));

create policy "work_status_update_own"
on public.work_status for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- notifications
-- ----------------------------------------------------------------------------
alter table public.notifications enable row level security;

create policy "notifications_select_own"
on public.notifications for select
to authenticated
using (user_id = auth.uid());

create policy "notifications_update_own"
on public.notifications for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- activity_logs
-- ----------------------------------------------------------------------------
alter table public.activity_logs enable row level security;

create policy "activity_logs_select_org"
on public.activity_logs for select
to authenticated
using (organization_id = any(public.get_my_organization_ids()));

create policy "activity_logs_insert_member"
on public.activity_logs for insert
to authenticated
with check (
  organization_id = any(public.get_my_organization_ids())
  and user_id = auth.uid()
);
