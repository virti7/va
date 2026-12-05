-- ============================================================================
-- Migration 001: Initial schema — core tables for Tandem agency workspace
-- ============================================================================
-- Execution order: Run this first.
-- ============================================================================

-- Enable UUID extension
create extension if not exists "uuid-ossp";

-- ----------------------------------------------------------------------------
-- 1. profiles — extends auth.users with organization membership & role
-- ----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text,
  avatar_url text,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  organization_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 2. organizations — one agency organization shared by both partners
-- ----------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  slug text not null unique,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 3. organization_members — links users to an organization with a role
-- ----------------------------------------------------------------------------
create table public.organization_members (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  invited_by uuid references auth.users(id) on delete set null,
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 4. invitations — secure partner invitation tokens
-- ----------------------------------------------------------------------------
create table public.invitations (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  email text not null,
  token text not null unique,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  invited_by uuid not null references auth.users(id) on delete cascade,
  accepted_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 5. workspaces — Client and Company workspaces inside an organization
-- ----------------------------------------------------------------------------
create table public.workspaces (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  slug text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug)
);

-- ----------------------------------------------------------------------------
-- 6. clients — client companies for client workspace projects
-- ----------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 7. projects — one per project, tied to a workspace & organization
-- ----------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default uuid_generate_v4(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  client_id uuid references public.clients(id) on delete set null,
  name text not null,
  description text not null default '',
  status text not null default 'Planning' check (status in ('Planning', 'Active', 'In review', 'On hold', 'Launched')),
  start_date date,
  deadline date,
  planned_go_live date,
  actual_go_live date,
  current_phase text not null default 'design',
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 8. project_members — who can access a project
-- ----------------------------------------------------------------------------
create table public.project_members (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz,
  created_at timestamptz not null default now(),
  unique (project_id, user_id)
);

-- ----------------------------------------------------------------------------
-- 9. project_phases — five phases per project, independent state
-- ----------------------------------------------------------------------------
create table public.project_phases (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  phase_key text not null check (phase_key in ('design', 'implementation', 'testing', 'deployment', 'live')),
  label text not null,
  state text not null default 'pending' check (state in ('pending', 'in_progress', 'completed', 'verified')),
  verified_by uuid references auth.users(id) on delete set null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, phase_key)
);

-- ----------------------------------------------------------------------------
-- 10. tasks — ownership-based task board entries
-- ----------------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default uuid_generate_v4(),
  phase_id uuid not null references public.project_phases(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  task_id text not null, -- permanent phase-specific identifier, e.g. DES-01
  title text not null,
  description text,
  assignee_id uuid references auth.users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'in_progress', 'done', 'passed', 'failed')),
  priority text check (priority in ('low', 'medium', 'high')),
  deadline date,
  sort_position integer not null default 0,
  created_by uuid not null references auth.users(id) on delete cascade,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 11. subtasks — checklist items inside a task
-- ----------------------------------------------------------------------------
create table public.subtasks (
  id uuid primary key default uuid_generate_v4(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  text text not null,
  checked boolean not null default false,
  sort_position integer not null default 0,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 12. documents — one overall Notion-style document per project
-- ----------------------------------------------------------------------------
create table public.documents (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null,
  content jsonb not null default '{}'::jsonb,
  version integer not null default 1,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 13. document_versions — version history for collaborative editing
-- ----------------------------------------------------------------------------
create table public.document_versions (
  id uuid primary key default uuid_generate_v4(),
  document_id uuid not null references public.documents(id) on delete cascade,
  content jsonb not null default '{}'::jsonb,
  version integer not null,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 14. updates — phase-specific progress updates
-- ----------------------------------------------------------------------------
create table public.updates (
  id uuid primary key default uuid_generate_v4(),
  phase_id uuid not null references public.project_phases(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  text text not null,
  kind text not null default 'update' check (kind in ('update', 'issue')),
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 15. comments — task / document / phase comments with replies
-- ----------------------------------------------------------------------------
create table public.comments (
  id uuid primary key default uuid_generate_v4(),
  task_id uuid references public.tasks(id) on delete cascade,
  document_id uuid references public.documents(id) on delete cascade,
  phase_id uuid references public.project_phases(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  text text not null,
  parent_id uuid references public.comments(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 16. attachments — screenshots, files, avatars
-- ----------------------------------------------------------------------------
create table public.attachments (
  id uuid primary key default uuid_generate_v4(),
  task_id uuid references public.tasks(id) on delete cascade,
  phase_id uuid references public.project_phases(id) on delete cascade,
  document_id uuid references public.documents(id) on delete cascade,
  name text not null,
  url text not null,
  kind text not null default 'file' check (kind in ('file', 'link', 'image')),
  size integer,
  mime_type text,
  uploaded_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 17. feedback — partner feedback / verification requests per phase
-- ----------------------------------------------------------------------------
create table public.feedback (
  id uuid primary key default uuid_generate_v4(),
  phase_id uuid not null references public.project_phases(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text,
  text text not null,
  status text not null default 'open' check (status in ('open', 'approved', 'changes', 'resolved')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);

-- ----------------------------------------------------------------------------
-- 18. payments — client project payment milestones
-- ----------------------------------------------------------------------------
create table public.payments (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null,
  amount numeric(12, 2) not null default 0,
  date date,
  received boolean not null default false,
  received_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 19. expenses — project expenses
-- ----------------------------------------------------------------------------
create table public.expenses (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  label text not null,
  amount numeric(12, 2) not null default 0,
  category text not null default 'Development',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 20. investments — company project partner investments
-- ----------------------------------------------------------------------------
create table public.investments (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  partner text not null,
  amount numeric(12, 2) not null default 0,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 21. infrastructure — hosting, domain, repo, URLs, renewal, deploy status
-- ----------------------------------------------------------------------------
create table public.infrastructure (
  id uuid primary key default uuid_generate_v4(),
  project_id uuid not null references public.projects(id) on delete cascade,
  hosting_provider text,
  domain text,
  repo_url text,
  staging_url text,
  production_url text,
  renewal_date date,
  deploy_status text not null default 'Not started' check (deploy_status in ('Not started', 'Staging', 'Live')),
  updated_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 22. work_status — "Working now" presence per user
-- ----------------------------------------------------------------------------
create table public.work_status (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  task_id uuid references public.tasks(id) on delete set null,
  updated_at timestamptz not null default now(),
  unique (user_id)
);

-- ----------------------------------------------------------------------------
-- 23. notifications — realtime notifications
-- ----------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid not null references auth.users(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  type text not null,
  title text not null,
  message text not null,
  read boolean not null default false,
  link text,
  created_at timestamptz not null default now()
);

-- ----------------------------------------------------------------------------
-- 24. activity_logs — audit trail
-- ----------------------------------------------------------------------------
create table public.activity_logs (
  id uuid primary key default uuid_generate_v4(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  action text not null,
  target_type text,
  target_id uuid,
  metadata jsonb,
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Indexes for common query patterns
-- ============================================================================

create index idx_profiles_organization_id on public.profiles(organization_id);
create index idx_profiles_email on public.profiles(email);

create index idx_organization_members_org on public.organization_members(organization_id);
create index idx_organization_members_user on public.organization_members(user_id);

create index idx_invitations_org on public.invitations(organization_id);
create index idx_invitations_token on public.invitations(token);
create index idx_invitations_email on public.invitations(email);

create index idx_workspaces_org on public.workspaces(organization_id);

create index idx_clients_org on public.clients(organization_id);

create index idx_projects_org on public.projects(organization_id);
create index idx_projects_workspace on public.projects(workspace_id);
create index idx_projects_org_workspace on public.projects(organization_id, workspace_id);

create index idx_project_members_project on public.project_members(project_id);
create index idx_project_members_user on public.project_members(user_id);

create index idx_project_phases_project on public.project_phases(project_id);

create index idx_tasks_project on public.tasks(project_id);
create index idx_tasks_phase on public.tasks(phase_id);
create index idx_tasks_assignee on public.tasks(assignee_id);
create index idx_tasks_project_status on public.tasks(project_id, status);

create index idx_subtasks_task on public.subtasks(task_id);

create index idx_documents_project on public.documents(project_id);

create index idx_updates_phase on public.updates(phase_id);
create index idx_updates_project on public.updates(project_id);

create index idx_comments_task on public.comments(task_id);
create index idx_comments_document on public.comments(document_id);
create index idx_comments_phase on public.comments(phase_id);
create index idx_comments_author on public.comments(author_id);

create index idx_attachments_task on public.attachments(task_id);
create index idx_attachments_phase on public.attachments(phase_id);
create index idx_attachments_document on public.attachments(document_id);

create index idx_feedback_phase on public.feedback(phase_id);
create index idx_feedback_project on public.feedback(project_id);

create index idx_payments_project on public.payments(project_id);
create index idx_expenses_project on public.expenses(project_id);
create index idx_investments_project on public.investments(project_id);
create index idx_infrastructure_project on public.infrastructure(project_id);

create index idx_work_status_user on public.work_status(user_id);
create index idx_work_status_org on public.work_status(organization_id);

create index idx_notifications_user on public.notifications(user_id);
create index idx_notifications_org on public.notifications(organization_id);

create index idx_activity_logs_org on public.activity_logs(organization_id);
create index idx_activity_logs_user on public.activity_logs(user_id);
