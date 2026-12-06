import { Link } from "@tanstack/react-router";
import { PhaseIcon, STATE_LABEL } from "./StatusBits";
import { PHASES, type PhaseKey, type Project } from "./WorkspaceStore";

export default function PhaseNav({ project, viewed, active }: { project: Project; viewed: PhaseKey; active: boolean }) {
  return <nav aria-label="Development phases" className="mt-5 overflow-x-auto rounded-lg border border-border bg-white"><ol className="flex min-w-[720px]">{PHASES.map((ph, i) => { const state = project.phases[ph.key].state; const selected = active && viewed === ph.key; return <li key={ph.key} className="flex flex-1 items-center"><Link to="/projects/$id" params={{ id: project.id }} search={{ tab: "progress", phase: ph.key }} aria-current={selected ? "step" : undefined} className={`flex flex-1 items-center gap-2 px-4 py-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-charcoal/20 ${selected ? "bg-secondary" : "hover:bg-secondary"}`}><PhaseIcon state={state} className="h-4 w-4 shrink-0" /><span className="min-w-0"><span className="block truncate text-xs font-semibold text-foreground">{ph.label}</span><span className="block text-[10px] text-muted-foreground">{STATE_LABEL[state]}</span></span></Link>{i < PHASES.length - 1 && <span className="pr-1 text-muted-foreground" aria-hidden="true">›</span>}</li>; })}</ol></nav>;
}
