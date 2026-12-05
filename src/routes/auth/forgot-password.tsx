import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useAuth } from "../../lib/auth";
import { btnPrimary, btnGhost, inputClass, Labeled } from "../../components/Fields";
import { seo } from "../../meku-seo";

export const Route = createFileRoute("/auth/forgot-password")({
  ssr: false,
  head: () => seo({ title: "Reset password", path: "/auth/forgot-password", noindex: true }),
  component: ForgotPasswordPage,
});

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const { resetPassword } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    const email = formData.get("email") as string;
    const { error: err } = await resetPassword(email);
    setLoading(false);
    if (err) {
      setError(err);
    } else {
      setSent(true);
    }
  };

  if (sent) {
    return (
      <div className="mx-auto max-w-md px-6 py-12 text-center">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Check your email</h1>
        </div>
        <p className="text-sm text-muted-foreground">
          A password reset link has been sent to your inbox. Follow the link to set a new password.
        </p>
        <div className="mt-8">
          <Link to="/auth/login" className={btnPrimary}>
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Reset password</h1>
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
        <button type="submit" disabled={loading} className={btnPrimary}>
          {loading ? "Sending…" : "Send reset link"}
        </button>
        <p className="text-xs text-muted-foreground">
          Remember your password?{" "}
          <Link to="/auth/login" className="text-foreground underline underline-offset-2 hover:text-charcoal focus:outline-none">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
