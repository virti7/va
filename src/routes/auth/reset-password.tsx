import { createFileRoute, useNavigate, useSearch } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { Link } from "@tanstack/react-router";
import { getSupabase } from "../../lib/supabase";
import { useAuth } from "../../lib/auth";
import { btnPrimary, btnGhost, inputClass, Labeled } from "../../components/Fields";
import { seo } from "../../meku-seo";

export const Route = createFileRoute("/auth/reset-password")({
  ssr: false,
  validateSearch: (search: Record<string, unknown>) => ({
    access_token: typeof search.access_token === "string" ? search.access_token : undefined,
    refresh_token: typeof search.refresh_token === "string" ? search.refresh_token : undefined,
    type: typeof search.type === "string" ? search.type : undefined,
  }),
  head: () => seo({ title: "Set new password", path: "/auth/reset-password", noindex: true }),
  component: ResetPasswordPage,
});

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const search: any = (useSearch as any)();
  const { updatePassword, signOut } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    const accessToken = search.access_token;
    const refreshToken = search.refresh_token;
    const type = search.type;

    if (accessToken && refreshToken && type === "recovery") {
      getSupabase()!.auth.setSession({ access_token: accessToken, refresh_token: refreshToken }).then(({ data, error }) => {
        if (error) {
          setError("Invalid or expired reset link. Please request a new one.");
        } else if (data.session) {
          setSessionReady(true);
        } else {
          setError("Invalid reset link. Please request a new one.");
        }
      });
    } else {
      setError("No reset link found. Please request a new one.");
    }
  }, [search.access_token, search.refresh_token, search.type]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setLoading(true);
    const formData = new FormData(event.currentTarget);
    const newPassword = formData.get("password") as string;
    const { error: err } = await updatePassword(newPassword);
    setLoading(false);
    if (err) {
      setError(err);
    } else {
      setDone(true);
    }
  };

  if (done) {
    return (
      <div className="mx-auto max-w-md px-6 py-12 text-center">
        <div className="space-y-2">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
          <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Password updated</h1>
        </div>
        <p className="text-sm text-muted-foreground">Your password has been changed successfully.</p>
        <div className="mt-8">
          <Link to="/auth/login" className={btnPrimary}>
            Sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md px-6 py-12">
      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">Account</p>
        <h1 className="font-heading text-2xl font-semibold tracking-tight text-foreground">Set new password</h1>
      </div>
      {error && (
        <div className="mb-4 rounded-md border border-active bg-active/10 p-3 text-xs text-active">
          {error}
        </div>
      )}
      {!sessionReady && !error ? (
        <p className="text-xs text-muted-foreground">Validating reset link…</p>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4 no-validate">
          <Labeled label="New password">
            <input
              name="password"
              type="password"
              className={inputClass}
              placeholder="••••••••"
              required
            />
          </Labeled>
          <button type="submit" disabled={loading || !sessionReady} className={btnPrimary}>
            {loading ? "Updating…" : "Update password"}
          </button>
        </form>
      )}
      <p className="text-xs text-muted-foreground">
        Didn't receive a link?{" "}
        <Link to="/auth/forgot-password" className="text-foreground underline underline-offset-2 hover:text-charcoal focus:outline-none">
          Request one
        </Link>
      </p>
    </div>
  );
}
