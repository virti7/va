import { createFileRoute } from "@tanstack/react-router";
import { seo } from "../meku-seo";
import Documents from "../pages/Documents";

export const Route = createFileRoute("/documents")({
  head: () => seo({ title: "Documents", path: "/documents", noindex: true }),
  component: Documents,
});