import { createFileRoute } from "@tanstack/react-router";
import { seo } from "../meku-seo";
import ComingSoon from "../pages/ComingSoon";

export const Route = createFileRoute("/privacy")({
  head: () => seo({ title: "Privacy", description: "Privacy policy for Tandem.", path: "/privacy" }),
  component: ComingSoon,
});