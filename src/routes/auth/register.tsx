import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "../../lib/auth";
import { btnPrimary, btnGhost, inputClass, Labeled } from "../../components/Fields";
import { seo } from "../../meku-seo";

export const Route = createFileRoute("/auth/register")({
  ssr: false,
  head: () => seo({ title: "Create account", path: "/auth/register", noindex: true }),
  component: RegisterPage,
});

export default function RegisterPage() {
  const navigate = useNavigate();
  const { signUp } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const { error: err } = await signUp(email, password);
    setLoading(false);
    if (err) {
      setError(err);
    } else {
      navigate({ to: "/auth/login", search: { registered: "true" } });
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Create account</h1>
      </div>
      {error && (
        <div className="mb-4 rounded-md border border-active bg-active/10 p-3 text-xs text-active">
          {error}
        </div>
      )}
      <form onSubmit={onSubmit} className="space-y-4 no-validate">
        <Labeled label="Email address">
          <input
            name="email"
            type="email"
            className={inputClass}
            placeholder="you@agency.com"
            required
          />
        </Labeled>
        <Labeled label="Password">
          <input
            name="password"
            type="password"
            className={inputClass}
            placeholder="••••••••"
            required
          />
        </Labeled>
        <button type="submit" disabled={loading} className={btnPrimary}>
          {loading ? "Creating account…" : "Create account"}
        </button>
        <p className="text-xs text-muted-foreground">
          Already have an account?{" "}
          <Link to="/auth/login" className="text-foreground underline underline-offset-2 hover:text-charcoal focus:outline-none">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
