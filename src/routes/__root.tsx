import { startAuthSessionSync } from "@/lib/authSession";
import { captureConfirmationRedirect } from "@/lib/authRedirect";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import floralBg from "../assets/floral-bg.svg";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { bootStore, useStore } from "@/lib/store";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Samanvay — Your wedding. Perfectly planned." },
      {
        name: "description",
        content: "AI-powered wedding planning and timeline orchestration for couples and planners.",
      },
      { property: "og:title", content: "Samanvay" },
      {
        property: "og:description",
        content: "AI-powered wedding planning and timeline orchestration.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500;1,600&family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600&display=swap",
      },
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const router = useRouter();

  const { queryClient } = Route.useRouteContext();

  useEffect(() => {
    let cancelled = false;
    let stop: (() => void) | undefined;
    void bootStore()
      .then(() => {
        if (cancelled) return;
        stop = startAuthSessionSync();
        // Older emails may use the Site URL rather than the new explicit callback.
        const redirect = captureConfirmationRedirect();
        if (redirect?.type === "recovery" && window.location.pathname !== "/auth/reset-password") {
          void router.navigate({ to: "/auth/reset-password", replace: true });
          return;
        }
        if (
          redirect &&
          !redirect.callback &&
          (redirect.error || (redirect.implicit && redirect.type === "signup"))
        ) {
          void router.navigate({ to: "/auth/confirm", replace: true });
        }
      })
      .catch(() => {
        if (!cancelled) useStore.getState().setSupabaseAuthReady(true);
      });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, [router]);

  return (
    <QueryClientProvider client={queryClient}>
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 -z-10 bg-background"
        style={{
          backgroundImage: `url(${floralBg})`,
          backgroundSize: "720px",
          backgroundRepeat: "repeat",
        }}
      />
      <Outlet />
      <Toaster position="top-center" richColors />
    </QueryClientProvider>
  );
}
