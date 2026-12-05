import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, Plus } from "lucide-react";
import { useWorkspace } from "./WorkspaceStore";

export default function Header({ onOpenMenu, menuOpen }: { onOpenMenu: () => void; menuOpen: boolean }) {
  const [scrolled, setScrolled] = useState(false);
  const { setNewProjectOpen } = useWorkspace();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b border-border transition-all duration-300 ${
        scrolled ? "bg-white" : "bg-white/80 backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenMenu}
            aria-label="Open navigation"
            aria-expanded={menuOpen}
            className="rounded-lg p-2 text-foreground transition-all duration-200 hover:bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Link
            to="/"
            className="rounded-lg font-heading text-xl font-semibold tracking-tight text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            Tandem
          </Link>
        </div>
        <button
          type="button"
          onClick={() => setNewProjectOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-medium text-primary-foreground transition-all duration-200 hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 focus-visible:ring-offset-2"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New project
        </button>
      </div>
    </header>
  );
}