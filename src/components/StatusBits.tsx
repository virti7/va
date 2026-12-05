import { BadgeCheck, Circle, CircleCheck, CircleDot, CircleX } from "lucide-react";
import type { ItemStatus, PhaseState, ProjectStatus } from "./WorkspaceStore";

export const STATE_LABEL: Record<PhaseState, string> = {
  pending: "Pending",
  in_progress: "In progress",
  completed: "Completed",
  verified: "Verified",
};

export const ITEM_LABEL: Record<ItemStatus, string> = {
  pending: "Pending",
  in_progress: "In progress",
  done: "Completed",
  passed: "Passed",
  failed: "Failed",
};

export function PhaseIcon({ state, className = "h-5 w-5" }: { state: PhaseState; className?: string }) {
  if (state === "verified") return <BadgeCheck className={`${className} text-success`} aria-hidden="true" />;
  if (state === "completed") return <CircleCheck className={`${className} text-pending`} aria-hidden="true" />;
  if (state === "in_progress") return <CircleDot className={`${className} text-active`} aria-hidden="true" />;
  return <Circle className={`${className} text-muted-foreground/60`} aria-hidden="true" />;
}

export function ItemIcon({ status, className = "h-5 w-5" }: { status: ItemStatus; className?: string }) {
  if (status === "done" || status === "passed") return <CircleCheck className={`${className} text-success`} aria-hidden="true" />;
  if (status === "in_progress") return <CircleDot className={`${className} text-active`} aria-hidden="true" />;
  if (status === "failed") return <CircleX className={`${className} text-active`} aria-hidden="true" />;
  return <Circle className={`${className} text-muted-foreground/60`} aria-hidden="true" />;
}

const DOT: Record<ProjectStatus, string> = {
  Planning: "bg-muted-foreground/60",
  Active: "bg-active",
  "In review": "bg-pending",
  "On hold": "bg-muted-foreground/30",
  Launched: "bg-success",
};

export function StatusPill({ status }: { status: ProjectStatus }) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-foreground">
      <span className={`h-2 w-2 rounded-full ${DOT[status]}`} aria-hidden="true" />
      {status}
    </span>
  );
}

export function ProgressBar({ value }: { value: number }) {
  return (
    <div className="flex items-center gap-3">
      <div
        className="h-1.5 w-24 overflow-hidden rounded-full bg-secondary"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Project progress"
      >
        <div className={`h-full ${value === 100 ? "bg-success" : "bg-active"}`} style={{ width: `${value}%` }} />
      </div>
      <span className="text-xs tabular-nums text-muted-foreground">{value}%</span>
    </div>
  );
}