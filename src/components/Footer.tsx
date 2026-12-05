import { Link } from "@tanstack/react-router";
import { Globe, Mail, Rss } from "lucide-react";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { to: "/", label: "Dashboard" },
      { to: "/projects", label: "Projects" },
      { to: "/documents", label: "Documents" },
    ],
  },
  {
    title: "Company",
    links: [
      { to: "/feedback", label: "Feedback" },
      { to: "/activity", label: "Activity" },
    ],
  },
  {
    title: "Legal",
    links: [
      { to: "/terms", label: "Terms" },
      { to: "/privacy", label: "Privacy" },
    ],
  },
] as const;

const SOCIAL = [
  { href: "mailto:hello@tandem.work", label: "Email Tandem", icon: Mail },
  { href: "https://tandem.work", label: "Tandem website", icon: Globe },
  { href: "https://tandem.work/feed", label: "Tandem updates feed", icon: Rss },
];

export default function Footer() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto max-w-[1400px] px-6 py-12">
        <div className="grid gap-12 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div className="space-y-4">
            <p className="font-heading text-xl font-semibold text-foreground">Tandem</p>
            <p className="max-w-xs text-sm text-muted-foreground">A shared workspace for two agency partners to build client work and their own products.</p>
            <div className="flex gap-2">
              {SOCIAL.map((s) => (
                <a
                  key={s.href}
                  href={s.href}
                  aria-label={s.label}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-lg border border-border p-2 text-muted-foreground transition-all duration-200 hover:border-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                >
                  <s.icon className="h-4 w-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title} className="space-y-4">
              <h2 className="text-xs font-medium uppercase tracking-wider text-foreground">{col.title}</h2>
              <ul className="space-y-3">
                {col.links.map((l) => (
                  <li key={l.to}>
                    <Link
                      to={l.to}
                      className="text-sm text-muted-foreground transition-colors duration-200 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="mt-12 flex flex-col gap-4 border-t border-border pt-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 Tandem</p>
          <div className="flex gap-6">
            <Link to="/terms" className="transition-colors duration-200 hover:text-foreground">
              Terms
            </Link>
            <Link to="/privacy" className="transition-colors duration-200 hover:text-foreground">
              Privacy
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}