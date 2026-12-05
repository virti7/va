import { Check } from "lucide-react";
import { toast } from "react-toastify";
import { PhaseIcon, STATE_LABEL } from "./StatusBits";
import SharedTaskList from "./SharedTaskList";
import { PHASES, today, useWorkspace, type PhaseKey, type PhaseState, type Project } from "./WorkspaceStore";

export default function PhasePanel({ project, phase }: { project: Project; phase: PhaseKey }) {
  const { update } = useWorkspace(); const data = project.phases[phase]; const label = PHASES.find(p => p.key === phase)?.label ?? "";
  const setState = (next: PhaseState) => { update(project.id, p => { const phases = { ...p.phases, [phase]: { ...p.phases[phase], state: next } }; return { ...p, phases, status: p.status === "Planning" && next === "in_progress" ? "Active" : p.status, actualGoLive: phase === "live" && next === "verified" ? p.actualGoLive || today() : p.actualGoLive }; }); toast.success(`${label}: ${STATE_LABEL[next].toLowerCase()}`); };
  const action = data.state === "pending" ? { label: "Start phase", next: "in_progress" as PhaseState } : data.state === "in_progress" ? { label: "Mark completed", next: "completed" as PhaseState } : data.state === "completed" ? { label: "Verify phase", next: "verified" as PhaseState } : { label: "Reopen", next: "in_progress" as PhaseState };
  return <div><div className="flex items-center gap-2"><PhaseIcon state={data.state} className="h-4 w-4" /><span className="text-xs text-muted-foreground">{label} · {STATE_LABEL[data.state]}</span><button type="button" onClick={() => setState(action.next)} className="ml-auto inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground">{action.next === "verified" && <Check className="h-3 w-3" />}{action.label}</button></div><SharedTaskList project={project} phase={phase} /></div>;
}
