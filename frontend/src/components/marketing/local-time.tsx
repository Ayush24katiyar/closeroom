"use client";

import { useEffect, useRef } from "react";

/** Local 24-hour clock as HH:MM, formatted without locale quirks. */
function formatLocalTime(date: Date): string {
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${hours}:${minutes}`;
}

/**
 * Visitor's local time, used as a small living detail in the footer colophon.
 * The server renders a stable placeholder and the ref is updated after mount,
 * then once a minute, so there is no hydration mismatch or state churn.
 */
export function LocalTime() {
  const timeRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const node = timeRef.current;
    if (!node) return;

    const update = () => {
      node.textContent = formatLocalTime(new Date());
    };
    update();
    const timer = window.setInterval(update, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <span ref={timeRef} className="tabular-nums">
      --:--
    </span>
  );
}
