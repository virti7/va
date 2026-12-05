import type { TaskAssignee } from "./WorkspaceStore";

export function Avatar({ user, size = 20 }: { user: TaskAssignee; size?: number }) {
  if (!user) return null;
  const initial = user === "You" ? "Y" : "P";
  return (
    <span
      aria-label={user}
      title={user}
      className={`flex shrink-0 items-center justify-center rounded-full border border-border text-xs font-medium transition-colors duration-200 ${
        user === "You" ? "bg-charcoal text-white" : "bg-secondary text-foreground"
      }`}
      style={{ width: size, height: size }}
    >
      {initial}
    </span>
  );
}
