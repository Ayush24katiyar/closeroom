import Link from "next/link";
import type { ReactNode } from "react";
import { IconArrowLeft } from "@/components/ui/icons";
import { cn } from "@/lib/utils";

export interface BackLinkProps {
  href: string;
  children: ReactNode;
  className?: string;
}

export function BackLink({ href, children, className }: BackLinkProps) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-600 transition-colors duration-150 hover:text-ink-950",
        className,
      )}
    >
      <IconArrowLeft className="h-3.5 w-3.5" />
      {children}
    </Link>
  );
}
