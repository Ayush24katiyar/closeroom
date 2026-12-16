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
 * use `buttonStyles` directly. `inverse` / `inverseOutline` are marketing-only
 * variants for CTAs sitting on the dark band.
 */
export type CtaVariant =
  | "primary"
  | "secondary"
  | "outline"
  | "ghost"
  | "inverse"
  | "inverseOutline";
export type CtaSize = "sm" | "md" | "lg";

export interface ButtonLinkStyleOptions {
  variant?: CtaVariant;
  size?: CtaSize;
  fullWidth?: boolean;
  className?: string;
}

// `baseStyles` + `focusRing.default` are the exact class list of `baseStyles`
// in button.tsx; the focus colour is split out so inverse variants can swap
// to a light ring on the dark band without conflicting outline utilities.
const baseStyles =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-55 aria-busy:cursor-wait";

const focusRing: Record<"default" | "inverse", string> = {
  default: "focus-visible:outline-brand-600",
  inverse: "focus-visible:outline-paper",
};

const variantStyles: Record<CtaVariant, string> = {
  primary:
    "border border-ink-950 bg-ink-950 text-paper hover:border-ink-800 hover:bg-ink-800 active:border-ink-900 active:bg-ink-900",
  secondary:
    "border border-brand-200 bg-brand-50 text-brand-800 hover:bg-brand-100 active:bg-brand-200",
  outline:
    "border border-ink-300 bg-surface text-ink-900 hover:bg-ink-50 active:bg-ink-100",
  ghost: "text-ink-700 hover:bg-ink-100 hover:text-ink-950 active:bg-ink-200",
  inverse:
    "border border-paper bg-paper text-ink-950 hover:bg-ink-100 active:bg-ink-200",
  inverseOutline:
    "border border-ink-600 bg-transparent text-paper hover:border-ink-500 hover:bg-ink-900 active:bg-ink-800",
};

const sizeStyles: Record<CtaSize, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-3.5 text-sm",
  lg: "h-10 px-4 text-sm",
};

export function buttonLinkStyles({
  variant = "primary",
  size = "md",
  fullWidth = false,
  className,
}: ButtonLinkStyleOptions = {}): string {
  const isInverse = variant === "inverse" || variant === "inverseOutline";
  return cn(
    baseStyles,
    isInverse ? focusRing.inverse : focusRing.default,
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
