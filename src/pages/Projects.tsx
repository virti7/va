import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { LayoutGrid, List, Plus, AlertTriangle, Loader2 } from "lucide-react";
import { btnOutline, btnPrimary } from "../components/Fields";
import Reveal from "../components/Reveal";
import { ProgressBar, StatusPill } from "../components/StatusBits";
import { PHASES, currentPhaseOf, formatDate, progressOf, useWorkspace } from "../components/WorkspaceStore";

export default function Projects() {
  const { workspace, projects, setNewProjectOpen, isLoading, lastError } = useWorkspace();
  const [view, setView] = useState<"list" | "board">("list");
  const toggle = (active: boolean) =>
    `inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
      active ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:text-foreground"
    }`;

  if (isLoading) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-24 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" />
        <p className="mt-4 text-sm text-muted-foreground">Loading projects…</p>
      </div>
    );
  }

  if (lastError) {
    return (
      <div className="mx-auto max-w-6xl px-6 py-24 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-active" aria-hidden="true" />
        <p className="mt-2 text-sm text-active">{lastError}</p>
        <button type="button" onClick={() => (window as any).location.reload()} className={btnOutline}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-6 py-12">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{workspace === "client" ? "Client work" : "Company"}</p>
          <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">Projects</h1>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-lg border border-border p-1" role="group" aria-label="View">
            <button type="button" aria-pressed={view === "list"} onClick={() => setView("list")} className={toggle(view === "list")}>
              <List className="h-4 w-4" aria-hidden="true" />
              List
            </button>
            <button type="button" aria-pressed={view === "board"} onClick={() => setView("board")} className={toggle(view === "board")}>
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              Board
            </button>
          </div>
          <button type="button" onClick={() => setNewProjectOpen(true)} className={btnPrimary}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New project
          </button>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="mt-12 space-y-4 border-y border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">No projects in this workspace yet.</p>
          <button type="button" onClick={() => setNewProjectOpen(true)} className={btnOutline}>
            Create your first project
          </button>
        </div>
      ) : view === "list" ? (
        <Reveal className="mt-12 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border text-xs uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="py-3 pr-4 font-medium">Project</th>
                <th scope="col" className="py-3 pr-4 font-medium">Phase</th>
                <th scope="col" className="py-3 pr-4 font-medium">Status</th>
                <th scope="col" className="py-3 pr-4 font-medium">Progress</th>
                <th scope="col" className="py-3 pr-4 font-medium">Deadline</th>
                <th scope="col" className="py-3 pr-4 font-medium">Go-live</th>
                <th scope="col" className="py-3 font-medium">Members</th>
              </tr>
            </thead>
            <tbody>
              {projects.map((p) => (
                <tr key={p.id} className="border-b border-border transition-colors duration-200 hover:bg-secondary/60">
                  <td className="py-4 pr-4">
                    <Link
                      to="/projects/$id"
                      params={{ id: p.id }}
                      className="font-medium text-foreground underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                    >
                      {p.name}
                    </Link>
                    {p.client && <p className="text-xs text-muted-foreground">{p.client}</p>}
                  </td>
                  <td className="py-4 pr-4 text-foreground">{PHASES.find((ph) => ph.key === currentPhaseOf(p))?.label}</td>
                  <td className="py-4 pr-4"><StatusPill status={p.status} /></td>
                  <td className="py-4 pr-4"><ProgressBar value={progressOf(p)} /></td>
                  <td className="py-4 pr-4 text-muted-foreground">{formatDate(p.deadline)}</td>
                  <td className="py-4 pr-4 text-muted-foreground">{formatDate(p.goLive)}</td>
                  <td className="py-4 text-muted-foreground">{p.members.join(", ") || "Unassigned"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Reveal>
      ) : (
        <div className="mt-12 grid gap-6 overflow-x-auto md:grid-cols-5">
          {PHASES.map((ph, i) => {
            const inPhase = projects.filter((p) => currentPhaseOf(p) === ph.key);
            return (
              <Reveal key={ph.key} delay={i * 0.05} className="min-w-48 space-y-3">
                <h2 className="border-b border-border pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  {ph.label} · {inPhase.length}
                </h2>
                {inPhase.length === 0 && <p className="text-xs text-muted-foreground">No projects</p>}
                {inPhase.map((p) => (
                  <Link
                    key={p.id}
                    to="/projects/$id"
                    params={{ id: p.id }}
                    className="block space-y-3 rounded-lg border border-border p-4 transition-all duration-200 hover:-translate-y-1 hover:border-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                  >
                    <span className="block text-sm font-medium text-foreground">{p.name}</span>
                    <StatusPill status={p.status} />
                    <ProgressBar value={progressOf(p)} />
                  </Link>
                ))}
              </Reveal>
            );
          })}
        </div>
      )}
    </div>
  );
}
