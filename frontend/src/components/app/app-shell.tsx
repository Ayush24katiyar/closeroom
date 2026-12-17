"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  AppSessionProvider,
  AppSessionUpdaterProvider,
} from "@/components/app/app-session";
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
  IconSettings,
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
  { href: "/settings", label: "Settings", Icon: IconSettings },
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

function LedgerBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0px,transparent_31px,var(--ledger-rule)_31px,var(--ledger-rule)_32px)]" />
    </div>
  );
}

function BrandBlock({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <Link
      href="/dashboard"
      onClick={onNavigate}
      className="inline-flex items-center gap-2.5 rounded-md"
    >
      <LogoMark className="h-5 w-5 shrink-0 text-ink-950" />
      <span className="text-[15px] font-semibold tracking-tight text-ink-950">
        CloseRoom
      </span>
    </Link>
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
    <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 py-3">
      <p className="px-3 pb-2 font-mono text-[10px] tracking-[0.16em] uppercase text-ink-500">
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
                  "group relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-[13.5px] transition-colors duration-150",
                  active
                    ? "bg-ink-950 font-medium text-paper"
                    : "text-ink-700 hover:bg-ink-100 hover:text-ink-950",
                )}
              >
                <Icon
                  className={cn(
                    "h-4 w-4 shrink-0",
                    active
                      ? "text-accent-300"
                      : "text-ink-400 group-hover:text-ink-600",
                  )}
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/requests/new"
        onClick={onNavigate}
        className="mt-5 inline-flex h-9 w-full items-center justify-center gap-2 rounded-lg bg-ink-950 px-3.5 text-[13px] font-medium text-paper transition-colors duration-150 hover:bg-ink-800 active:bg-ink-900"
      >
        <IconPlus className="h-4 w-4" />
        New request
      </Link>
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
    <div className="mt-auto border-t border-ink-200 p-3">
      {logoutError ? (
        <div className="mb-3">
          <Alert tone="danger">{logoutError}</Alert>
        </div>
      ) : null}
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-ink-200 bg-surface text-[11px] font-semibold text-ink-600"
        >
          {avatarText}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium text-ink-950">
            {user.full_name}
          </p>
          <p
            className="truncate font-mono text-[11px] text-ink-500"
            title={user.email}
          >
            {user.email}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onLogout}
        disabled={loggingOut}
        aria-busy={loggingOut || undefined}
        className="mt-3 inline-flex h-8 w-full items-center justify-center gap-2 rounded-md border border-ink-300 bg-surface text-[12px] font-medium text-ink-800 transition-colors duration-150 hover:bg-ink-100 hover:text-ink-950 active:bg-ink-200 disabled:opacity-55"
      >
        {loggingOut ? (
          <Spinner size="xs" />
        ) : (
          <IconLogout className="h-3.5 w-3.5" />
        )}
        Log out
      </button>
    </div>
  );
}

function SidebarContent({
  header,
  firmName,
  pathname,
  user,
  loggingOut,
  logoutError,
  onLogout,
  onNavigate,
}: {
  header: ReactNode;
  firmName: string;
  pathname: string | null;
  user: User;
  loggingOut: boolean;
  logoutError: string | null;
  onLogout: () => void;
  onNavigate?: () => void;
}) {
  return (
    <div className="relative z-10 flex min-h-0 flex-1 flex-col">
      {header}
      <div className="mx-3 mt-3 rounded-lg border border-ink-200 bg-surface px-3 py-2.5">
        <p className="font-mono text-[10px] font-medium tracking-[0.16em] uppercase text-ink-500">
          Firm
        </p>
        <p
          className="mt-0.5 truncate text-sm font-medium text-ink-950"
          title={firmName}
        >
          {firmName}
        </p>
      </div>
      <Navigation pathname={pathname} onNavigate={onNavigate} />
      <AccountBlock
        user={user}
        loggingOut={loggingOut}
        logoutError={logoutError}
        onLogout={onLogout}
      />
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

  const updateSession = useCallback((auth: AuthResponse) => {
    setSession({ status: "ready", auth });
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
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-ink-950 text-paper">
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
        <span className="flex h-10 w-10 items-center justify-center rounded-md bg-ink-950 text-paper">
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
  const handleLogoutClick = () => void handleLogout();

  return (
    <AppSessionProvider value={session.auth}>
      <div className="flex min-h-dvh flex-1 flex-col lg:flex-row">
        {/* Desktop sidebar */}
        <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col overflow-hidden border-r border-ink-200 bg-ink-50 text-ink-950 lg:flex">
          <LedgerBackdrop />
          <SidebarContent
            header={
              <div className="flex items-center gap-2.5 px-5 pt-5 pb-4">
                <BrandBlock />
              </div>
            }
            firmName={firm.name}
            pathname={pathname}
            user={user}
            loggingOut={loggingOut}
            logoutError={logoutError}
            onLogout={handleLogoutClick}
          />
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Mobile top bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-ink-200 bg-paper/95 px-4 text-ink-950 backdrop-blur lg:hidden">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2.5 rounded-md"
            >
              <LogoMark className="h-5 w-5 shrink-0 text-ink-950" />
              <span className="text-[15px] font-semibold tracking-tight text-ink-950">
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
              className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-ink-200 bg-surface text-ink-800 transition-colors duration-150 hover:bg-ink-100 hover:text-ink-950 active:bg-ink-200"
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
                  className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-hidden border-r border-ink-200 bg-ink-50 text-ink-950"
                >
                  <LedgerBackdrop />
                  <SidebarContent
                    header={
                      <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
                        <BrandBlock onNavigate={closeMobile} />
                        <button
                          ref={closeButtonRef}
                          type="button"
                          onClick={closeMobile}
                          aria-label="Close navigation menu"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-ink-500 transition-colors duration-150 hover:bg-ink-100 hover:text-ink-950 active:bg-ink-200"
                        >
                          <IconClose className="h-5 w-5" />
                        </button>
                      </div>
                    }
                    firmName={firm.name}
                    pathname={pathname}
                    user={user}
                    loggingOut={loggingOut}
                    logoutError={logoutError}
                    onLogout={handleLogoutClick}
                    onNavigate={closeMobile}
                  />
                </div>
              </>
            ) : null}
          </div>

          <main
            id="main-content"
            className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8"
          >
            {!user.email_verified && pathname !== "/settings" ? (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-accent-200 bg-accent-50 px-4 py-3">
                <div className="min-w-0 text-sm">
                  <p className="font-medium text-ink-950">Verify your email.</p>
                  <p className="break-words text-ink-700">
                    We sent a 6-digit code to {user.email}.
                  </p>
                </div>
                <Link
                  href="/settings#email"
                  className={buttonStyles({ variant: "outline", size: "sm" })}
                >
                  Verify email
                </Link>
              </div>
            ) : null}
            <AppSessionUpdaterProvider value={updateSession}>
              {children}
            </AppSessionUpdaterProvider>
          </main>
        </div>
      </div>
    </AppSessionProvider>
  );
}
