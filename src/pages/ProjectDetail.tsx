import { useEffect } from "react";
import { Link, getRouteApi } from "@tanstack/react-router";
import { FileText } from "lucide-react";
import BlockEditor from "../components/BlockEditor";
import { btnOutline } from "../components/Fields";
import PhaseNav from "../components/PhaseNav";
import PhasePanel from "../components/PhasePanel";
import ProjectDetailsTab from "../components/ProjectDetailsTab";
import ProjectHeader from "../components/ProjectHeader";
import {
  PHASES,
  PROJECT_TABS,
  currentPhaseOf,
  formatDate,
  useWorkspace,
  type ProjectTab,
} from "../components/WorkspaceStore";

const routeApi = getRouteApi("/projects/$id");

const TAB_LABEL: Record<ProjectTab, string> = {
  overview: "Overview",
  progress: "Progress",
  document: "Document",
  details: "Details",
};

export default function ProjectDetail() {
  const { id } = routeApi.useParams();
  const search = routeApi.useSearch();
  const { allProjects, update, workspace, setWorkspace } = useWorkspace();
  const project = allProjects.find((p) => p.id === id);

  useEffect(() => {
    if (project && project.workspace !== workspace) setWorkspace(project.workspace);
  }, [project, workspace, setWorkspace]);

  if (!project) {
    return (
      <div className="mx-auto max-w-4xl px-6 py-16 text-center">
        <h1 className="font-heading text-2xl font-semibold text-foreground">Project not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">This project does not exist in the current session.</p>
        <Link to="/projects" className={`${btnOutline} mt-8`}>
          Back to projects
        </Link>
      </div>
    );
  }

  const tab: ProjectTab = search.tab ?? "overview";
  const phase = search.phase ?? currentPhaseOf(project);
  const docTitle = project.blocks[0]?.text.replace(/<[^>]*>/g, "") || `${project.name} Project Documentation`;

  const recent = PHASES.flatMap((ph) => project.phases[ph.key].entries.map((e) => ({ phase: ph, entry: e })))
    .sort((a, b) => b.entry.date.localeCompare(a.entry.date))
    .slice(0, 6);
  const openThreads = PHASES.flatMap((ph) =>
    project.phases[ph.key].threads.filter((t) => t.status === "open" || t.status === "changes").map((t) => ({ phase: ph, thread: t })),
  );

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-5">
      <ProjectHeader project={project} />
      <PhaseNav project={project} viewed={phase} active={tab === "progress"} />
      <nav aria-label="Project sections" className="mt-4 border-b border-border">
        {PROJECT_TABS.map((t) => (
          <Link
            key={t}
            to="/projects/$id"
            params={{ id: project.id }}
            search={{ tab: t, phase }}
            aria-current={tab === t ? "page" : undefined}
            className={`-mb-px border-b-2 px-3 py-2 text-sm transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
              tab === t ? "border-charcoal font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            {TAB_LABEL[t]}
          </Link>
        ))}
      </nav>

      <div className="pt-5">
        {tab === "overview" && (
          <div className="space-y-6">
            <Link
              to="/projects/$id"
              params={{ id: project.id }}
              search={{ tab: "document", phase }}
              className="flex items-center gap-3 rounded-md border border-border p-3 transition-colors duration-200 hover:border-charcoal focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
            >
              <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
              <span>
                <span className="block text-sm font-medium text-foreground">{docTitle}</span>
                <span className="block text-[10px] text-muted-foreground">Open the overall project document</span>
              </span>
            </Link>

            <div className="grid gap-6 lg:grid-cols-2">
              <section aria-label="Recent updates" className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">Recent updates</h2>
                {recent.length === 0 ? (
                  <p className="border-y border-border py-3 text-xs text-muted-foreground">No updates yet. Post one from a phase.</p>
                ) : (
                  <ul className="divide-y divide-border border-y border-border">
                    {recent.map((r) => (
                      <li key={r.entry.id} className="py-2 text-sm">
                        <p className="text-xs text-muted-foreground">
                          {r.phase.label} · {r.entry.author} · {formatDate(r.entry.date)}
                        </p>
                        <p className="mt-0.5 text-foreground">{r.entry.text}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <section aria-label="Open feedback" className="space-y-2">
                <h2 className="text-sm font-semibold text-foreground">Open feedback</h2>
                {openThreads.length === 0 ? (
                  <p className="border-y border-border py-3 text-xs text-muted-foreground">No open feedback requests.</p>
                ) : (
                  <ul className="divide-y divide-border border-y border-border">
                    {openThreads.map((o) => (
                      <li key={o.thread.id}>
                        <Link
                          to="/projects/$id"
                          params={{ id: project.id }}
                          search={{ tab: "progress", phase: o.phase.key }}
                          className="block py-2 text-sm transition-colors duration-200 hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                        >
                          <span className="block text-xs text-muted-foreground">{o.phase.label}</span>
                          <span className="block text-foreground">{o.thread.text}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          </div>
        )}
        {tab === "progress" && <PhasePanel key={phase} project={project} phase={phase} />}
        {tab === "document" && (
          <BlockEditor
            blocks={project.blocks}
            onChange={(blocks) => update(project.id, (p) => ({ ...p, blocks }))}
          />
        )}
        {tab === "details" && <ProjectDetailsTab project={project} />}
      </div>
    </div>
  );
}
