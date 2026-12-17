import { googleStartUrl } from "@/lib/api/auth";

export function GoogleButton() {
  return (
    <a
      href={googleStartUrl()}
      className="inline-flex h-12 w-full items-center justify-center gap-3 rounded-full border border-ink-300 bg-surface px-6 text-sm font-medium text-ink-950 transition-colors duration-150 hover:bg-ink-50 active:bg-ink-100"
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 18 18"
        width="18"
        height="18"
        aria-hidden="true"
        focusable="false"
        className="h-[18px] w-[18px] shrink-0"
      >
        <path
          fill="#4285F4"
          d="M17.64 9.20455c0-.63864-.05727-1.25273-.16364-1.84091H9v3.48182h4.84364c-.20864 1.12499-.84273 2.07818-1.79546 2.71636v2.25818h2.90864c1.70273-1.56682 2.68364-3.87409 2.68364-6.61545z"
        />
        <path
          fill="#34A853"
          d="M9 18c2.43 0 4.46773-.80591 5.95636-2.18182l-2.90864-2.25818c-.80591.54-1.83682.85909-3.04772.85909-2.34409 0-4.32818-1.58318-5.03636-3.71045H.95773v2.33182C2.43818 15.98364 5.48182 18 9 18z"
        />
        <path
          fill="#FBBC05"
          d="M3.96364 10.71c-.18-.54-.28227-1.11682-.28227-1.71s.10227-1.17.28227-1.71V4.96182H.95773C.34773 6.17636 0 7.545 0 9s.34773 2.82364.95773 4.03818l3.00591-2.32818z"
        />
        <path
          fill="#EA4335"
          d="M9 3.57955c1.32136 0 2.50773.45409 3.44182 1.34591l2.58136-2.58136C13.46364.89182 11.42591 0 9 0 5.48182 0 2.43818 2.01636.95773 4.96182L3.96364 7.29C4.67182 5.16273 6.65591 3.57955 9 3.57955z"
        />
      </svg>
      Continue with Google
    </a>
  );
}

export function AuthDivider() {
  return (
    <div className="my-5 flex items-center gap-3">
      <span aria-hidden="true" className="h-px flex-1 bg-ink-200" />
      <span className="font-mono text-[11px] tracking-[0.16em] text-ink-500 uppercase">
        or
      </span>
      <span aria-hidden="true" className="h-px flex-1 bg-ink-200" />
    </div>
  );
}
