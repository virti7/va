import { useMemo, useState } from "react";
import { Filter, Flag } from "lucide-react";
import TaskDrawer from "./TaskDrawer";
import { Avatar } from "./Avatar";
import { CONFIG, formatDate, type Item, type PhaseKey, type Project, type TaskPriority } from "./WorkspaceStore";

export default function TaskListView({
  project,
  phase,
  openDrawerId,
  setOpenDrawerId,
}: {
  project: Project;
  phase: PhaseKey;
  openDrawerId: string | null;
  setOpenDrawerId: (id: string | null) => void;
}) {
  const cfg = CONFIG[phase];
  const statuses = cfg.statuses;
  const items = project.phases[phase].items;
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const filtered = useMemo(() => {
    return items.filter((i) => {
      const me =
        assigneeFilter === "You"
          ? "You"
          : assigneeFilter === "Partner"
            ? "Partner"
            : assigneeFilter === "none"
              ? null
              : undefined;
      if (me !== undefined && i.assignee !== me) return false;
      if (statusFilter !== "all" && i.status !== statusFilter) return false;
      return true;
    });
  }, [items, assigneeFilter, statusFilter]);

  const assigneeLabel = (i: Item) => (i.assignee === null ? "Unassigned" : i.assignee);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3 border-b border-border pb-2 min-w-0">
        <span className="text-[10px] font-semibold text-foreground mr-3">{filtered.length} tasks</span>
        <button type="button" aria-label="Filters" className="flex items-center gap-1 rounded-md border border-border px-2 py-1.5 text-xs text-muted-foreground transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <Filter className="h-3 w-3" aria-hidden="true" />
          Filters
        </button>
        <select
          aria-label="Assignee filter"
          value={assigneeFilter}
          onChange={(e) => setAssigneeFilter(e.target.value)}
          className="rounded-md border border-border bg-white px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/50"
        >
          <option value="all">All assignees</option>
          <option value="You">You</option>
          <option value="Partner">Partner</option>
          <option value="none">Unassigned</option>
        </select>
        <select
          aria-label="Status filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-md border border-border bg-white px-2.5 py-1.5 text-xs text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/50"
        >
          <option value="all">All statuses</option>
          {statuses.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>
      <div className="overflow-x-auto min-w-0">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
              <th scope="col" className="pb-2 pr-2 font-medium">ID</th>
              <th scope="col" className="pb-2 pr-2 font-medium">Task</th>
              <th scope="col" className="pb-2 pr-2 font-medium">Assignee</th>
              <th scope="col" className="pb-2 pr-2 font-medium">Status</th>
              <th scope="col" className="pb-2 pr-2 font-medium">Priority</th>
              <th scope="col" className="pb-2 font-medium">Deadline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {filtered.map((item) => (
              <tr
                key={item.id}
                onClick={() => setOpenDrawerId(item.id)}
                className="cursor-pointer group hover:bg-secondary transition-colors duration-200 border-b border-border"
              >
                <td className="py-2.5 pr-2">
                  <span className="text-[10px] leading-none font-mono font-semibold text-charcoal">{item.taskId}</span>
                </td>
                <td className="py-2.5 pr-2 text-sm text-foreground">{item.text}</td>
                <td className="py-2.5 pr-2 text-xs">
                  <div className="flex items-center gap-1.5">
                    {item.assignee ? <Avatar user={item.assignee} size={16} /> : <span className="h-4 w-4 shrink-0 rounded-full border border-border text-[10px] text-muted-foreground">•</span>}
                    <span className="truncate">{assigneeLabel(item)}</span>
                  </div>
                </td>
                <td className="py-2.5 pr-2 text-xs">
                  <span className={`text-[10px] font-medium ${item.status === "done" || item.status === "passed" ? "text-forest" : item.status === "in_progress" ? "text-burnt" : "text-muted-foreground/60"}`}>
                    {item.status.replace(/_/g, " ")}
                  </span>
                </td>
                <td className="py-2.5 pr-2 text-xs">
                  {item.priority ? (
                    <span className="flex items-center gap-1 text-[10px] font-medium">
                      <Flag className={`h-3 w-3 ${
                        item.priority === "high" ? "text-burnt" :
                        item.priority === "medium" ? "text-ochre" :
                        "text-muted-foreground"
                      }`} aria-hidden="true" />
                      <span className={item.priority === "high" ? "text-burnt" : item.priority === "medium" ? "text-ochre" : "text-muted-foreground/60"}>
                        {item.priority}
                      </span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                      <Flag className="h-3 w-3 text-muted-foreground/40" aria-hidden="true" />
                      Not set
                    </span>
                  )}
                </td>
                <td className="py-2.5 text-xs">
                  {item.dueDate ? (
                    <span className="text-muted-foreground">{formatDate(item.dueDate)}</span>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="py-6 text-center text-xs text-muted-foreground">
                  No tasks match the filters.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {openDrawerId && project.phases[phase].items.some((i) => i.id === openDrawerId) && (
        <TaskDrawer
          item={project.phases[phase].items.find((i) => i.id === openDrawerId)!}
          projectId={project.id}
          onClose={() => setOpenDrawerId(null)}
          statuses={statuses}
        />
      )}
    </div>
  );
}
