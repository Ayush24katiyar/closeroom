"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Alert } from "@/components/ui/alert";
import { Button, buttonStyles } from "@/components/ui/button";
import {
  IconAudit,
  IconClients,
  IconClose,
  IconDashboard,
  IconLogout,
  IconMenu,
  IconPlus,
  IconRequests,
  IconTemplates,
  LogoMark,
} from "@/components/ui/icons";
import { Spinner } from "@/components/ui/spinner";
import { getMe, logout } from "@/lib/api/auth";
import { ApiError, errorMessage } from "@/lib/api/http";
import type { AuthResponse, User } from "@/lib/api/types";
import { cn, initials } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Dashboard", Icon: IconDashboard },
  { href: "/clients", label: "Clients", Icon: IconClients },
  { href: "/requests", label: "Requests", Icon: IconRequests },
  { href: "/templates", label: "Templates", Icon: IconTemplates },
  { href: "/audit", label: "Audit", Icon: IconAudit },
] as const;

type SessionState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; auth: AuthResponse };

type LoadResult =
  | { kind: "ready"; auth: AuthResponse }
  | { kind: "unauthorized" }
  | { kind: "error"; message: string };

async function loadAuth(): Promise<LoadResult> {
  try {
    return { kind: "ready", auth: await getMe() };
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      return { kind: "unauthorized" };
    }
    return { kind: "error", message: errorMessage(err) };
  }
}

function isActivePath(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function BrandBlock({
  firmName,
  onNavigate,
}: {
  firmName: string;
  onNavigate?: () => void;
}) {
  return (
    <div className="min-w-0">
      <Link
        href="/dashboard"
        onClick={onNavigate}
        className="flex min-w-0 items-center gap-2.5 rounded-md text-ink-950"
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-600 text-white">
          <LogoMark className="h-[18px] w-[18px]" />
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold tracking-tight">
            CloseRoom
          </span>
          <span
            className="block truncate text-xs text-ink-500"
            title={firmName}
          >
            {firmName}
          </span>
        </span>
      </Link>
    </div>
  );
}

function Navigation({
  pathname,
  onNavigate,
}: {
  pathname: string | null;
  onNavigate?: () => void;
}) {
  return (
    <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-4">
      <p className="px-3 pb-2 font-mono text-[11px] tracking-wide text-ink-500 uppercase">
        Workspace
      </p>
      <ul className="space-y-1">
        {NAV_ITEMS.map(({ href, label, Icon }) => {
          const active = isActivePath(pathname, href);
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors",
                  active
                    ? "bg-brand-50 font-medium text-brand-800"
                    : "text-ink-600 hover:bg-ink-50 hover:text-ink-950",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active
                      ? "text-brand-700"
                      : "text-ink-400 group-hover:text-ink-600",
                  )}
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <div className="mt-6">
        <Link
          href="/requests/new"
          onClick={onNavigate}
          className={buttonStyles({
            variant: "primary",
            size: "md",
            fullWidth: true,
          })}
        >
          <IconPlus className="h-4 w-4" />
          New request
        </Link>
      </div>
    </nav>
  );
}

function AccountBlock({
  user,
  loggingOut,
  logoutError,
  onLogout,
}: {
  user: User;
  loggingOut: boolean;
  logoutError: string | null;
  onLogout: () => void;
}) {
  const avatarText = initials(user.full_name) || initials(user.email) || "?";
  return (
    <div className="space-y-3 border-t border-ink-200 p-4">
      {logoutError ? <Alert tone="danger">{logoutError}</Alert> : null}
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-brand-50 text-xs font-semibold text-brand-800"
        >
          {avatarText}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-ink-900">
            {user.full_name}
          </p>
          <p className="truncate text-xs text-ink-500" title={user.email}>
            {user.email}
          </p>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        fullWidth
        loading={loggingOut}
        onClick={onLogout}
      >
        {loggingOut ? null : <IconLogout className="h-4 w-4" />}
        Log out
      </Button>
    </div>
  );
}

export interface AppShellProps {
  children: ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<SessionState>({ status: "loading" });
  const [mobileOpenOnPath, setMobileOpenOnPath] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // The drawer is tied to the path it was opened on, so navigating closes it
  // without needing to sync state from pathname in an effect.
  const mobileOpen = mobileOpenOnPath !== null && mobileOpenOnPath === pathname;

  useEffect(() => {
    let cancelled = false;
    void loadAuth().then((result) => {
      if (cancelled) return;
      if (result.kind === "unauthorized") {
        router.replace("/login");
      } else if (result.kind === "ready") {
        setSession({ status: "ready", auth: result.auth });
      } else {
        setSession({ status: "error", message: result.message });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [router]);

  const closeMobile = useCallback(() => {
    setMobileOpenOnPath(null);
    menuButtonRef.current?.focus();
  }, []);

  function handleRetry() {
    setSession({ status: "loading" });
    void loadAuth().then((result) => {
      if (result.kind === "unauthorized") {
        router.replace("/login");
      } else if (result.kind === "ready") {
        setSession({ status: "ready", auth: result.auth });
      } else {
        setSession({ status: "error", message: result.message });
      }
    });
  }

  useEffect(() => {
    if (!mobileOpen) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        closeMobile();
      }
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    closeButtonRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [mobileOpen, closeMobile]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    setLogoutError(null);
    try {
      await logout();
      setMobileOpenOnPath(null);
      router.replace("/login");
    } catch (err) {
      setLogoutError(errorMessage(err));
      setLoggingOut(false);
    }
  }

  if (session.status === "loading") {
    return (
      <main
        id="main-content"
        className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-600 text-white">
          <LogoMark className="h-5 w-5" />
        </span>
        <Spinner
          size="md"
          label="Loading your workspace"
          className="text-brand-600"
        />
      </main>
    );
  }

  if (session.status === "error") {
    return (
      <main
        id="main-content"
        className="flex flex-1 flex-col items-center justify-center gap-4 px-4 py-24"
      >
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-600 text-white">
          <LogoMark className="h-5 w-5" />
        </span>
        <Alert
          tone="danger"
          title="We could not load your workspace"
          className="w-full max-w-md"
        >
          {session.message}
        </Alert>
        <Button onClick={handleRetry}>Retry</Button>
      </main>
    );
  }

  const { user, firm } = session.auth;

  return (
    <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-ink-200 bg-surface lg:flex">
        <div className="border-b border-ink-200 px-4 py-4">
          <BrandBlock firmName={firm.name} />
        </div>
        <Navigation pathname={pathname} />
        <AccountBlock
          user={user}
          loggingOut={loggingOut}
          logoutError={logoutError}
          onLogout={() => void handleLogout()}
        />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-ink-200 bg-paper px-4 lg:hidden">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2.5 rounded-md text-ink-950"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-white">
              <LogoMark className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">
              CloseRoom
            </span>
          </Link>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMobileOpenOnPath(pathname)}
            aria-label="Open navigation menu"
            aria-expanded={mobileOpen}
            aria-controls="app-mobile-nav"
            className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ink-200 bg-surface text-ink-700 transition-colors hover:bg-ink-50 hover:text-ink-950 active:bg-ink-100"
          >
            <IconMenu className="h-5 w-5" />
          </button>
        </header>

        {/* Mobile navigation drawer */}
        <div
          id="app-mobile-nav"
          hidden={!mobileOpen}
          className={mobileOpen ? "fixed inset-0 z-40 lg:hidden" : "hidden"}
        >
          {mobileOpen ? (
            <>
              <div
                aria-hidden="true"
                onClick={closeMobile}
                className="absolute inset-0 bg-ink-950/40"
              />
              <div
                role="dialog"
                aria-modal="true"
                aria-label="Navigation menu"
                className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col border-r border-ink-200 bg-surface"
              >
                <div className="flex items-start justify-between gap-3 border-b border-ink-200 px-4 py-4 pr-3">
                  <BrandBlock firmName={firm.name} onNavigate={closeMobile} />
                  <button
                    ref={closeButtonRef}
                    type="button"
                    onClick={closeMobile}
                    aria-label="Close navigation menu"
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-600 transition-colors hover:bg-ink-50 hover:text-ink-950 active:bg-ink-100"
                  >
                    <IconClose className="h-5 w-5" />
                  </button>
                </div>
                <Navigation pathname={pathname} onNavigate={closeMobile} />
                <AccountBlock
                  user={user}
                  loggingOut={loggingOut}
                  logoutError={logoutError}
                  onLogout={() => void handleLogout()}
                />
              </div>
            </>
          ) : null}
        </div>

        <main
          id="main-content"
          className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
