import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "../../lib/auth";
import { btnPrimary, btnGhost, inputClass, Labeled } from "../../components/Fields";
import { seo } from "../../meku-seo";

export const Route = createFileRoute("/auth/login")({
  ssr: false,
  head: () => seo({ title: "Log in", path: "/auth/login", noindex: true }),
  component: LoginPage,
});

export default function LoginPage() {
  const navigate = useNavigate();
  const { signIn } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email") as string;
    const password = formData.get("password") as string;
    const { error: err } = await signIn(email, password);
    setLoading(false);
    if (err) {
      setError(err);
    } else {
      navigate({ to: "/" });
    }
  };

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Log in</h1>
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
        <div className="flex items-center justify-between">
          <button type="submit" disabled={loading} className={btnPrimary}>
            {loading ? "Signing in…" : "Sign in"}
          </button>
          <Link to="/auth/register" className={btnGhost}>
            Create account
          </Link>
        </div>
        <p className="text-xs text-muted-foreground">
          Forgot your password?{" "}
          <Link to="/auth/forgot-password" className="text-foreground underline underline-offset-2 hover:text-charcoal focus:outline-none">
            Reset it
          </Link>
        </p>
      </form>
    </div>
  );
}
