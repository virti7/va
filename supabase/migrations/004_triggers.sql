-- ============================================================================
-- Migration 004: updated_at triggers
-- ============================================================================
-- Every auditable table gets an automatic updated_at trigger.
-- ============================================================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create trigger trg_organizations_updated_at
before update on public.organizations
for each row execute function public.set_updated_at();

create trigger trg_organization_members_updated_at
before update on public.organization_members
for each row execute function public.set_updated_at();

create trigger trg_workspaces_updated_at
before update on public.workspaces
for each row execute function public.set_updated_at();

create trigger trg_clients_updated_at
before update on public.clients
for each row execute function public.set_updated_at();

create trigger trg_projects_updated_at
before update on public.projects
for each row execute function public.set_updated_at();

create trigger trg_project_members_updated_at
before update on public.project_members
for each row execute function public.set_updated_at();

create trigger trg_project_phases_updated_at
before update on public.project_phases
for each row execute function public.set_updated_at();

create trigger trg_tasks_updated_at
before update on public.tasks
for each row execute function public.set_updated_at();

create trigger trg_documents_updated_at
before update on public.documents
for each row execute function public.set_updated_at();

create trigger trg_comments_updated_at
before update on public.comments
for each row execute function public.set_updated_at();

create trigger trg_attachments_updated_at
before update on public.attachments
for each row execute function public.set_updated_at();

create trigger trg_feedback_updated_at
before update on public.feedback
for each row execute function public.set_updated_at();

create trigger trg_payments_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

create trigger trg_expenses_updated_at
before update on public.expenses
for each row execute function public.set_updated_at();

create trigger trg_infrastructure_updated_at
before update on public.infrastructure
for each row execute function public.set_updated_at();

create trigger trg_work_status_updated_at
before update on public.work_status
for each row execute function public.set_updated_at();

create trigger trg_notifications_updated_at
before update on public.notifications
for each row execute function public.set_updated_at();

-- tasks: set completed_at when status moves to a completed state
create or replace function public.set_task_completed_at()
returns trigger
language plpgsql
as $$
begin
  if (new.status in ('done', 'passed') and old.status not in ('done', 'passed')) then
    new.completed_at = now();
  elsif (new.status not in ('done', 'passed')) then
    new.completed_at = null;
  end if;
  return new;
end;
$$;

create trigger trg_tasks_completed_at
before update on public.tasks
for each row execute function public.set_task_completed_at();
