import { Trash2 } from "lucide-react";
import AddRow from "./AddRow";
import { Labeled, TextField, inputClass } from "./Fields";
import {
  DEPLOY_STATUSES,
  MEMBERS,
  formatDate,
  money,
  uid,
  useWorkspace,
  type DeployStatus,
  type Details,
  type Project,
} from "./WorkspaceStore";

const CATEGORIES = ["Development", "Hosting and domain", "Subscription"];

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{label}</dt>
      <dd className="mt-1 font-heading text-2xl font-semibold text-foreground">{value}</dd>
    </div>
  );
}

function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="rounded-lg p-1.5 text-muted-foreground transition-all duration-200 hover:bg-secondary hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
    >
      <Trash2 className="h-4 w-4" aria-hidden="true" />
    </button>
  );
}

export default function ProjectDetailsTab({ project }: { project: Project }) {
  const { update } = useWorkspace();
  const d = project.details;
  const isClient = project.workspace === "client";
  const set = (patch: Partial<Details>) => update(project.id, (p) => ({ ...p, details: { ...p.details, ...patch } }));

  const received = d.payments.filter((p) => p.received).reduce((s, p) => s + p.amount, 0);
  const expenseTotal = d.expenses.reduce((s, e) => s + e.amount, 0);
  const investment = d.contributions.reduce((s, c) => s + c.amount, 0);

  return (
    <div className="space-y-12">
      <section aria-label="Hosting and links" className="space-y-6">
        <h2 className="font-heading text-xl font-semibold text-foreground">Hosting and deployment</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <TextField label="Hosting provider" value={d.hostingProvider} onCommit={(v) => set({ hostingProvider: v })} />
          <TextField label="Domain name" value={d.domain} onCommit={(v) => set({ domain: v })} />
          <TextField label="GitHub repository" value={d.repo} placeholder="https://" onCommit={(v) => set({ repo: v })} />
          <TextField label="Staging URL" value={d.stagingUrl} placeholder="https://" onCommit={(v) => set({ stagingUrl: v })} />
          <TextField label="Production URL" value={d.productionUrl} placeholder="https://" onCommit={(v) => set({ productionUrl: v })} />
          <TextField label="Renewal date" type="date" value={d.renewal} onCommit={(v) => set({ renewal: v })} />
          <Labeled label="Deployment status">
            <select
              value={d.deployStatus}
              onChange={(e) => set({ deployStatus: e.target.value as DeployStatus })}
              className={inputClass}
            >
              {DEPLOY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </Labeled>
        </div>
        <p className="text-sm text-muted-foreground">Do not store passwords or secret API keys here.</p>
      </section>

      <section aria-label={isClient ? "Payments" : "Investment"} className="space-y-6 border-t border-border pt-12">
        <h2 className="font-heading text-xl font-semibold text-foreground">{isClient ? "Payments" : "Investment"}</h2>
        {isClient ? (
          <>
            <dl className="grid gap-6 sm:grid-cols-3">
              <div className="space-y-1.5">
                <TextField label="Total project amount" type="number" value={String(d.total)} onCommit={(v) => set({ total: Number(v) || 0 })} />
              </div>
              <Stat label="Amount received" value={money(received)} />
              <Stat label="Outstanding" value={money(Math.max(d.total - received, 0))} />
            </dl>
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Payment milestones</h3>
              {d.payments.length === 0 ? (
                <p className="text-sm text-muted-foreground">No milestones yet.</p>
              ) : (
                <ul className="divide-y divide-border border-y border-border">
                  {d.payments.map((p) => (
                    <li key={p.id} className="flex items-center gap-4 py-3 text-sm">
                      <input
                        type="checkbox"
                        checked={p.received}
                        aria-label={`${p.label} received`}
                        onChange={() =>
                          set({ payments: d.payments.map((x) => (x.id === p.id ? { ...x, received: !x.received } : x)) })
                        }
                        className="h-4 w-4 accent-[hsl(var(--success))]"
                      />
                      <span className="flex-1 text-foreground">{p.label}</span>
                      <span className="text-muted-foreground">{formatDate(p.date)}</span>
                      <span className="w-24 text-right tabular-nums text-foreground">{money(p.amount)}</span>
                      <RemoveButton label={`Remove ${p.label}`} onClick={() => set({ payments: d.payments.filter((x) => x.id !== p.id) })} />
                    </li>
                  ))}
                </ul>
              )}
              <AddRow
                label="Add milestone"
                fields={[
                  { name: "label", placeholder: "Milestone name" },
                  { name: "amount", placeholder: "Amount", type: "number" },
                  { name: "date", placeholder: "Payment date", type: "date" },
                ]}
                onAdd={(v) =>
                  set({
                    payments: [
                      ...d.payments,
                      { id: uid(), label: v.label, amount: Number(v.amount) || 0, date: v.date, received: false },
                    ],
                  })
                }
              />
            </div>
          </>
        ) : (
          <>
            <dl className="grid gap-6 sm:grid-cols-3">
              <Stat label="Total investment" value={money(investment)} />
              <Stat label="Total expenses" value={money(expenseTotal)} />
              <Stat label="Recurring subscriptions" value={money(d.expenses.filter((e) => e.category === "Subscription").reduce((s, e) => s + e.amount, 0))} />
            </dl>
            <div className="space-y-4">
              <h3 className="text-sm font-medium text-foreground">Partner contributions</h3>
              {d.contributions.length === 0 ? (
                <p className="text-sm text-muted-foreground">No contributions yet.</p>
              ) : (
                <ul className="divide-y divide-border border-y border-border">
                  {d.contributions.map((c) => (
                    <li key={c.id} className="flex items-center gap-4 py-3 text-sm">
                      <span className="flex-1 text-foreground">{c.partner}</span>
                      <span className="tabular-nums text-foreground">{money(c.amount)}</span>
                      <RemoveButton label={`Remove contribution from ${c.partner}`} onClick={() => set({ contributions: d.contributions.filter((x) => x.id !== c.id) })} />
                    </li>
                  ))}
                </ul>
              )}
              <AddRow
                label="Add contribution"
                fields={[
                  { name: "partner", placeholder: "Partner", type: "select", options: MEMBERS },
                  { name: "amount", placeholder: "Amount", type: "number" },
                ]}
                onAdd={(v) =>
                  set({ contributions: [...d.contributions, { id: uid(), partner: v.partner, amount: Number(v.amount) || 0 }] })
                }
              />
            </div>
          </>
        )}
      </section>

      <section aria-label="Expenses" className="space-y-4 border-t border-border pt-12">
        <h2 className="font-heading text-xl font-semibold text-foreground">Expenses</h2>
        {d.expenses.length === 0 ? (
          <p className="text-sm text-muted-foreground">No expenses recorded.</p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {d.expenses.map((e) => (
              <li key={e.id} className="flex items-center gap-4 py-3 text-sm">
                <span className="flex-1 text-foreground">{e.label}</span>
                {!isClient && (
                  <span className="text-muted-foreground">
                    {e.category}
                    {e.category === "Subscription" ? " · recurring" : ""}
                  </span>
                )}
                <span className="w-24 text-right tabular-nums text-foreground">{money(e.amount)}</span>
                <RemoveButton label={`Remove ${e.label}`} onClick={() => set({ expenses: d.expenses.filter((x) => x.id !== e.id) })} />
              </li>
            ))}
          </ul>
        )}
        <AddRow
          label="Add expense"
          fields={
            isClient
              ? [
                  { name: "label", placeholder: "Expense" },
                  { name: "amount", placeholder: "Amount", type: "number" },
                ]
              : [
                  { name: "label", placeholder: "Expense" },
                  { name: "amount", placeholder: "Amount", type: "number" },
                  { name: "category", placeholder: "Category", type: "select", options: CATEGORIES },
                ]
          }
          onAdd={(v) =>
            set({
              expenses: [
                ...d.expenses,
                { id: uid(), label: v.label, amount: Number(v.amount) || 0, category: v.category || "Development" },
              ],
            })
          }
        />
      </section>
    </div>
  );
}