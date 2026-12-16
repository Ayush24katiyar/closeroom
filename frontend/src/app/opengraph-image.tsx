import { ImageResponse } from "next/og";

export const alt = "CloseRoom — Stop chasing clients for documents";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const colors = {
  paper: "#F7F4EC",
  surface: "#FFFDF8",
  ink: "#1C1A16",
  muted: "#5B564B",
  pine: "#1F5A43",
  hairline: "#DCD5C6",
  headerFill: "#F2EEE5",
  warning: "#8A5A12",
  danger: "#A33A2B",
};

const sans =
  'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const mono =
  'ui-monospace, SFMono-Regular, Menlo, Consolas, "Liberation Mono", monospace';

// Canvas 1200px wide, 64px side padding → 1072px content width.
// Middle row: 36px gap + 392px panel ⇒ 644px flexible left column (644+36+392=1072).
const PADDING = 64;
const PANEL_WIDTH = 392;
const COLUMN_GAP = 36;
// Inside the ledger panel: 390px inner (1px borders) − 32px side padding = 358px.
// 108 + 72 fixed ⇒ 178px flexible client cell (178+108+72=358).
const ITEM_COLUMN = 108;
const STATUS_COLUMN = 72;

const ledgerRows = [
  { client: "Dana Whitfield", item: "Bank statements", status: "Received", color: colors.pine },
  { client: "Harbor Books", item: "Q3 receipts", status: "Pending", color: colors.warning },
  { client: "M. Okafor", item: "W-9", status: "Overdue", color: colors.danger },
];

const cellBase = {
  flexShrink: 0,
  overflow: "hidden",
} as const;

/** Root Open Graph image, shared by every route unless a page overrides it. */
export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          position: "relative",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: "100%",
          height: "100%",
          padding: `56px ${PADDING}px`,
          backgroundColor: colors.paper,
          color: colors.ink,
          fontFamily: sans,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 60,
                height: 60,
                flexShrink: 0,
                borderRadius: 12,
                backgroundColor: colors.pine,
              }}
            >
              <svg
                width="36"
                height="36"
                viewBox="0 0 24 24"
                fill="none"
                stroke={colors.surface}
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M4.75 20V10.75a7.25 7.25 0 0 1 14.5 0V20" />
                <path d="M3.25 20h17.5" />
                <path d="M8.75 13.5l2.4 2.4 4.35-4.9" />
              </svg>
            </div>
            <div
              style={{
                display: "flex",
                fontSize: 38,
                fontWeight: 600,
                letterSpacing: -0.8,
              }}
            >
              CloseRoom
            </div>
          </div>
          <div
            style={{
              display: "flex",
              flexShrink: 1,
              overflow: "hidden",
              fontFamily: mono,
              fontSize: 17,
              letterSpacing: 1.5,
              color: colors.muted,
            }}
          >
            FOR BOOKKEEPING FIRMS
          </div>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            gap: COLUMN_GAP,
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flexGrow: 1,
              flexShrink: 1,
              flexBasis: 0,
              minWidth: 0,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                fontSize: 64,
                fontWeight: 600,
                lineHeight: 1.06,
                letterSpacing: -2,
              }}
            >
              <span>Stop chasing clients</span>
              <span>
                for <span style={{ color: colors.pine }}>documents.</span>
              </span>
            </div>
            <div
              style={{
                display: "flex",
                marginTop: 22,
                fontSize: 26,
                lineHeight: 1.35,
                color: colors.muted,
              }}
            >
              The client document portal for bookkeeping firms.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: PANEL_WIDTH,
              flexShrink: 0,
              borderRadius: 10,
              border: `1px solid ${colors.hairline}`,
              backgroundColor: colors.surface,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                padding: "12px 16px",
                backgroundColor: colors.headerFill,
                borderBottom: `1px solid ${colors.hairline}`,
                fontFamily: mono,
                fontSize: 13,
                letterSpacing: 0.6,
                color: colors.muted,
              }}
            >
              <span
                style={{
                  display: "flex",
                  flexGrow: 1,
                  flexShrink: 1,
                  flexBasis: 0,
                  minWidth: 0,
                  overflow: "hidden",
                }}
              >
                CLIENT
              </span>
              <span style={{ ...cellBase, width: ITEM_COLUMN }}>ITEM</span>
              <span style={{ ...cellBase, width: STATUS_COLUMN }}>STATUS</span>
            </div>
            {ledgerRows.map((row, index) => (
              <div
                key={row.client}
                style={{
                  display: "flex",
                  flexDirection: "row",
                  alignItems: "center",
                  padding: "15px 16px",
                  borderBottom:
                    index === ledgerRows.length - 1
                      ? "none"
                      : `1px solid ${colors.hairline}`,
                  fontSize: 15,
                  color: colors.ink,
                }}
              >
                <span
                  style={{
                    display: "flex",
                    flexGrow: 1,
                    flexShrink: 1,
                    flexBasis: 0,
                    minWidth: 0,
                    overflow: "hidden",
                  }}
                >
                  {row.client}
                </span>
                <span
                  style={{
                    ...cellBase,
                    width: ITEM_COLUMN,
                    color: colors.muted,
                  }}
                >
                  {row.item}
                </span>
                <span
                  style={{
                    ...cellBase,
                    width: STATUS_COLUMN,
                    color: row.color,
                    fontWeight: 500,
                  }}
                >
                  {row.status}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 24,
            paddingTop: 18,
            borderTop: `1px solid ${colors.hairline}`,
            fontSize: 19,
            color: colors.muted,
          }}
        >
          <span style={{ fontFamily: mono, fontSize: 18, color: colors.pine }}>
            closeroom
          </span>
          <span style={{ flexShrink: 1, overflow: "hidden", textAlign: "right" }}>
            Magic-link uploads · Automated reminders · Close-blocking dashboard
          </span>
        </div>
      </div>
    ),
    { ...size },
  );
}
