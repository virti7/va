import { createFileRoute } from "@tanstack/react-router";
import { seo } from "../meku-seo";
import ComingSoon from "../pages/ComingSoon";

export const Route = createFileRoute("/activity")({
  head: () => seo({ title: "Activity", description: "Activity history across your workspace projects.", path: "/activity" }),
  component: ComingSoon,
});