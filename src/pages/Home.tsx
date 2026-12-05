import { Link } from "@tanstack/react-router";
import { btnPrimary } from "../components/Fields";
import Reveal from "../components/Reveal";
import { ProgressBar } from "../components/StatusBits";
import {
  PHASES,
  currentPhaseOf,
  formatDate,
  money,
  progressOf,
  useWorkspace,
  type PhaseKey,
  type Project,
} from "../components/WorkspaceStore";
import type { ReactNode } from "react";
import { Plus } from "lucide-react";

function Panel({ title, empty, isEmpty, children }: { title: string; empty: string; isEmpty: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-4">
      <h2 className="font-heading text-lg font-semibold text-foreground">{title}</h2>
      {isEmpty ? <p className="border-y border-border py-6 text-sm text-muted-foreground">{empty}</p> : <ul className="divide-y divide-border border-y border-border">{children}</ul>}
    </section>
  );
}

function ProjectLink({ project, phase, children }: { project: Project; phase?: PhaseKey; children: ReactNode }) {
  return (
    <Link
      to="/projects/$id"
      params={{ id: project.id }}
      search={phase ? { tab: "progress", phase } : {}}
      className="flex items-center justify-between gap-4 px-1 py-3 text-sm transition-colors duration-200 hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      {children}
    </Link>
  );
}

const phaseLabel = (k: PhaseKey) => PHASES.find((p) => p.key === k)?.label ?? "";

export default function Home() {
  const { workspace, projects, setNewProjectOpen } = useWorkspace();
  const isClient = workspace === "client";
  const active = projects.filter((p) => p.status !== "Launched");
  const deadlines = active.filter((p) => p.deadline).sort((a, b) => a.deadline.localeCompare(b.deadline));
  const launches = active.filter((p) => p.goLive).sort((a, b) => a.goLive.localeCompare(b.goLive));

  const updates = projects
    .flatMap((p) =>
      PHASES.flatMap((ph) => p.phases[ph.key].entries.map((e) => ({ project: p, phase: ph.key, entry: e }))),
    )
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date))
    .slice(0, 6);

  const pending = projects.flatMap((p) =>
    PHASES.flatMap((ph) => {
      const d = p.phases[ph.key];
      const rows: { key: string; project: Project; phase: PhaseKey; text: string }[] = [];
      if (d.state === "completed") rows.push({ key: `${p.id}-${ph.key}-v`, project: p, phase: ph.key, text: `${ph.label} awaiting verification` });
      d.threads
        .filter((t) => t.status === "open" || t.status === "changes")
        .forEach((t) => rows.push({ key: t.id, project: p, phase: ph.key, text: `${ph.label}: ${t.text}` }));
      return rows;
    }),
  );

  const payments = projects.flatMap((p) =>
    p.details.payments.filter((m) => !m.received).map((m) => ({ project: p, milestone: m })),
  );

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{isClient ? "Client work" : "Company"}</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">Dashboard</h1>
        </div>
        <button type="button" onClick={() => setNewProjectOpen(true)} className={btnPrimary}>
          <Plus className="h-4 w-4" aria-hidden="true" />
          New project
        </button>
      </div>

      <div className="mt-12 space-y-12">
        <Reveal>
          <Panel title="Active projects" isEmpty={active.length === 0} empty="No active projects yet. Create one to get started.">
            {active.map((p) => (
              <li key={p.id}>
                <ProjectLink project={p}>
                  <span className="font-medium text-foreground">{p.name}</span>
                  <span className="hidden text-muted-foreground sm:block">{phaseLabel(currentPhaseOf(p))}</span>
                  <ProgressBar value={progressOf(p)} />
                </ProjectLink>
              </li>
            ))}
          </Panel>
        </Reveal>

        <div className="grid gap-12 lg:grid-cols-2">
          <Reveal>
            <Panel title="Upcoming deadlines" isEmpty={deadlines.length === 0} empty="No deadlines set.">
              {deadlines.map((p) => (
                <li key={p.id}>
                  <ProjectLink project={p}>
                    <span className="text-foreground">{p.name}</span>
                    <span className="text-muted-foreground">{formatDate(p.deadline)}</span>
                  </ProjectLink>
                </li>
              ))}
            </Panel>
          </Reveal>
          <Reveal delay={0.1}>
            <Panel title="Upcoming product launches" isEmpty={launches.length === 0} empty="No planned go-live dates.">
              {launches.map((p) => (
                <li key={p.id}>
                  <ProjectLink project={p}>
                    <span className="text-foreground">{p.name}</span>
                    <span className="text-muted-foreground">{formatDate(p.goLive)}</span>
                  </ProjectLink>
                </li>
              ))}
            </Panel>
          </Reveal>
          <Reveal>
            <Panel title="Pending feedback and verification" isEmpty={pending.length === 0} empty="Nothing needs review.">
              {pending.map((r) => (
                <li key={r.key}>
                  <ProjectLink project={r.project} phase={r.phase}>
                    <span className="truncate text-foreground">{r.project.name}</span>
                    <span className="truncate text-muted-foreground">{r.text}</span>
                  </ProjectLink>
                </li>
              ))}
            </Panel>
          </Reveal>
          <Reveal delay={0.1}>
            <Panel title="Recent partner updates" isEmpty={updates.length === 0} empty="No updates posted yet.">
              {updates.map((u) => (
                <li key={u.entry.id}>
                  <ProjectLink project={u.project} phase={u.phase}>
                    <span className="truncate text-foreground">
                      {u.project.name}: {u.entry.text}
                    </span>
                    <span className="shrink-0 text-muted-foreground">{formatDate(u.entry.date)}</span>
                  </ProjectLink>
                </li>
              ))}
            </Panel>
          </Reveal>
          {isClient && (
            <Reveal>
              <Panel title="Pending client payments" isEmpty={payments.length === 0} empty="No outstanding payment milestones.">
                {payments.map(({ project, milestone }) => (
                  <li key={milestone.id}>
                    <ProjectLink project={project} phase={undefined}>
                      <span className="text-foreground">
                        {project.name}: {milestone.label}
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">{money(milestone.amount)}</span>
                    </ProjectLink>
                  </li>
                ))}
              </Panel>
            </Reveal>
          )}
        </div>
      </div>
    </div>
  );
}