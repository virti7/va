import { createFileRoute } from "@tanstack/react-router";
import { seo } from "../meku-seo";
import ComingSoon from "../pages/ComingSoon";

export const Route = createFileRoute("/terms")({
  head: () => seo({ title: "Terms", description: "Terms of service for Tandem.", path: "/terms" }),
  component: ComingSoon,
});