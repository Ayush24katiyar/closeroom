import type { InputHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

const authInputStyles =
  "h-11 w-full rounded-xl border border-ink-300/90 bg-surface px-4 text-[15px] text-ink-900 shadow-[0_1px_2px_rgba(28,26,22,0.04)] transition-colors duration-150 placeholder:text-ink-400 hover:border-ink-400 focus:border-accent-500 disabled:cursor-not-allowed disabled:bg-ink-50 disabled:text-ink-500 disabled:opacity-80 aria-[invalid=true]:border-danger aria-[invalid=true]:hover:border-danger aria-[invalid=true]:focus:border-danger";

export function AuthInput({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={cn(authInputStyles, className)} />;
}
