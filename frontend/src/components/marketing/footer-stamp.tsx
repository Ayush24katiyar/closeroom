import { cn } from "@/lib/utils";

/**
 * Decorative "BOOKS CLOSED" rubber stamp for the dark footer.
 *
 * Rendered as HTML so the lettering stays crisp in IBM Plex Sans/Mono, with an
 * ink-coloured speckle layer above the ochre lettering to mimic uneven
 * rubber-stamp coverage. Static and deterministic; purely ornamental.
 */
export function FooterStamp({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn("pointer-events-none select-none", className)}
    >
      <div className="relative inline-block -rotate-[6deg]">
        <div className="flex flex-col items-center rounded-[10px] border-[3px] border-accent-300 px-[5px] py-[5px] text-accent-300 opacity-90">
          <div className="flex w-full flex-col items-center rounded-[6px] border-[1.5px] border-accent-300 px-4 pt-2.5 pb-2.5 sm:px-5">
            <p className="flex w-full items-center justify-center gap-1.5 font-mono text-[7px] leading-none font-medium tracking-[0.12em] uppercase sm:text-[7.5px]">
              <span>✦</span>
              <span className="whitespace-nowrap">
                CloseRoom · Client Documents
              </span>
              <span>✦</span>
            </p>
            <p className="mt-2 font-sans text-[20px] leading-[1.05] font-semibold tracking-[0.05em] whitespace-nowrap uppercase sm:text-[22px]">
              Books Closed
            </p>
            <div className="mt-2.5 flex w-full items-center gap-2.5">
              <span className="h-[1.5px] flex-1 bg-accent-300" />
              <span className="font-mono text-[8px] leading-none font-medium tracking-[0.18em] whitespace-nowrap uppercase sm:text-[8.5px]">
                Received &amp; Filed
              </span>
              <span className="h-[1.5px] flex-1 bg-accent-300" />
            </div>
            <p className="mt-2 font-mono text-[7px] leading-none tracking-[0.2em] whitespace-nowrap uppercase sm:text-[7.5px]">
              Ledger Balanced · On File
            </p>
          </div>
        </div>

        {/* Paper-coloured wear marks above the ink: where the rubber didn't take. */}
        <svg
          viewBox="0 0 230 112"
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full text-ink-950"
          fill="none"
        >
          <g fill="currentColor">
            <circle cx="14" cy="22" r="1.6" />
            <circle cx="28" cy="9" r="1" />
            <circle cx="47" cy="16" r="0.8" />
            <circle cx="63" cy="6" r="1.4" />
            <circle cx="92" cy="13" r="0.7" />
            <circle cx="121" cy="8" r="1.2" />
            <circle cx="148" cy="18" r="0.9" />
            <circle cx="176" cy="7" r="1.5" />
            <circle cx="201" cy="15" r="0.8" />
            <circle cx="219" cy="29" r="1.3" />
            <circle cx="9" cy="54" r="1" />
            <circle cx="22" cy="73" r="1.8" />
            <circle cx="38" cy="92" r="0.9" />
            <circle cx="59" cy="101" r="1.5" />
            <circle cx="83" cy="96" r="0.7" />
            <circle cx="101" cy="104" r="1.1" />
            <circle cx="127" cy="98" r="0.8" />
            <circle cx="152" cy="105" r="1.6" />
            <circle cx="171" cy="94" r="0.9" />
            <circle cx="193" cy="102" r="1.2" />
            <circle cx="212" cy="88" r="1.7" />
            <circle cx="223" cy="66" r="0.9" />
            <circle cx="68" cy="52" r="1.1" />
            <circle cx="112" cy="34" r="0.8" />
            <circle cx="134" cy="61" r="1" />
            <circle cx="167" cy="45" r="0.7" />
            <circle cx="186" cy="70" r="1.3" />
            <circle cx="44" cy="63" r="0.8" />
          </g>
          <g
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinecap="round"
          >
            <path d="M30 38l10-5" />
            <path d="M203 49l8 4" />
            <path d="M74 87l9 2" />
            <path d="M143 27l8-3" />
          </g>
        </svg>
      </div>
    </div>
  );
}
