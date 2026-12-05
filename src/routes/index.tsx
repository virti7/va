import { createFileRoute } from "@tanstack/react-router";
import Home from "../pages/Home";
import { seo } from "../meku-seo";

export const Route = createFileRoute("/")({
  head: () => seo({ title: "Dashboard", path: "/" }),
  component: Home,
});