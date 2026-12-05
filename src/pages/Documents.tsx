import { Link } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import { btnOutline } from "../components/Fields";
import Reveal from "../components/Reveal";
import { StatusPill } from "../components/StatusBits";
import { currentPhaseOf, useWorkspace } from "../components/WorkspaceStore";

export default function Documents() {
  const { workspace, projects, setNewProjectOpen } = useWorkspace();

  return (
    <div className="mx-auto max-w-4xl px-6 py-12">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{workspace === "client" ? "Client work" : "Company"}</p>
        <h1 className="font-heading text-3xl font-semibold tracking-tight text-foreground">Documents</h1>
      </div>

      {projects.length === 0 ? (
        <div className="mt-12 space-y-4 border-y border-border py-16 text-center">
          <p className="text-sm text-muted-foreground">Every project has its own document. Create a project to start writing.</p>
          <button type="button" onClick={() => setNewProjectOpen(true)} className={btnOutline}>
            New project
          </button>
        </div>
      ) : (
        <ul className="mt-12 divide-y divide-border border-y border-border">
          {projects.map((p, i) => (
            <li key={p.id}>
              <Reveal delay={i * 0.05}>
                <Link
                  to="/projects/$id"
                  params={{ id: p.id }}
                  search={{ tab: "document", phase: currentPhaseOf(p) }}
                  className="flex items-center gap-4 px-1 py-4 transition-colors duration-200 hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  <FileText className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
                  <span className="flex-1">
                    <span className="block text-sm font-medium text-foreground">{p.name} Project Documentation</span>
                    <span className="block text-xs text-muted-foreground">{p.blocks.length} blocks</span>
                  </span>
                  <StatusPill status={p.status} />
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}