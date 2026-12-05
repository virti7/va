-- ============================================================================
-- Repair script: Incomplete Zipdrop projects (8 projects)
-- ============================================================================
-- PURPOSE: Inspect and optionally repair the 8 Zipdrop projects that were
-- created without phases, project members, documents, or tasks.
--
-- SAFETY: This script does NOT delete any data by default. It only reports
-- on the current state and provides optional repair statements that you can
-- review before executing.
--
-- PREREQUISITES: Migration 006 (and 001-005) must already be applied.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Step 1: Inspect the 8 incomplete Zipdrop projects
-- ----------------------------------------------------------------------------
-- Run this first to see exactly what exists and what is missing.

select
  p.id as project_id,
  p.name as project_name,
  p.workspace_id,
  w.slug as workspace_slug,
  p.organization_id,
  p.name,
  p.description,
  p.status,
  p.start_date,
  p.deadline,
  p.planned_go_live,
  p.actual_go_live,
  p.current_phase,
  p.created_by,
  p.created_at,
  p.updated_at,
  -- Count related records
  (select count(*) from public.project_phases pp where pp.project_id = p.id) as phase_count,
  (select count(*) from public.project_members pm where pm.project_id = p.id) as member_count,
  (select count(*) from public.documents d where d.project_id = p.id) as document_count,
  (select count(*) from public.tasks t where t.project_id = p.id) as task_count,
  (select count(*) from public.updates u where u.project_id = p.id) as update_count
from public.projects p
join public.workspaces w on w.id = p.workspace_id
where p.name ILIKE '%zipdrop%'
order by p.created_at desc;

-- ----------------------------------------------------------------------------
-- Step 2: Inspect related incomplete records (phases, members, documents, tasks)
-- ----------------------------------------------------------------------------
-- This shows all related records for the Zipdrop projects. Expect zero rows
-- for phases, members, documents, and tasks based on the confirmed state.

select 'project_phases' as table_name, count(*) as row_count
from public.project_phases pp
join public.projects p on p.id = pp.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'project_members', count(*)
from public.project_members pm
join public.projects p on p.id = pm.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'documents', count(*)
from public.documents d
join public.projects p on p.id = d.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'tasks', count(*)
from public.tasks t
join public.projects p on p.id = t.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'updates', count(*)
from public.updates u
join public.projects p on p.id = u.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'attachments', count(*)
from public.attachments a
join public.tasks t on t.id = a.task_id
join public.projects p on p.id = t.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'comments', count(*)
from public.comments c
join public.tasks t on t.id = c.task_id
join public.projects p on p.id = t.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'payments', count(*)
from public.payments py
join public.projects p on p.id = py.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'expenses', count(*)
from public.expenses e
join public.projects p on p.id = e.project_id
where p.name ILIKE '%zipdrop%'

union all

select 'infrastructure', count(*)
from public.infrastructure i
join public.projects p on p.id = i.project_id
where p.name ILIKE '%zipdrop%'

order by table_name;

-- ----------------------------------------------------------------------------
-- Step 3: Optional repair — initialize the 8 Zipdrop projects
-- ----------------------------------------------------------------------------
-- UNCOMMENT and run the block below ONLY after you have reviewed Step 1 and
-- confirmed you want to initialize these projects with phases, tasks, members,
-- and documents.
--
-- This uses the same initialization logic as create_project_with_phases but
-- operates on existing project records rather than creating new ones.

/*
do $$
declare
  v_project record;
  v_deploy_phase_id uuid;
begin
  for v_project in
    select p.id, p.workspace_id, p.organization_id, p.name, p.created_by
    from public.projects p
    where p.name ILIKE '%zipdrop%'
      and not exists (select 1 from public.project_phases pp where pp.project_id = p.id)
  loop
    -- Insert all five phases
    insert into public.project_phases (project_id, phase_key, label, state)
    select v_project.id, ph.key, ph.label, 'pending'
    from (values
      ('design', 'Design'),
      ('implementation', 'Implementation'),
      ('testing', 'Testing'),
      ('deployment', 'Deployment'),
      ('live', 'Live')
    ) as ph(key, label);

    -- Insert deploy-check tasks
    select id into v_deploy_phase_id
    from public.project_phases
    where project_id = v_project.id and phase_key = 'deployment'
    limit 1;

    insert into public.tasks (phase_id, project_id, task_id, title, status, assignee_id, created_by, sort_position)
    select
      v_deploy_phase_id,
      v_project.id,
      'DEP-' || lpad((seq + 1)::text, 2, '0'),
      chk.title,
      'pending',
      null,
      v_project.created_by,
      seq
    from (values
      (0, 'Hosting configured'),
      (1, 'Domain connected'),
      (2, 'Production environment settings verified'),
      (3, 'Pre-launch checks completed')
    ) as chk(seq, title);

    -- Insert project membership for creator (if not already present)
    insert into public.project_members (project_id, user_id, role)
    values (v_project.id, v_project.created_by, 'owner')
    on conflict (project_id, user_id) do nothing;

    -- Insert default document
    insert into public.documents (project_id, title, content, version, updated_by)
    values (v_project.id, v_project.name || ' Project Documentation', '{}'::jsonb, 1, v_project.created_by)
    on conflict do nothing;

    -- Log activity
    insert into public.activity_logs (organization_id, user_id, action, target_type, target_id, metadata)
    values (v_project.organization_id, v_project.created_by, 'project_repaired', 'project', v_project.id,
            jsonb_build_object('name', v_project.name, 'reason', 'missing_phases_and_tasks'));

  end loop;
end $$;
*/

-- ----------------------------------------------------------------------------
-- Step 4: Verify repair results
-- ----------------------------------------------------------------------------
-- After running Step 3, re-run Step 1 to confirm all 8 projects now have
-- 5 phases, 1 member, 1 document, and 4 deploy-check tasks each.

select
  p.id as project_id,
  p.name as project_name,
  (select count(*) from public.project_phases pp where pp.project_id = p.id) as phase_count,
  (select count(*) from public.project_members pm where pm.project_id = p.id) as member_count,
  (select count(*) from public.documents d where d.project_id = p.id) as document_count,
  (select count(*) from public.tasks t where t.project_id = p.id) as task_count
from public.projects p
where p.name ILIKE '%zipdrop%'
order by p.created_at desc;
