import { Calendar, GripVertical } from "lucide-react";
import { formatDate } from "./WorkspaceStore";
import { TASK_STATUS_LABEL, type Item, type ItemStatus } from "./WorkspaceStore";

const STATUS_COLOR: Record<ItemStatus, string> = {
  pending: "text-muted-foreground/60",
  in_progress: "text-burnt",
  done: "text-forest",
  passed: "text-forest",
  failed: "text-burnt",
};

const STATUS_DOT: Record<ItemStatus, string> = {
  pending: "bg-muted-foreground/40",
  in_progress: "bg-burnt",
  done: "bg-forest",
  passed: "bg-forest",
  failed: "bg-burnt",
};

interface TaskCardProps {
  item: Item;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onStatusChange: (item: Item) => void;
  onEdit: (item: Item) => void;
}

export default function TaskCard({ item, dragging, onDragStart, onDragEnd, onDrop, onStatusChange, onEdit }: TaskCardProps) {
  const cycleStatus = (e: React.MouseEvent) => {
    e.stopPropagation();
    onStatusChange(item);
  };

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onDragOver={(e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
      }}
      onDrop={onDrop}
      role="button"
      tabIndex={0}
      aria-label={`Task ${item.taskId}: ${item.text}`}
      onClick={() => {
        if (dragging) return;
        onEdit(item);
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          if (dragging) return;
          onEdit(item);
        }
      }}
      className={`group relative flex items-center gap-2 px-3 py-2 bg-white text-sm transition-colors duration-200 cursor-pointer ${dragging ? "opacity-50" : "hover:bg-secondary/50"} focus:outline-none focus-visible:ring-2 focus-visible:ring-charcoal`}
    >
        <div className="flex h-3 w-3 shrink-0 items-center justify-center rounded-md text-muted-foreground/50 cursor-grab hover:text-foreground transition-colors" aria-hidden="true">
          <GripVertical className="h-2.5 w-2.5" />
        </div>
      <span className="shrink-0 text-[10px] leading-none font-mono font-semibold text-charcoal">{item.taskId}</span>
      <h4 className="min-w-0 flex-1 text-xs font-medium text-foreground leading-tight truncate">{item.text}</h4>
      <div className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          onClick={cycleStatus}
          className="flex items-center gap-1.5 rounded-md border border-transparent px-1 py-0.5 text-[10px] font-medium transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[item.status]}`} aria-hidden="true" />
          <span className={`truncate ${STATUS_COLOR[item.status]}`}>{TASK_STATUS_LABEL[item.status]}</span>
        </button>
        {item.dueDate && (
          <span className="flex items-center gap-1.5 rounded-md border border-border px-1.5 py-0.5 text-[10px] text-muted-foreground">
            <Calendar className="h-3 w-3" aria-hidden="true" />
            {formatDate(item.dueDate)}
          </span>
        )}
      </div>
    </div>
  );
}
