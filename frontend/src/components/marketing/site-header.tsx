"use client";

import { useEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { buttonStyles } from "@/components/ui/button";
import { IconClose, IconMenu, LogoMark } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/features", label: "Features", index: "01" },
  { href: "/pricing", label: "Pricing", index: "02" },
  { href: "/alternatives", label: "Alternatives", index: "03" },
  { href: "/blog", label: "Blog", index: "04" },
] as const;

// Keep in sync with the scroll-padding-top in globals.css.
const SHOW_AT_TOP_PX = 72;
const HIDE_PAST_PX = 90;
const SCROLL_THRESHOLD_PX = 6;

const SUPPRESS_MS = 4000;
const SUPPRESS_CAP_MS = 6000;

function armSuppression(
  untilRef: { current: number },
  capRef: { current: number },
  ms: number,
) {
  const now = performance.now();
  if (capRef.current <= now) {
    capRef.current = now + Math.max(ms, SUPPRESS_CAP_MS);
  }
  untilRef.current = Math.min(Math.max(untilRef.current, now + ms), capRef.current);
}

export function SiteHeader() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const focusWithinRef = useRef(false);
  // Anchor/navigation jumps (including smooth-scrolled hash landings) must not
  // be mistaken for a user scrolling down and hiding the bar.
  const suppressHideUntilRef = useRef(0);
  const suppressCapRef = useRef(0);

  // Close the sheet and re-show the bar whenever the route changes.
  const [renderedPathname, setRenderedPathname] = useState(pathname);
  if (renderedPathname !== pathname) {
    setRenderedPathname(pathname);
    setOpen(false);
    setHidden(false);
  }

  // Render-phase logic above already re-shows the bar on route change; this
  // only arms the suppression window (refs are not written during render).
  useEffect(() => {
    armSuppression(suppressHideUntilRef, suppressCapRef, SUPPRESS_MS);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    // The sheet is committed by now; move focus into it once on open.
    const sheetOnOpen = document.getElementById("mobile-menu");
    const firstLink = sheetOnOpen?.querySelector<HTMLElement>("a[href]");
    if (firstLink) {
      firstLink.focus();
    } else {
      sheetOnOpen?.focus();
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
        menuButtonRef.current?.focus();
        return;
      }

      if (event.key !== "Tab") return;

      const sheet = document.getElementById("mobile-menu");
      const sheetFocusables = sheet
        ? Array.from(
            sheet.querySelectorAll<HTMLElement>(
              "a[href], button:not([disabled])",
            ),
          )
        : [];
      const menuButton = menuButtonRef.current;
      const focusable = menuButton
        ? [menuButton, ...sheetFocusables]
        : sheetFocusables;

      if (focusable.length === 0) return;

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      const active = document.activeElement as HTMLElement | null;

      if (!active || !focusable.includes(active)) {
        event.preventDefault();
        first.focus();
        return;
      }

      if (event.shiftKey) {
        if (active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    }

    const desktopQuery = window.matchMedia("(min-width: 768px)");
    function handleDesktop(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }

    document.addEventListener("keydown", handleKeyDown);
    desktopQuery.addEventListener("change", handleDesktop);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      desktopQuery.removeEventListener("change", handleDesktop);
    };
  }, [open]);

  // Lock page scroll while the full-height mobile sheet is open.
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  // Hide the bar while scrolling down; reveal it on scroll up or near the top.
  useEffect(() => {
    if (open) return;

    let lastY = Math.max(0, window.scrollY);
    let ticking = false;
    let rafId = 0;
    let showRafId = 0;

    if (window.location.hash) {
      armSuppression(suppressHideUntilRef, suppressCapRef, 1500);
      showRafId = window.requestAnimationFrame(() => setHidden(false));
    }

    function update() {
      ticking = false;
      const y = Math.max(0, window.scrollY);
      const now = performance.now();

      if (now < suppressHideUntilRef.current) {
        lastY = y;
        setHidden(false);
        const id = (() => {
          try {
            return decodeURIComponent(window.location.hash.slice(1));
          } catch {
            return "";
          }
        })();
        const target = id ? document.getElementById(id) : null;
        if (!target) {
          suppressHideUntilRef.current = 0;
          suppressCapRef.current = 0;
          return;
        }
        const top = target.getBoundingClientRect().top;
        if (Math.abs(top - 96) <= 4) {
          // Landed on the hash target (scroll-padding-top: 6rem = 96px):
          // hand control back to normal hide/show for the next scroll.
          suppressHideUntilRef.current = 0;
          suppressCapRef.current = 0;
        } else if (
          top > 96 &&
          y + window.innerHeight >= document.documentElement.scrollHeight - 2
        ) {
          // Target can't reach the 96px line: bottom of page reached.
          suppressHideUntilRef.current = 0;
          suppressCapRef.current = 0;
        } else {
          // Still travelling to the target: keep the bar revealed even if the
          // smooth scroll stalls for a moment, up to the hard cap.
          suppressHideUntilRef.current = Math.min(
            Math.max(suppressHideUntilRef.current, now + 2200),
            suppressCapRef.current,
          );
        }
        return;
      }

      if (Math.abs(y - lastY) > 350) {
        lastY = y;
        setHidden(false);
        return;
      }

      if (focusWithinRef.current || y < SHOW_AT_TOP_PX) {
        setHidden(false);
        lastY = y;
        return;
      }

      const delta = y - lastY;
      if (delta > SCROLL_THRESHOLD_PX && y > HIDE_PAST_PX) {
        setHidden(true);
        lastY = y;
      } else if (delta < -SCROLL_THRESHOLD_PX) {
        setHidden(false);
        lastY = y;
      }
    }

    function handleScroll() {
      if (ticking) return;
      ticking = true;
      rafId = window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.cancelAnimationFrame(rafId);
      window.cancelAnimationFrame(showRafId);
    };
  }, [open]);

  useEffect(() => {
    function handleHashChange() {
      armSuppression(suppressHideUntilRef, suppressCapRef, SUPPRESS_MS);
      setHidden(false);
    }

    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  // Arm suppression as soon as a hash link is clicked so late smooth-scroll
  // events after the navigation are not mistaken for a user scrolling down.
  useEffect(() => {
    function handleClick(event: MouseEvent) {
      if (
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        event.defaultPrevented
      ) {
        return;
      }
      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest<HTMLAnchorElement>("a[href]");
      if (!anchor) return;
      if (anchor.hasAttribute("download")) return;
      const targetAttr = anchor.getAttribute("target");
      if (targetAttr && targetAttr !== "_self") return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin || !url.hash) return;
      armSuppression(suppressHideUntilRef, suppressCapRef, SUPPRESS_MS);
    }

    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  const closeMenu = () => setOpen(false);
  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  function handleFocusCapture() {
    focusWithinRef.current = true;
    setHidden(false);
  }

  function handleBlurCapture(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      focusWithinRef.current = false;
    }
  }

  return (
    <>
      <header
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        className={cn(
          "sticky top-0 z-40 bg-paper transition-transform duration-200 ease-out motion-reduce:transition-none",
          hidden ? "-translate-y-full" : "translate-y-0",
        )}
      >
        <div className="h-8 bg-ink-950">
          <div className="mx-auto flex h-8 w-full max-w-6xl items-center justify-center gap-6 px-6 sm:justify-between">
            <p className="hidden font-mono text-[11px] tracking-wide text-ink-300 sm:block">
              Client document portal for bookkeeping firms
            </p>
            <Link
              href="/pricing"
              className="group relative flex h-8 shrink-0 items-center gap-2.5 bg-accent-100 pr-3 pl-4 text-ink-950 transition-colors duration-150 hover:bg-accent-200 focus-visible:outline-accent-300"
              aria-label="Flat per-firm pricing from $29/mo — see pricing"
            >
              <span
                aria-hidden="true"
                className="absolute top-1/2 -left-[5px] h-2.5 w-2.5 -translate-y-1/2 rounded-full bg-ink-950"
              />
              <span className="font-mono text-[10px] font-medium tracking-[0.16em] whitespace-nowrap text-ink-600 uppercase">
                Flat per firm
              </span>
              <span
                aria-hidden="true"
                className="h-3.5 w-px border-l border-dashed border-ink-400"
              />
              <span className="flex items-baseline whitespace-nowrap font-mono text-[11px] text-ink-600">
                from
                <span className="mx-0.5 text-[12px] font-semibold text-ink-950">
                  $29
                </span>
                /mo
              </span>
              <span
                aria-hidden="true"
                className="text-[12px] transition-transform duration-150 group-hover:translate-x-0.5"
              >
                →
              </span>
            </Link>
          </div>
        </div>

        <div className="border-b border-ink-200 bg-paper">
          <div className="mx-auto flex h-[60px] w-full max-w-6xl items-center justify-between gap-4 px-6">
            <Link
              href="/"
              aria-label="CloseRoom home"
              onClick={closeMenu}
              className="flex shrink-0 items-center gap-2.5"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-brand-600 text-paper">
                <LogoMark className="h-[18px] w-[18px]" />
              </span>
              <span className="text-[1.05rem] font-semibold tracking-tight text-ink-950">
                CloseRoom
              </span>
            </Link>

            <nav aria-label="Primary" className="hidden md:block">
              <ul className="flex items-center gap-5 lg:gap-7">
                {navItems.map((item) => {
                  const active = isActive(item.href);
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "relative inline-flex items-baseline gap-1.5 py-2 text-sm transition-colors duration-150",
                          active
                            ? "font-medium text-ink-950 after:absolute after:inset-x-0 after:-bottom-0.5 after:h-0.5 after:bg-brand-600"
                            : "text-ink-600 hover:text-ink-950 hover:underline hover:decoration-dotted hover:decoration-ink-400 hover:underline-offset-[6px]",
                        )}
                      >
                        <span
                          aria-hidden="true"
                          className="font-mono text-[10px] tracking-wide text-ink-400"
                        >
                          {item.index}
                        </span>
                        <span>{item.label}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/login"
                className={buttonStyles({ variant: "ghost", size: "sm" })}
              >
                Log in
              </Link>
              <Link
                href="/register"
                className={buttonStyles({ variant: "primary", size: "sm" })}
              >
                Get started
              </Link>
            </div>

            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => {
                setOpen((value) => !value);
                setHidden(false);
              }}
              aria-expanded={open}
              aria-controls="mobile-menu"
              aria-label={open ? "Close navigation menu" : "Open navigation menu"}
              className="-mr-2 inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 font-mono text-[11px] tracking-wide text-ink-700 uppercase transition-colors duration-150 hover:bg-ink-50 hover:text-ink-950 md:hidden"
            >
              <span aria-hidden="true">{open ? "Close" : "Menu"}</span>
              {open ? (
                <IconClose className="h-4 w-4" />
              ) : (
                <IconMenu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Sheet starts below the header at every width: 32px rail + 60px bar. */}
      {open ? (
        <div
          id="mobile-menu"
          tabIndex={-1}
          className="fixed inset-x-0 top-[92px] bottom-0 z-50 overflow-y-auto overscroll-contain border-t border-ink-200 bg-paper md:hidden"
        >
          <nav
            aria-label="Mobile"
            className="mx-auto flex min-h-full w-full max-w-6xl flex-col px-6 pt-2 pb-8"
          >
            <ul className="divide-y divide-ink-200 border-b border-ink-200">
              {navItems.map((item) => {
                const active = isActive(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      onClick={closeMenu}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center gap-4 py-4 transition-colors duration-150",
                        active
                          ? "text-ink-950"
                          : "text-ink-700 hover:text-ink-950",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className={cn(
                          "w-5 shrink-0 font-mono text-[11px] tracking-wide",
                          active ? "text-brand-600" : "text-ink-400",
                        )}
                      >
                        {item.index}
                      </span>
                      <span className="text-2xl font-medium tracking-tight">
                        {item.label}
                      </span>
                      {active ? (
                        <span
                          aria-hidden="true"
                          className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="mt-auto pt-10">
              <p className="font-mono text-[11px] tracking-wide text-ink-500">
                Client document portal for bookkeeping firms
              </p>
              <div className="mt-4 flex flex-col gap-2">
                <Link
                  href="/login"
                  onClick={closeMenu}
                  className={buttonStyles({
                    variant: "outline",
                    size: "md",
                    fullWidth: true,
                  })}
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  onClick={closeMenu}
                  className={buttonStyles({
                    variant: "primary",
                    size: "md",
                    fullWidth: true,
                  })}
                >
                  Get started
                </Link>
              </div>
            </div>
          </nav>
        </div>
      ) : null}
    </>
  );
}
