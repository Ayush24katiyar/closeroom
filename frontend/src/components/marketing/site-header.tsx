"use client";

import { useEffect, useRef, useState } from "react";
import type { FocusEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IconArrowRight, IconClose, IconMenu, LogoMark } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

const navItems = [
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/alternatives", label: "Alternatives" },
  { href: "/blog", label: "Blog" },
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
  const [navHighlight, setNavHighlight] = useState({ left: 0, width: 0, visible: false });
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

  function moveNavHighlight(element: HTMLElement) {
    setNavHighlight({ left: element.offsetLeft, width: element.offsetWidth, visible: true });
  }
  function hideNavHighlight() {
    setNavHighlight((value) => ({ ...value, visible: false }));
  }
  function handleNavBlur(event: FocusEvent<HTMLElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      hideNavHighlight();
    }
  }

  return (
    <>
      <header
        onFocusCapture={handleFocusCapture}
        onBlurCapture={handleBlurCapture}
        className={cn(
          "sticky top-0 z-40 px-2 pt-2 transition-transform duration-200 ease-out motion-reduce:transition-none sm:px-4 sm:pt-3",
          hidden ? "-translate-y-full" : "translate-y-0",
        )}
      >
        <div className="mx-auto w-full max-w-7xl rounded-xl border border-ink-900/10 bg-paper/90 shadow-[0_1px_0_0_rgba(255,255,255,0.65)_inset,0_14px_34px_-18px_rgba(28,26,22,0.35)] backdrop-blur-xl">
          <div className="relative flex h-14 items-center justify-between gap-4 px-3 sm:px-4">
            <Link href="/" aria-label="CloseRoom home" onClick={closeMenu} className="flex shrink-0 items-center gap-2 rounded-full py-1.5 pr-2 pl-1 text-ink-950">
              <LogoMark className="h-[22px] w-[22px] text-ink-950" />
              <span className="text-[1.0625rem] font-semibold tracking-[-0.02em]">CloseRoom</span>
            </Link>

            <nav aria-label="Primary" className="absolute top-1/2 left-1/2 hidden -translate-x-1/2 -translate-y-1/2 md:block">
              <div
                className="relative"
                onMouseLeave={(event) => {
                  if (!event.currentTarget.contains(document.activeElement)) hideNavHighlight();
                }}
                onBlur={handleNavBlur}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-0 -mt-[18px] h-9 rounded-full bg-ink-950/[0.055] transition-[transform,width,opacity] duration-200 ease-out motion-reduce:transition-none"
                  style={{
                    width: navHighlight.width,
                    transform: `translateX(${navHighlight.left}px)`,
                    opacity: navHighlight.visible ? 1 : 0,
                  }}
                />
                <ul className="relative flex items-center gap-1">
                  {navItems.map((item) => {
                    const active = isActive(item.href);
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          aria-current={active ? "page" : undefined}
                          onMouseEnter={(event) => moveNavHighlight(event.currentTarget)}
                          onFocus={(event) => moveNavHighlight(event.currentTarget)}
                          className={cn(
                            "relative inline-flex h-9 items-center rounded-full px-3.5 text-sm leading-none font-medium transition-colors duration-150",
                            active
                              ? "text-ink-950 after:absolute after:inset-x-3.5 after:bottom-1 after:h-[2px] after:rounded-full after:bg-accent-500"
                              : "text-ink-600 hover:text-ink-950",
                          )}
                        >
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            </nav>

            <div className="hidden items-center gap-2 md:flex">
              <Link
                href="/login"
                className="hidden h-9 items-center rounded-full border border-ink-300/80 px-4 text-[13px] font-medium text-ink-700 transition-colors duration-150 hover:border-ink-400 hover:bg-ink-50 hover:text-ink-950 lg:inline-flex"
              >
                Log in
              </Link>
              <Link
                href="/register"
                className="group inline-flex h-9 items-center gap-2 rounded-full bg-ink-950 pr-1 pl-4 text-[13px] font-medium text-paper transition-colors duration-150 hover:bg-ink-900"
              >
                <span>Get started</span>
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 items-center justify-center rounded-full bg-accent-300 text-ink-950 transition-transform duration-200 ease-out group-hover:translate-x-0.5 motion-reduce:transition-none"
                >
                  <IconArrowRight className="h-3.5 w-3.5" />
                </span>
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
              className="-mr-1 inline-flex h-9 items-center gap-1.5 rounded-full border border-ink-300/80 px-3.5 text-[13px] font-medium text-ink-800 transition-colors duration-150 hover:border-ink-400 hover:bg-ink-50 hover:text-ink-950 md:hidden"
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

      {/* Sheet starts below the floating header bar. */}
      {open ? (
        <div
          id="mobile-menu"
          tabIndex={-1}
          className="fixed inset-x-0 top-[66px] bottom-0 z-50 overflow-y-auto overscroll-contain border-t border-ink-200 bg-paper sm:top-[70px] md:hidden"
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
                        "flex items-center justify-between gap-4 py-3.5 text-[1.375rem] leading-tight font-medium tracking-[-0.01em] transition-colors duration-150",
                        active ? "text-ink-950" : "text-ink-700 hover:text-ink-950",
                      )}
                    >
                      <span>{item.label}</span>
                      {active ? (
                        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent-500" />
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
                  className="inline-flex h-11 items-center justify-center rounded-full border border-ink-300 text-sm font-medium text-ink-900 transition-colors duration-150 hover:bg-ink-50"
                >
                  Log in
                </Link>
                <Link
                  href="/register"
                  onClick={closeMenu}
                  className="group inline-flex h-11 items-center justify-between rounded-full bg-ink-950 pr-1.5 pl-5 text-sm font-medium text-paper transition-colors duration-150 hover:bg-ink-900"
                >
                  <span>Get started</span>
                  <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-300 text-ink-950">
                    <IconArrowRight className="h-4 w-4" />
                  </span>
                </Link>
              </div>
            </div>
          </nav>
        </div>
      ) : null}
    </>
  );
}
