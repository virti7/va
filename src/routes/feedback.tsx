import { createFileRoute } from "@tanstack/react-router";
import { seo } from "../meku-seo";
import ComingSoon from "../pages/ComingSoon";

export const Route = createFileRoute("/feedback")({
  head: () => seo({ title: "Feedback", description: "Feedback requests across your workspace projects.", path: "/feedback" }),
  component: ComingSoon,
});