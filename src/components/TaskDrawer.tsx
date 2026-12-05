import { useEffect, useState } from "react";
import { X, Paperclip, Trash2 } from "lucide-react";
import AddRow from "./AddRow";
import { btnGhost } from "./Fields";
import { toast } from "react-toastify";
import { useWorkspace } from "./WorkspaceStore";
import { getSupabase } from "../lib/supabase";
import { ME, today, uid, formatDate, type Activity, type Item, type ItemStatus, type PhaseData, type TaskAssignee, type TaskPriority } from "./WorkspaceStore";

const ASSIGNEE_OPTIONS: { label: string; value: string }[] = [
  { label: "Unassigned", value: "" },
  { label: "You", value: "You" },
  { label: "Partner", value: "Partner" },
];

const PRIORITY_OPTIONS: TaskPriority[] = ["low", "medium", "high"];

const STATUS_DOT: Record<ItemStatus, string> = {
  pending: "bg-muted-foreground/40",
  in_progress: "bg-burnt",
  done: "bg-forest",
  passed: "bg-forest",
  failed: "bg-burnt",
};

const PRIORITY_LABEL: Record<TaskPriority, string> = { low: "Low", medium: "Medium", high: "High" };

interface TaskDrawerProps {
  item: Item;
  onClose: () => void;
  statuses: ItemStatus[];
}

export default function TaskDrawer({ item, onClose, statuses }: TaskDrawerProps) {
  const { updateTask } = useWorkspace();
  const [openSubtask, setOpenSubtask] = useState(false);
  const [openComment, setOpenComment] = useState(false);
  const [openAttachment, setOpenAttachment] = useState(false);

  const setItemField = async (updates: Partial<{
    status: ItemStatus;
    assignee: TaskAssignee;
    title: string;
    priority: TaskPriority;
    dueDate: string;
    sort_position: number;
  }>) => {
    await updateTask(item.id, updates);
  };

  const log = (type: Activity["type"], text: string) => {
    // Activity history is persisted via realtime reload; fire-and-forget log
  };

  const setItem = async (fn: (it: Item) => Item) => {
    const next = fn(item);
    const updates: any = {};
    if (next.text !== item.text) updates.title = next.text;
    if (next.description !== item.description) updates.description = next.description;
    if (next.status !== item.status) updates.status = next.status;
    if (next.assignee !== item.assignee) updates.assignee = next.assignee;
    if (next.dueDate !== item.dueDate) updates.dueDate = next.dueDate;
    if (next.priority !== item.priority) updates.priority = next.priority;
    if (Object.keys(updates).length > 0) await updateTask(item.id, updates);
  };

  const commitField = (key: "text" | "description" | "dueDate" | "priority") => (e: React.FocusEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const value = (e.target as HTMLInputElement).value;
    setItem((it) => {
      const next = { ...it };
      (next as any)[key] = value || undefined;
      return next;
    });
  };

  const setAssignee = (raw: string) => {
    const value: TaskAssignee = raw === "You" ? "You" : raw === "Partner" ? "Partner" : null;
    setItem((it) => ({ ...it, assignee: value }));
    log("assignee", value === null ? "Unassigned" : `Assigned to ${value}`);
  };

  const setStatus = (value: ItemStatus) => {
    setItem((it) => ({ ...it, status: value }));
    log("status", `Status changed to ${value.replace(/_/g, " ")}`);
  };

  const setPriority = (value: TaskPriority) => setItem((it) => ({ ...it, priority: value || undefined }));

  const deleteSubtask = (id: string) =>
    setItem((it) => ({ ...it, subtasks: (it.subtasks ?? []).filter((s) => s.id !== id) }));

  const toggleSubtask = (id: string) =>
    setItem((it) => ({
      ...it,
      subtasks: (it.subtasks ?? []).map((s) => (s.id === id ? { ...s, checked: !s.checked } : s)),
    }));

  const editSubtask = (id: string) => (e: React.FocusEvent<HTMLInputElement>) =>
    setItem((it) => ({
      ...it,
      subtasks: (it.subtasks ?? []).map((s) => (s.id === id ? { ...s, text: e.target.value } : s)),
    }));

  const addSubtask = (values: Record<string, string>) => {
    if (!values.text.trim()) return;
    setItem((it) => ({
      ...it,
      subtasks: [...(it.subtasks ?? []), { id: uid(), text: values.text.trim(), checked: false }],
    }));
    setOpenSubtask(false);
  };

  const deleteAttachment = (id: string) => setItem((it) => ({ ...it, attachments: (it.attachments ?? []).filter((a) => a.id !== id) }));

  const addAttachment = (values: Record<string, string>) => {
    if (!/^https?:\/\//.test(values.url)) {
      toast.error("Enter a link starting with http:// or https://");
      return;
    }
    setItem((it) => ({
      ...it,
      attachments: [...(it.attachments ?? []), { id: uid(), name: values.name, url: values.url, kind: "link", isImage: false }],
    }));
    log("attachment", `Added ${values.name}`);
    setOpenAttachment(false);
  };

  const deleteComment = (id: string) => setItem((it) => ({ ...it, comments: (it.comments ?? []).filter((c) => c.id !== id) }));

  const deleteTask = async () => {
    if (!window.confirm(`Delete task ${item.taskId}?`)) return;
    await (getSupabase()! as any).from("tasks").delete().eq("id", item.id);
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <>
      <div className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />
      <div className="fixed inset-y-0 right-0 z-50 flex h-full w-full max-w-[480px] flex-col border-l border-border bg-white">
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="text-[10px] leading-none font-mono font-semibold text-charcoal">{item.taskId}</span>
            <span className={`h-1.5 w-1.5 rounded-full ${STATUS_DOT[item.status]}`} aria-hidden="true" />
          </div>
          <button type="button" onClick={onClose} aria-label="Close details" className="rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-4 space-y-5">
          <div className="space-y-1.5">
            <input
              defaultValue={item.text}
              aria-label="Task title"
              className="border-b border-border bg-transparent px-0 pb-1 text-sm font-semibold text-foreground focus:border-accent focus:outline-none focus:ring-0"
              onBlur={commitField("text")}
            />
            <p className="text-xs text-muted-foreground">
              {item.dueDate ? `Due {formatDate(item.dueDate)} · ` : ""}{item.subtasks?.length ?? 0} subtasks
            </p>
          </div>

          <section aria-label="Description" className="space-y-1.5">
            <label className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Description</label>
            <textarea
              defaultValue={item.description ?? ""}
              aria-label="Description"
              rows={3}
              className="w-full rounded-md border border-border bg-white px-2.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/50"
              onBlur={commitField("description")}
            />
          </section>

          <section aria-label="Task properties" className="grid gap-2 sm:grid-cols-2">
            <LabeledSelect label="Assignee" value={item.assignee ?? ""} options={ASSIGNEE_OPTIONS} onChange={(e) => setAssignee((e.target as HTMLSelectElement).value)} />
            <LabeledSelect label="Status" value={item.status} options={statuses.map((s) => ({ label: s, value: s }))} onChange={(e) => setStatus(e.target.value as ItemStatus)} />
            <LabeledInput label="Deadline" type="date" value={item.dueDate ?? ""} onBlur={commitField("dueDate")} />
            <LabeledSelect label="Priority" value={item.priority ?? ""} options={[{ label: "—", value: "" }, ...PRIORITY_OPTIONS.map((p) => ({ label: PRIORITY_LABEL[p], value: p }))]} onChange={(e) => setPriority((e.target as HTMLSelectElement).value as TaskPriority)} />
          </section>

          <section aria-label="Subtasks" className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Subtasks</span>
              <button type="button" onClick={() => setOpenSubtask(true)} className={btnGhost}>Add subtask</button>
            </div>
            {(item.subtasks ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No subtasks yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {(item.subtasks ?? []).map((s) => (
                  <li key={s.id} className="flex items-center gap-2 rounded-md border border-border p-2">
                    <input
                      type="checkbox"
                      checked={s.checked}
                      onChange={() => toggleSubtask(s.id)}
                      className="h-4 w-4 accent-[hsl(var(--success))]"
                    />
                    <input
                      defaultValue={s.text}
                      aria-label="Subtask"
                      onBlur={editSubtask(s.id)}
                      className="flex-1 bg-transparent border-b border-transparent text-sm text-foreground focus:border-accent focus:outline-none focus:ring-0"
                    />
                    <button type="button" onClick={() => deleteSubtask(s.id)} aria-label="Remove subtask" className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {openSubtask && (
              <AddRow label="Add subtask" fields={[{ name: "text", placeholder: "Subtask title" }]} onAdd={addSubtask} />
            )}
          </section>

          <section aria-label="Attachments" className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Screenshots and attachments</span>
              <button type="button" onClick={() => setOpenAttachment(true)} className={btnGhost}>Add attachment</button>
            </div>
            {(item.attachments ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">Nothing attached yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {(item.attachments ?? []).map((a) => (
                  <li key={a.id} className="flex items-center gap-2 rounded-md border border-border p-2">
                    {a.isImage ? (
                      <img src={a.url} alt={a.name} width={32} height={32} className="h-6 w-6 rounded-md object-cover" />
                    ) : (
                      <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary">
                        {a.kind === "link" ? (
                          <Paperclip className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        ) : (
                          <Paperclip className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        )}
                      </span>
                    )}
                    <a href={a.url} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate text-sm text-foreground underline">{a.name}</a>
                    <button type="button" onClick={() => deleteAttachment(a.id)} aria-label="Remove attachment" className="rounded-md p-1 text-muted-foreground hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {openAttachment && (
              <AddRow
                label="Add attachment"
                fields={[
                  { name: "name", placeholder: "Name" },
                  { name: "url", placeholder: "https://" },
                ]}
                onAdd={addAttachment}
              />
            )}
          </section>

          <section aria-label="Comments" className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Comments</span>
              <button type="button" onClick={() => setOpenComment(true)} className={btnGhost}>Add comment</button>
            </div>
            {(item.comments ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No comments yet.</p>
            ) : (
              <ul className="space-y-3">
                {(item.comments ?? []).map((c) => (
                  <li key={c.id} className="space-y-1">
                    <p className="text-[10px] text-muted-foreground">{c.author} · {formatDate(c.date)}</p>
                    <p className="text-sm whitespace-pre-wrap text-foreground">{c.text}</p>
                    <button type="button" onClick={() => deleteComment(c.id)} aria-label="Delete comment" className="text-[10px] text-active underline underline-offset-2 hover:text-burnt focus:outline-none">
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {openComment && (
              <AddRow label="Add comment" submitLabel="Comment" fields={[{ name: "text", placeholder: "Write a comment", type: "textarea" }]} onAdd={(values) => {
                if (!values.text.trim()) return;
                setItem((it) => ({ ...it, comments: [...(it.comments ?? []), { id: uid(), author: ME, text: values.text.trim(), date: today() }] }));
                log("comment", `Added a comment`);
                setOpenComment(false);
              }} />
            )}
          </section>

          <section aria-label="Activity" className="space-y-1.5">
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">Activity history</span>
            {(item.activity ?? []).length === 0 ? (
              <p className="text-xs text-muted-foreground">No activity yet.</p>
            ) : (
              <ul className="space-y-1.5">
                {(item.activity ?? []).map((a) => (
                  <li key={a.id} className="flex items-start gap-2 text-xs text-muted-foreground">
                    <span className="shrink-0">{formatDate(a.date)}</span>
                    <span className="flex-1">{a.author}: {a.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <div className="border-t border-border p-3">
          <button type="button" onClick={deleteTask} className="w-full rounded-md border border-burnt/30 px-3 py-2 text-sm font-medium text-burnt transition-colors hover:bg-burnt/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-burnt">
            Delete task
          </button>
        </div>
      </div>
    </>
  );
}

function LabeledSelect({ label, value, options, onChange }: { label: string; value: string; options: { label: string; value: string }[]; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <select defaultValue={value} onChange={onChange} className="rounded-md border border-border bg-white px-2.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/50">
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function LabeledInput({ label, type, value, onBlur }: { label: string; type: string; value: string; onBlur: (e: React.FocusEvent<HTMLInputElement>) => void }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">{label}</span>
      <input type={type} defaultValue={value} onBlur={onBlur} className="rounded-md border border-border bg-white px-2.5 py-2 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-1 focus:ring-accent/50" />
    </div>
  );
}
