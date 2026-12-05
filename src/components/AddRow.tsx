import { useState, type FormEvent } from "react";
import { Plus } from "lucide-react";
import { btnGhost, btnPrimary, inputClass } from "./Fields";

export interface FieldDef {
  name: string;
  placeholder: string;
  type?: "text" | "number" | "date" | "textarea" | "select";
  options?: string[];
}

interface AddRowProps {
  label: string;
  fields: FieldDef[];
  submitLabel?: string;
  onAdd: (values: Record<string, string>) => boolean | void;
}

export default function AddRow({ label, fields, submitLabel = "Add", onAdd }: AddRowProps) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});

  const close = () => {
    setValues({});
    setOpen(false);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const full = Object.fromEntries(fields.map((f) => [f.name, (values[f.name] ?? f.options?.[0] ?? "").trim()]));
    if (!full[fields[0].name]) return;
    if (onAdd(full) === false) return;
    close();
  };

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={btnGhost}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-lg border border-border p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {fields.map((f, i) => {
          const common = {
            "aria-label": f.placeholder,
            className: `${inputClass} ${f.type === "textarea" || fields.length === 1 ? "sm:col-span-2" : ""}`,
          };
          if (f.type === "textarea") {
            return (
              <textarea
                key={f.name}
                {...common}
                rows={3}
                autoFocus={i === 0}
                placeholder={f.placeholder}
                value={values[f.name] ?? ""}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              />
            );
          }
          if (f.type === "select") {
            return (
              <select
                key={f.name}
                {...common}
                value={values[f.name] ?? f.options?.[0] ?? ""}
                onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
              >
                {f.options?.map((o) => (
                  <option key={o} value={o}>
                    {o}
                  </option>
                ))}
              </select>
            );
          }
          return (
            <input
              key={f.name}
              {...common}
              type={f.type ?? "text"}
              autoFocus={i === 0}
              placeholder={f.placeholder}
              value={values[f.name] ?? ""}
              onChange={(e) => setValues({ ...values, [f.name]: e.target.value })}
            />
          );
        })}
      </div>
      <div className="flex gap-2">
        <button type="submit" className={btnPrimary}>
          {submitLabel}
        </button>
        <button type="button" onClick={close} className={btnGhost}>
          Cancel
        </button>
      </div>
    </form>
  );
}