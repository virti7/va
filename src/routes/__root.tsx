/// <reference types="vite/client" />
import { HeadContent, Scripts, createRootRoute, useLocation, useNavigate } from "@tanstack/react-router";
import { Theme } from "@radix-ui/themes";
import { ToastContainer } from "react-toastify";
import radixCss from "@radix-ui/themes/styles.css?url";
import toastifyCss from "react-toastify/dist/ReactToastify.css?url";
import "../../styles.css";
import { seo, site, structuredDataJson } from "../meku-seo";
import NotFound from "../pages/NotFound";
import AppShell from "../components/AppShell";
import { WorkspaceProvider } from "../components/WorkspaceStore";
import { AuthProvider, useAuth } from "../lib/auth";

const AUTH_ROUTES = ["/auth/login", "/auth/register", "/auth/forgot-password", "/auth/reset-password"];

export const Route = createRootRoute({
  head: () => {
    const defaults = seo();
    return {
      meta: [
        { charSet: "utf-8" },
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "generator", content: "Meku" },
        { name: "robots", content: site.robots },
        { property: "og:type", content: "website" },
        { property: "og:site_name", content: site.title },
        { property: "og:locale", content: site.locale },
        { name: "twitter:card", content: "summary_large_image" },
        ...defaults.meta,
      ],
      links: [
        { rel: "icon", href: site.favicon },
        { rel: "stylesheet", href: radixCss },
        { rel: "stylesheet", href: toastifyCss },
      ],
      scripts: [{ type: "application/ld+json", children: structuredDataJson }],
    };
  },
  component: RootComponent,
  notFoundComponent: NotFoundRoute,
});

function NotFoundRoute() {
  return (
    <>
      <title>{"Page not found | " + site.title}</title>
      <meta name="robots" content="noindex" />
      <NotFound />
    </>
  );
}

function Body() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const isAuthRoute = AUTH_ROUTES.includes(location.pathname);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-md px-6 py-24 text-center">
        <p className="text-sm text-muted-foreground">Loading session…</p>
      </div>
    );
  }

  if (!isAuthenticated && !isAuthRoute) {
    navigate({ to: "/auth/login" });
    return null;
  }

  if (isAuthenticated && isAuthRoute) {
    navigate({ to: "/" });
    return null;
  }

  return <AppShell />;
}

function RootComponent() {
  return (
    <html lang={site.lang}>
      <head>
        <HeadContent />
      </head>
      <body className="bg-background font-sans text-foreground antialiased">
        <Theme appearance="light" radius="large" scaling="100%">
          <AuthProvider>
            <WorkspaceProvider>
              <Body />
            </WorkspaceProvider>
          </AuthProvider>
          <ToastContainer position="top-right" autoClose={3000} newestOnTop closeOnClick pauseOnHover />
        </Theme>
        <Scripts />
      </body>
    </html>
  );
}
