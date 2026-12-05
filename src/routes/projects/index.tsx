import { createFileRoute } from "@tanstack/react-router";
import { seo } from "../../meku-seo";
import Projects from "../../pages/Projects";

export const Route = createFileRoute("/projects/")({
  head: () => seo({ title: "Projects", path: "/projects", noindex: true }),
  component: Projects,
});