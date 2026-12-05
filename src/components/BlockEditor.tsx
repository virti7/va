import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import {
  Bold,
  Check,
  Code,
  GripVertical,
  Heading1,
  Heading2,
  Image as ImageIcon,
  Italic,
  Link2,
  List,
  ListChecks,
  ListOrdered,
  Minus,
  Paperclip,
  Quote,
  Table,
  Trash2,
  Type,
  Underline,
  type LucideIcon,
} from "lucide-react";
import { toast } from "react-toastify";
import { btnGhost } from "./Fields";
import { uid, type Block, type BlockType } from "./WorkspaceStore";

interface Command {
  type: BlockType;
  label: string;
  hint: string;
  icon: LucideIcon;
  keywords: string;
}

const COMMANDS: Command[] = [
  { type: "h1", label: "Heading 1", hint: "Large section heading", icon: Heading1, keywords: "h1 title" },
  { type: "h2", label: "Heading 2", hint: "Subheading", icon: Heading2, keywords: "h2 subheading" },
  { type: "p", label: "Text", hint: "Plain paragraph", icon: Type, keywords: "paragraph" },
  { type: "bullet", label: "Bulleted list", hint: "Simple list", icon: List, keywords: "ul bullet" },
  { type: "numbered", label: "Numbered list", hint: "Ordered list", icon: ListOrdered, keywords: "ol number" },
  { type: "todo", label: "Checklist", hint: "Track tasks", icon: ListChecks, keywords: "todo task check" },
  { type: "table", label: "Table", hint: "Rows and columns", icon: Table, keywords: "grid" },
  { type: "image", label: "Image", hint: "Upload a screenshot", icon: ImageIcon, keywords: "screenshot picture" },
  { type: "file", label: "File", hint: "Attach a file", icon: Paperclip, keywords: "attachment" },
  { type: "code", label: "Code", hint: "Code block", icon: Code, keywords: "snippet" },
  { type: "quote", label: "Quote", hint: "Highlight a quote", icon: Quote, keywords: "blockquote" },
  { type: "divider", label: "Divider", hint: "Separate sections", icon: Minus, keywords: "line hr" },
];

const TEXT_TYPES: BlockType[] = ["h1", "h2", "p", "bullet", "numbered", "todo", "quote", "code"];
const LIST_TYPES: BlockType[] = ["bullet", "numbered", "todo"];

const TEXT_CLASS: Partial<Record<BlockType, string>> = {
  h1: "font-heading text-3xl font-semibold tracking-tight",
  h2: "font-heading text-xl font-semibold",
  p: "text-base",
  bullet: "text-base",
  numbered: "text-base",
  todo: "text-base",
  quote: "border-l-2 border-foreground pl-4 text-base italic text-muted-foreground",
  code: "rounded-md bg-secondary px-4 py-3 font-mono text-sm",
};

const PLACEHOLDER: Partial<Record<BlockType, string>> = {
  h1: "Heading 1",
  h2: "Heading 2",
  p: "Type '/' for commands",
  bullet: "List item",
  numbered: "List item",
  todo: "To-do",
  quote: "Quote",
  code: "Code",
};

interface TextBlockProps {
  block: Block;
  focus: boolean;
  onFocused: () => void;
  onText: (html: string, plain: string) => void;
  onKey: (e: KeyboardEvent<HTMLDivElement>, plain: string) => void;
}

function TextBlock({ block, focus, onFocused, onText, onKey }: TextBlockProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (el && el.innerHTML !== block.text) el.innerHTML = block.text;
  }, [block.text]);

  useEffect(() => {
    const el = ref.current;
    if (!focus || !el) return;
    el.focus();
    const range = document.createRange();
    range.selectNodeContents(el);
    range.collapse(false);
    const sel = window.getSelection();
    sel?.removeAllRanges();
    sel?.addRange(range);
    onFocused();
  }, [focus, onFocused]);

  return (
    <div
      ref={ref}
      contentEditable
      suppressContentEditableWarning
      role="textbox"
      aria-multiline="true"
      aria-label={PLACEHOLDER[block.type] ?? "Text"}
      data-placeholder={PLACEHOLDER[block.type]}
      onInput={(e) => {
        const el = e.currentTarget;
        const plain = el.textContent ?? "";
        if (plain === "" && el.innerHTML !== "") el.innerHTML = "";
        onText(el.innerHTML, plain);
      }}
      onKeyDown={(e) => onKey(e, e.currentTarget.textContent ?? "")}
      onPaste={(e) => {
        e.preventDefault();
        document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
      }}
      className={`min-h-[1.75rem] min-w-0 flex-1 whitespace-pre-wrap break-words py-1 leading-relaxed text-foreground outline-none empty:before:text-muted-foreground/60 empty:before:content-[attr(data-placeholder)] focus:empty:before:content-[attr(data-placeholder)] [&_a]:text-accent [&_a]:underline ${
        TEXT_CLASS[block.type] ?? ""
      } ${block.type === "todo" && block.checked ? "text-muted-foreground line-through" : ""}`}
    />
  );
}

interface SlashState {
  id: string;
  query: string;
  index: number;
}

export default function BlockEditor({ blocks, onChange }: { blocks: Block[]; onChange: (b: Block[]) => void }) {
  const [focusId, setFocusId] = useState<string | null>(null);
  const [slash, setSlash] = useState<SlashState | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overId, setOverId] = useState<string | null>(null);
  const [saved, setSaved] = useState(true);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const commit = (next: Block[]) => {
    onChange(next);
    setSaved(false);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setSaved(true), 700);
  };

  const patchBlock = (id: string, patch: Partial<Block>) => commit(blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)));

  const insertAfter = (id: string, block: Block) => {
    const i = blocks.findIndex((b) => b.id === id);
    const next = [...blocks];
    next.splice(i + 1, 0, block);
    commit(next);
    setFocusId(block.id);
  };

  const filtered = slash
    ? COMMANDS.filter((c) => `${c.label} ${c.keywords}`.toLowerCase().includes(slash.query.toLowerCase()))
    : [];

  const applyCommand = (id: string, type: BlockType) => {
    const i = blocks.findIndex((b) => b.id === id);
    const next = blocks.map((b) =>
      b.id === id
        ? {
            id: b.id,
            type,
            text: "",
            checked: false,
            rows:
              type === "table"
                ? [
                    ["", ""],
                    ["", ""],
                  ]
                : undefined,
          }
        : b,
    );
    if (!TEXT_TYPES.includes(type) && i === blocks.length - 1) next.push({ id: uid(), type: "p", text: "" });
    commit(next);
    setSlash(null);
    if (TEXT_TYPES.includes(type)) setFocusId(id);
  };

  const onText = (block: Block, html: string, plain: string) => {
    patchBlock(block.id, { text: html });
    if (block.type !== "code" && plain.startsWith("/") && !plain.includes(" ")) {
      setSlash({ id: block.id, query: plain.slice(1), index: 0 });
    } else if (slash?.id === block.id) {
      setSlash(null);
    }
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>, block: Block, plain: string) => {
    if (slash?.id === block.id && filtered.length > 0) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSlash({ ...slash, index: (slash.index + 1) % filtered.length });
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setSlash({ ...slash, index: (slash.index - 1 + filtered.length) % filtered.length });
        return;
      }
      if (e.key === "Enter") {
        e.preventDefault();
        applyCommand(block.id, filtered[Math.min(slash.index, filtered.length - 1)].type);
        return;
      }
    }
    if (e.key === "Escape" && slash) {
      setSlash(null);
      return;
    }
    if (e.key === "Enter") {
      if (block.type === "code" && !(e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        document.execCommand("insertText", false, "\n");
        return;
      }
      if (e.shiftKey) return;
      e.preventDefault();
      if (LIST_TYPES.includes(block.type) && plain === "") {
        patchBlock(block.id, { type: "p" });
        return;
      }
      insertAfter(block.id, { id: uid(), type: LIST_TYPES.includes(block.type) ? block.type : "p", text: "" });
      return;
    }
    if (e.key === "Backspace" && plain === "") {
      e.preventDefault();
      if (block.type !== "p") {
        patchBlock(block.id, { type: "p" });
      } else if (blocks.length > 1) {
        const i = blocks.findIndex((b) => b.id === block.id);
        commit(blocks.filter((b) => b.id !== block.id));
        setFocusId((blocks[i - 1] ?? blocks[i + 1]).id);
      }
    }
  };

  const removeBlock = (id: string) => {
    if (blocks.length === 1) {
      patchBlock(id, { type: "p", text: "", rows: undefined, url: undefined, name: undefined });
      return;
    }
    commit(blocks.filter((b) => b.id !== id));
  };

  const move = (from: number, to: number) => {
    if (to < 0 || to >= blocks.length || from === to) return;
    const next = [...blocks];
    const [m] = next.splice(from, 1);
    next.splice(to, 0, m);
    commit(next);
  };

  const drop = (targetId: string) => {
    if (dragId && dragId !== targetId) {
      move(
        blocks.findIndex((b) => b.id === dragId),
        blocks.findIndex((b) => b.id === targetId),
      );
    }
    setDragId(null);
    setOverId(null);
  };

  const run = (cmd: string) => {
    document.execCommand(cmd);
  };

  const addLink = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) {
      toast.info("Select some text first.");
      return;
    }
    const range = sel.getRangeAt(0).cloneRange();
    const raw = window.prompt("Link URL");
    if (!raw) return;
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand("createLink", false, /^https?:\/\//.test(raw) ? raw : `https://${raw}`);
  };

  const upload = (block: Block, file: File | undefined, imageOnly: boolean) => {
    if (!file) return;
    if (imageOnly && !file.type.startsWith("image/")) {
      toast.error("Choose an image file.");
      return;
    }
    patchBlock(block.id, { url: URL.createObjectURL(file), name: file.name });
  };

  let run_n = 0;
  const numbers = blocks.map((b, i) => {
    if (b.type !== "numbered") {
      run_n = 0;
      return 0;
    }
    run_n = blocks[i - 1]?.type === "numbered" ? run_n + 1 : 1;
    return run_n;
  });

  const toolBtn =
    "rounded-lg p-2 text-muted-foreground transition-all duration-200 hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";

  const renderBody = (b: Block, i: number) => {
    const textProps = {
      block: b,
      focus: focusId === b.id,
      onFocused: () => setFocusId(null),
      onText: (html: string, plain: string) => onText(b, html, plain),
      onKey: (e: KeyboardEvent<HTMLDivElement>, plain: string) => onKey(e, b, plain),
    };
    if (b.type === "divider") return <hr className="my-4 border-border" />;
    if (b.type === "bullet")
      return (
        <div className="flex gap-3">
          <span aria-hidden="true" className="w-5 pt-1 text-center text-foreground">
            •
          </span>
          <TextBlock {...textProps} />
        </div>
      );
    if (b.type === "numbered")
      return (
        <div className="flex gap-3">
          <span aria-hidden="true" className="w-5 pt-1 text-right text-foreground">
            {numbers[i]}.
          </span>
          <TextBlock {...textProps} />
        </div>
      );
    if (b.type === "todo")
      return (
        <div className="flex gap-3">
          <input
            type="checkbox"
            checked={!!b.checked}
            aria-label="Mark done"
            onChange={() => patchBlock(b.id, { checked: !b.checked })}
            className="mt-2 h-4 w-4 accent-[hsl(var(--success))]"
          />
          <TextBlock {...textProps} />
        </div>
      );
    if (b.type === "table") {
      const rows = b.rows ?? [["", ""]];
      return (
        <div className="space-y-2">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {r.map((cell, ci) => (
                      <td key={ci} className="border border-border p-0">
                        <input
                          value={cell}
                          aria-label={`Row ${ri + 1}, column ${ci + 1}`}
                          onChange={(e) =>
                            patchBlock(b.id, {
                              rows: rows.map((row, rr) => (rr === ri ? row.map((c, cc) => (cc === ci ? e.target.value : c)) : row)),
                            })
                          }
                          className="w-full min-w-24 bg-transparent px-3 py-2 text-foreground focus:bg-secondary focus:outline-none"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex gap-2">
            <button type="button" className={btnGhost} onClick={() => patchBlock(b.id, { rows: [...rows, rows[0].map(() => "")] })}>
              Add row
            </button>
            <button type="button" className={btnGhost} onClick={() => patchBlock(b.id, { rows: rows.map((r) => [...r, ""]) })}>
              Add column
            </button>
          </div>
        </div>
      );
    }
    if (b.type === "image")
      return b.url ? (
        <img src={b.url} alt={b.name ?? "Uploaded screenshot"} width={800} height={450} className="max-h-96 w-auto rounded-md border border-border object-cover" />
      ) : (
        <label className={`${btnGhost} cursor-pointer border border-dashed border-border focus-within:ring-2 focus-within:ring-accent/50`}>
          <ImageIcon className="h-4 w-4" aria-hidden="true" />
          Upload image
          <input type="file" accept="image/*" className="sr-only" onChange={(e) => upload(b, e.target.files?.[0], true)} />
        </label>
      );
    if (b.type === "file")
      return b.url ? (
        <a href={b.url} download={b.name} className="inline-flex items-center gap-2 rounded-lg border border-border px-4 py-3 text-sm text-foreground underline">
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          {b.name}
        </a>
      ) : (
        <label className={`${btnGhost} cursor-pointer border border-dashed border-border focus-within:ring-2 focus-within:ring-accent/50`}>
          <Paperclip className="h-4 w-4" aria-hidden="true" />
          Attach file
          <input type="file" className="sr-only" onChange={(e) => upload(b, e.target.files?.[0], false)} />
        </label>
      );
    return <TextBlock {...textProps} />;
  };

  return (
    <div className="space-y-4">
      <div className="sticky top-16 z-10 flex flex-wrap items-center justify-between gap-3 border-b border-border bg-white/90 py-2 backdrop-blur-md">
        <div className="flex items-center gap-1" role="toolbar" aria-label="Text formatting">
          <button type="button" aria-label="Bold" className={toolBtn} onMouseDown={(e) => e.preventDefault()} onClick={() => run("bold")}>
            <Bold className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Italic" className={toolBtn} onMouseDown={(e) => e.preventDefault()} onClick={() => run("italic")}>
            <Italic className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Underline" className={toolBtn} onMouseDown={(e) => e.preventDefault()} onClick={() => run("underline")}>
            <Underline className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" aria-label="Add link" className={toolBtn} onMouseDown={(e) => e.preventDefault()} onClick={addLink}>
            <Link2 className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex items-center gap-4 text-xs text-muted-foreground" aria-live="polite">
          <span className="inline-flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary text-[10px] font-medium text-primary-foreground">Y</span>
            Editing
          </span>
          <span className="inline-flex items-center gap-1">
            {saved && <Check className="h-4 w-4 text-success" aria-hidden="true" />}
            {saved ? "Saved" : "Saving…"}
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-3xl py-4">
        {blocks.map((b, i) => (
          <div
            key={b.id}
            onDragOver={(e) => {
              if (!dragId) return;
              e.preventDefault();
              setOverId(b.id);
            }}
            onDrop={(e) => {
              e.preventDefault();
              drop(b.id);
            }}
            className={`group relative flex items-start gap-1 border-t-2 ${
              overId === b.id && dragId !== b.id ? "border-accent" : "border-transparent"
            }`}
          >
            <div className="flex w-12 shrink-0 justify-end gap-0.5 pt-1.5 opacity-100 transition-opacity duration-200 focus-within:opacity-100 md:opacity-0 md:group-hover:opacity-100">
              <button
                type="button"
                draggable
                aria-label="Drag to reorder, or press the up and down arrow keys"
                onDragStart={(e) => {
                  e.dataTransfer.setData("text/plain", b.id);
                  setDragId(b.id);
                }}
                onDragEnd={() => {
                  setDragId(null);
                  setOverId(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") {
                    e.preventDefault();
                    move(i, i - 1);
                  }
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    move(i, i + 1);
                  }
                }}
                className="cursor-grab rounded-md p-1 text-muted-foreground hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <GripVertical className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Delete block"
                onClick={() => removeBlock(b.id)}
                className="rounded-md p-1 text-muted-foreground hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="relative min-w-0 flex-1 py-0.5">
              {renderBody(b, i)}
              {slash?.id === b.id && filtered.length > 0 && (
                <ul
                  role="listbox"
                  aria-label="Block types"
                  className="absolute left-0 top-full z-20 mt-1 max-h-72 w-72 overflow-auto rounded-lg border border-border bg-white p-1 shadow-lg"
                >
                  {filtered.map((c, ci) => (
                    <li key={c.type} role="option" aria-selected={ci === slash.index}>
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => applyCommand(b.id, c.type)}
                        className={`flex w-full items-center gap-3 rounded-md px-3 py-2 text-left transition-colors duration-200 ${
                          ci === slash.index ? "bg-secondary" : "hover:bg-secondary"
                        }`}
                      >
                        <c.icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                        <span>
                          <span className="block text-sm font-medium text-foreground">{c.label}</span>
                          <span className="block text-xs text-muted-foreground">{c.hint}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}