import { Outlet, useNavigate } from "@tanstack/react-router";
import { useAuth } from "../lib/auth";
import { Loader2 } from "lucide-react";

export default function ProtectedRoute() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" aria-hidden="true" />
        <p className="mt-4 text-sm text-muted-foreground">Loading session…</p>
      </div>
    );
  }

  if (!isAuthenticated || !user) {
    navigate({ to: "/auth/login" });
    return null;
  }

  return <Outlet />;
}
