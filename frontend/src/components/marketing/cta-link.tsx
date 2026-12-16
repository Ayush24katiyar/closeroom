import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Server-safe twin of `buttonStyles` from `@/components/ui/button`.
 *
 * `button.tsx` is a Client Component module, and Next.js does not allow a
 * Server Component to invoke functions exported from it ("Attempted to call
 * buttonStyles() from the server…"). The marketing pages are Server Components,
 * so the same class map lives here (keep in sync with button.tsx) and is only
 * used for link-styled CTAs. Client Components such as the header continue to
 * use `buttonStyles` directly.
 */
export type CtaVariant = "primary" | "secondary" | "outline" | "ghost";
export type CtaSize = "sm" | "md" | "lg";

export interface ButtonLinkStyleOptions {
  variant?: CtaVariant;
  size?: CtaSize;
  fullWidth?: boolean;
  className?: string;
}

const baseStyles =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600";

const variantStyles: Record<CtaVariant, string> = {
  primary:
    "bg-brand-600 text-white shadow-sm hover:bg-brand-700 active:bg-brand-800",
  secondary:
    "bg-brand-50 text-brand-800 hover:bg-brand-100 active:bg-brand-200",
  outline:
    "border border-ink-200 bg-surface text-ink-800 shadow-xs hover:border-ink-300 hover:bg-ink-50 active:bg-ink-100",
  ghost: "text-ink-700 hover:bg-ink-100 hover:text-ink-950 active:bg-ink-200",
};

const sizeStyles: Record<CtaSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-5 text-base",
};

export function buttonLinkStyles({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: ButtonLinkStyleOptions = {}): string {
  return cn(
    baseStyles,
    variantStyles[variant],
    sizeStyles[size],
    fullWidth && "w-full",
    className,
  );
}

export interface CtaLinkProps
  extends Omit<ComponentProps<typeof Link>, "className"> {
  variant?: CtaVariant;
  size?: CtaSize;
  fullWidth?: boolean;
  className?: string;
  children: ReactNode;
}

export function CtaLink({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
  children,
  ...props
}: CtaLinkProps) {
  return (
    <Link
      className={buttonLinkStyles({ variant, size, fullWidth, className })}
      {...props}
    >
      {children}
    </Link>
  );
}
