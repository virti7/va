import { createFileRoute } from "@tanstack/react-router";
import { seo } from "../../meku-seo";
import ProjectDetail from "../../pages/ProjectDetail";
import { PHASES, PROJECT_TABS, type PhaseKey, type ProjectTab } from "../../components/WorkspaceStore";

export const Route = createFileRoute("/projects/$id")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>): { tab?: ProjectTab; phase?: PhaseKey } => ({
    tab: PROJECT_TABS.find((t) => t === search.tab),
    phase: PHASES.find((p) => p.key === search.phase)?.key,
  }),
  head: ({ params }) => seo({ title: "Project", path: `/projects/${params.id}`, noindex: true }),
  component: ProjectDetail,
});