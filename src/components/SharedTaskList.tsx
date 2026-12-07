import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Flag, Loader2, MoreVertical, Trash2 } from "lucide-react";
import { toast } from "react-toastify";
import { PHASES, isTaskCompleted, useWorkspace, type Item, type ItemStatus, type Member, type PhaseKey, type Project, type TaskPriority } from "./WorkspaceStore";
import { useAuth } from "../lib/auth";

// ---------------------------------------------------------------------------
// Shared checklist — Notion-style continuous creation, real member assignment,
// serial numbers from the full ordered list (stable under filtering).
// All writes go through the store's optimistic mutations (rollback on error).
// ---------------------------------------------------------------------------

function errorText(err: unknown, fallback: string): string {
  if (err && typeof err === "object") {
    const e = err as { message?: string; code?: string; details?: string; hint?: string };
    const parts = [e.message, e.code && `(${e.code})`, e.hint && `hint: ${e.hint}`].filter(Boolean);
    if (parts.length) return parts.join(" ");
  }
  return fallback;
}

export default function SharedTaskList({ project, phase }: { project: Project; phase: PhaseKey }) {
  const { user } = useAuth();
  const { createTask, updateTask, deleteTask, members } = useWorkspace();

  const [filter, setFilter] = useState<"all" | "me" | "partner">("all");
  const [draft, setDraft] = useState("");
  const [draftAssignee, setDraftAssignee] = useState<string | null>(null);
  const [draftPriority, setDraftPriority] = useState<TaskPriority | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // Guards against an accidental double-Enter submitting the same title twice.
  const lastSubmitRef = useRef<{ title: string; at: number } | null>(null);

  const items = project.phases[phase].items;
  const phaseLabel = PHASES.find((p) => p.key === phase)?.label ?? "";

  const partner = members.find((m) => m.id !== user?.id);
  const partnerFirst = partner?.name.split(/\s+/)[0] || "Partner";

  // Serial numbers come from the complete ordered list, so filtering by
  // assignee never renumbers the visible rows.
  const numbered = useMemo(() => items.map((item, index) => ({ item, serial: index + 1 })), [items]);
  const visible = useMemo(
    () =>
      numbered.filter(({ item }) =>
        filter === "all" ? true : filter === "me" ? item.assigneeId === user?.id : !!item.assigneeId && item.assigneeId !== user?.id,
      ),
    [numbered, filter, user?.id],
  );
  const completed = items.filter((i) => isTaskCompleted(i.status)).length;
  const percent = items.length ? Math.round((completed / items.length) * 100) : 0;

  // Continuous creation: the draft is cleared immediately (so the next task can
  // be typed without waiting for the network) while the task is saved
  // optimistically. If the save fails, the title is put back in the input.
  const save = () => {
    const title = draft.trim();
    if (!title) return;

    const now = Date.now();
    const last = lastSubmitRef.current;
    if (last && last.title === title && now - last.at < 900) return;
    lastSubmitRef.current = { title, at: now };

    const priority = draftPriority;
    setDraft("");
    setDraftPriority(null);
    setPendingCount((n) => n + 1);
    inputRef.current?.focus();

    void createTask(project.id, phase, title, draftAssignee, priority)
      .catch((err) => {
        setDraft((current) => (current.trim() ? current : title));
        setDraftPriority(priority);
        toast.error(errorText(err, `Could not save "${title}". Your text has been kept.`));
      })
      .finally(() => {
        setPendingCount((n) => Math.max(0, n - 1));
        inputRef.current?.focus();
      });
  };

  const toggle = async (item: Item) => {
    const completedStatus: ItemStatus = phase === "testing" ? "passed" : "done";
    const next: ItemStatus = isTaskCompleted(item.status) ? "pending" : completedStatus;
    try {
      await updateTask(project.id, item.id, { status: next });
    } catch (err) {
      toast.error(errorText(err, "Could not update the task."));
    }
  };

  const assign = async (item: Item, person: Member | null) => {
    try {
      await updateTask(project.id, item.id, { assigneeId: person?.id ?? null });
    } catch (err) {
      toast.error(errorText(err, "Could not update assignment."));
    }
  };

  const rename = async (item: Item, title: string) => {
    const trimmed = title.trim();
    if (!trimmed || trimmed === item.text) return;
    try {
      await updateTask(project.id, item.id, { title: trimmed });
    } catch (err) {
      toast.error(errorText(err, "Could not rename the task."));
    }
  };

  const remove = async (item: Item) => {
    try {
      await deleteTask(project.id, item.id);
    } catch (err) {
      toast.error(errorText(err, "Could not delete the task."));
    }
  };

  const nextSerial = items.length + 1;

  return (
    <section aria-label="Shared task list" className="min-w-0 pt-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <h3 className="text-sm font-semibold text-foreground">
          {phaseLabel} tasks
          <span className="ml-2 text-xs font-normal text-muted-foreground">{items.length} total</span>
        </h3>
        <div className="ml-auto flex items-center gap-3 text-xs text-muted-foreground">
          {pendingCount > 0 && (
            <span role="status" className="inline-flex items-center gap-1 text-muted-foreground">
              <Loader2 className="h-3 w-3 animate-spin" aria-hidden="true" />
              Saving…
            </span>
          )}
          <span>
            {completed} of {items.length} completed
          </span>
          <div
            className="h-1.5 w-28 overflow-hidden rounded-full bg-secondary"
            role="progressbar"
            aria-valuenow={percent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`${phaseLabel} task progress`}
          >
            <div className="h-full rounded-full bg-burnt transition-[width] duration-300" style={{ width: `${percent}%` }} />
          </div>
          <span className="font-medium tabular-nums text-foreground">{percent}%</span>
        </div>
      </div>

      <div className="mt-3 flex gap-5 border-b border-border text-sm">
        <FilterButton active={filter === "all"} onClick={() => setFilter("all")}>
          All tasks
        </FilterButton>
        <FilterButton active={filter === "me"} onClick={() => setFilter("me")}>
          My tasks
        </FilterButton>
        <FilterButton active={filter === "partner"} onClick={() => setFilter("partner")}>
          {partnerFirst}&apos;s tasks
        </FilterButton>
      </div>

      <div className="min-w-0">
        <div className="grid grid-cols-[28px_24px_minmax(0,1fr)_minmax(88px,124px)_minmax(80px,100px)_28px] items-center gap-1 border-b border-border py-1.5 text-[11px] font-medium text-muted-foreground sm:grid-cols-[36px_28px_minmax(0,1fr)_160px_120px_32px] sm:gap-2">
          <span className="text-center">No.</span>
          <span aria-hidden="true" />
          <span>Task</span>
          <span>Priority</span>
          <span>Assigned to</span>
          <span aria-hidden="true" />
        </div>

        <div className="divide-y divide-border" role="list" aria-label={`${phaseLabel} tasks`}>
          {visible.map(({ item, serial }) => (
            <TaskRow
              key={item.id}
              item={item}
              serial={serial}
              people={members}
              onToggle={() => void toggle(item)}
              onRename={(title) => void rename(item, title)}
              onAssign={(person) => void assign(item, person)}
              onDelete={() => void remove(item)}
              onPriorityChange={(priority) => void updateTask(project.id, item.id, { priority })}
            />
          ))}
        </div>

        {visible.length === 0 && items.length > 0 && (
          <p className="border-b border-border py-3 text-center text-xs text-muted-foreground">No tasks match this filter.</p>
        )}
        {items.length === 0 && (
          <p className="border-b border-border py-3 text-center text-xs text-muted-foreground">
            No tasks yet. Type below and press Enter to add the first one.
          </p>
        )}

        {/* Permanently available inline creation row. It stays mounted and
            focused, so Enter → save → next task can repeat without clicking. */}
        <div className="grid grid-cols-[28px_24px_minmax(0,1fr)_minmax(80px,100px)_minmax(88px,124px)_28px] items-center gap-1 py-1.5 sm:grid-cols-[36px_28px_minmax(0,1fr)_120px_160px_32px] sm:gap-2">
          <span className="text-center font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
            {String(nextSerial).padStart(2, "0")}
          </span>
          <span className="mx-auto h-[18px] w-[18px] rounded-full border border-border" aria-hidden="true" />
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                save();
              }
            }}
            aria-label="New task title"
            placeholder="Type a new task…"
            autoComplete="off"
            enterKeyHint="done"
            className="min-w-0 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent/40"
          />
          <DraftPriorityMenu selectedPriority={draftPriority} onSelect={setDraftPriority} />
          <AssigneeMenu people={members} selectedId={draftAssignee} onSelect={setDraftAssignee} label="Unassigned" />
          <span aria-hidden="true" />
        </div>
      </div>
    </section>
  );
}

function FilterButton({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`-mb-px border-b-2 px-1 pb-2 outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent ${
        active ? "border-charcoal font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

const PRIORITY_OPTIONS: { value: TaskPriority | null; label: string; color: string; iconColor: string }[] = [
  { value: "high", label: "High", color: "text-burnt border-burnt/30 bg-burnt/10", iconColor: "text-burnt" },
  { value: "medium", label: "Medium", color: "text-ochre border-ochre/30 bg-ochre/10", iconColor: "text-ochre" },
  { value: "low", label: "Low", color: "text-muted-foreground/60 border-muted-foreground/30 bg-muted/50", iconColor: "text-muted-foreground" },
  { value: null, label: "Not set", color: "text-muted-foreground/40 border-transparent bg-transparent", iconColor: "text-muted-foreground/40" },
];

function PriorityMenu({
  item,
  onChange,
}: {
  item: Item;
  onChange: (priority: TaskPriority | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = PRIORITY_OPTIONS.find((o) => o.value === item.priority) ?? PRIORITY_OPTIONS[3];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Priority: ${current.label}`}
        className="flex w-full min-w-0 items-center gap-1.5 rounded-full border border-border bg-white px-1.5 py-1 text-left text-xs transition-colors hover:border-charcoal/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Flag className={`h-3.5 w-3.5 shrink-0 ${current.iconColor}`} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{current.label}</span>
        <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Set priority"
          className="absolute right-0 top-8 z-30 max-h-64 w-[min(12rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-border bg-white p-1"
        >
          {PRIORITY_OPTIONS.map((opt) => (
            <button
              key={opt.value ?? "none"}
              type="button"
              role="option"
              aria-selected={item.priority === opt.value}
              onClick={() => {
                onChange(opt.value);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                item.priority === opt.value ? "bg-secondary/60" : ""
              }`}
            >
              <Flag className={`h-3.5 w-3.5 shrink-0 ${opt.iconColor}`} aria-hidden="true" />
              <span className="min-w-0 truncate text-foreground">{opt.label}</span>
            </button>
          ))}
        </div>
       )}
     </div>
   );
 }

function DraftPriorityMenu({
  selectedPriority,
  onSelect,
}: {
  selectedPriority: TaskPriority | null;
  onSelect: (priority: TaskPriority | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const current = PRIORITY_OPTIONS.find((o) => o.value === selectedPriority) ?? PRIORITY_OPTIONS[3];

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Priority: ${current.label}`}
        className="flex w-full min-w-0 items-center gap-1.5 rounded-full border border-border bg-white px-1.5 py-1 text-left text-xs transition-colors hover:border-charcoal/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Flag className={`h-3.5 w-3.5 shrink-0 ${current.iconColor}`} aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{current.label}</span>
        <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Set priority"
          className="absolute right-0 top-8 z-30 max-h-64 w-[min(12rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-border bg-white p-1"
        >
          {PRIORITY_OPTIONS.map((opt) => (
            <button
              key={opt.value ?? "none"}
              type="button"
              role="option"
              aria-selected={selectedPriority === opt.value}
              onClick={() => {
                onSelect(opt.value);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                selectedPriority === opt.value ? "bg-secondary/60" : ""
              }`}
            >
              <Flag className={`h-3.5 w-3.5 shrink-0 ${opt.iconColor}`} aria-hidden="true" />
              <span className="min-w-0 truncate text-foreground">{opt.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function AssigneeMenu({
  people,
  selectedId,
  onSelect,
  label,
}: {
  people: Member[];
  selectedId?: string | null;
  onSelect: (id: string | null) => void;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const selected = people.find((p) => p.id === selectedId);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Assignee: ${selected?.name ?? "Unassigned"}`}
        className="flex w-full min-w-0 items-center gap-1.5 rounded-full border border-border bg-white px-1.5 py-1 text-left text-xs transition-colors hover:border-charcoal/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-secondary text-[9px] font-semibold text-foreground">
          {selected?.initials ?? "—"}
        </span>
        <span className="min-w-0 flex-1 truncate text-muted-foreground">{selected?.name ?? label ?? "Unassigned"}</span>
        <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" aria-hidden="true" />
      </button>
      {open && (
        <div
          role="listbox"
          aria-label="Assign task to"
          className="absolute right-0 top-8 z-30 max-h-64 w-[min(15rem,calc(100vw-2rem))] overflow-y-auto rounded-md border border-border bg-white p-1"
        >
          <button
            type="button"
            role="option"
            aria-selected={selectedId == null}
            onClick={() => {
              onSelect(null);
              setOpen(false);
            }}
            className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-xs transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
              selectedId == null ? "font-medium text-foreground" : "text-muted-foreground"
            }`}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-dashed border-border text-[9px] text-muted-foreground">
              —
            </span>
            Unassigned
          </button>
          {people.map((person) => (
            <button
              key={person.id}
              type="button"
              role="option"
              aria-selected={selectedId === person.id}
              onClick={() => {
                onSelect(person.id);
                setOpen(false);
              }}
              className={`flex w-full items-center gap-2 rounded px-2 py-1.5 text-left transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                selectedId === person.id ? "bg-secondary/60" : ""
              }`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-[9px] font-semibold text-foreground">
                {person.initials}
              </span>
              <span className="min-w-0">
                <span className="block truncate text-xs text-foreground">
                  {person.name}
                  {person.role === "owner" && <span className="ml-1 text-[10px] text-muted-foreground">Owner</span>}
                </span>
                {person.email && <span className="block truncate text-[10px] text-muted-foreground">{person.email}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function TaskRow({
  item,
  serial,
  people,
  onToggle,
  onRename,
  onAssign,
  onDelete,
  onPriorityChange,
}: {
  item: Item;
  serial: number;
  people: Member[];
  onToggle: () => void;
  onRename: (title: string) => void;
  onAssign: (person: Member | null) => void;
  onDelete: () => void;
  onPriorityChange: (priority: TaskPriority | null) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(item.text);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const done = isTaskCompleted(item.status);

  const startEditing = () => {
    setValue(item.text);
    setEditing(true);
  };

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const commit = () => {
    setEditing(false);
    if (value.trim() && value.trim() !== item.text) onRename(value.trim());
    else setValue(item.text);
  };

  return (
    <div
      role="listitem"
      className="group grid grid-cols-[28px_24px_minmax(0,1fr)_minmax(80px,100px)_minmax(88px,124px)_28px] items-center gap-1 py-1.5 transition-colors hover:bg-secondary/40 sm:grid-cols-[36px_28px_minmax(0,1fr)_120px_160px_32px] sm:gap-2"
    >
      <span className="text-center font-mono text-[11px] font-semibold tabular-nums text-muted-foreground">
        {String(serial).padStart(2, "0")}
      </span>
      <button
        type="button"
        onClick={onToggle}
        aria-label={done ? `Mark "${item.text}" as not done` : `Mark "${item.text}" as done`}
        aria-pressed={done}
        className={`mx-auto flex h-[18px] w-[18px] items-center justify-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-1 ${
          done ? "border-charcoal bg-charcoal text-white" : "border-neutral-300 bg-white hover:border-charcoal"
        }`}
      >
        {done && <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />}
      </button>

      {editing ? (
        <input
          autoFocus
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === "Enter") e.currentTarget.blur();
            if (e.key === "Escape") {
              setValue(item.text);
              setEditing(false);
            }
          }}
          aria-label="Edit task title"
          className="min-w-0 bg-transparent text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-accent/40"
        />
      ) : (
        <button
          type="button"
          onClick={startEditing}
          title="Click to edit"
          className={`min-w-0 truncate text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/40 ${
            done ? "text-muted-foreground line-through decoration-neutral-400" : "text-foreground"
          }`}
        >
          {item.text}
        </button>
      )}

      <PriorityMenu item={item} onChange={onPriorityChange} />

      <AssigneeMenu people={people} selectedId={item.assigneeId} onSelect={(id) => onAssign(people.find((p) => p.id === id) ?? null)} />

      <div ref={menuRef} className="relative">
        <button
          type="button"
          onClick={() => setMenuOpen((value) => !value)}
          aria-haspopup="menu"
          aria-expanded={menuOpen}
          aria-label="Task actions"
          className="rounded p-1 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <MoreVertical className="h-4 w-4" aria-hidden="true" />
        </button>
        {menuOpen && (
          <div
            role="menu"
            aria-label={`Actions for "${item.text}"`}
            className="absolute right-0 top-7 z-30 w-28 rounded-md border border-border bg-white p-1 text-xs"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                startEditing();
                setMenuOpen(false);
              }}
              className="block w-full rounded px-2 py-1.5 text-left text-foreground transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              Edit
            </button>
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuOpen(false);
                onDelete();
              }}
              className="flex w-full items-center gap-1 rounded px-2 py-1.5 text-left text-burnt transition-colors hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Trash2 className="h-3 w-3" aria-hidden="true" />
              Delete
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
