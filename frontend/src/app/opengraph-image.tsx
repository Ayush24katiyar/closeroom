import { ImageResponse } from "next/og";

export const alt = "CloseRoom — Stop chasing clients for documents";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const colors = {
  ink: "#0d1b2a",
  paper: "#faf9f6",
  mist: "#d1d9e2",
  muted: "#8fa0b4",
  brand: "#0e7a5f",
  brandDeep: "#0b4d3f",
  brandBright: "#78c7b3",
  accent: "#d98e2b",
};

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
          padding: "64px 80px",
          backgroundColor: colors.ink,
          color: colors.paper,
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: -170,
            right: -130,
            width: 540,
            height: 540,
            borderRadius: 270,
            backgroundColor: colors.brandDeep,
            opacity: 0.85,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: -220,
            right: 210,
            width: 380,
            height: 380,
            borderRadius: 190,
            backgroundColor: colors.brand,
            opacity: 0.35,
            display: "flex",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 96,
            right: 96,
            width: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: colors.accent,
            display: "flex",
          }}
        />

        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 84,
              height: 84,
              borderRadius: 22,
              backgroundColor: colors.brand,
            }}
          >
            <svg
              width="48"
              height="48"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ffffff"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4.75 20V10.75a7.25 7.25 0 0 1 14.5 0V20" />
              <path d="M3.25 20h17.5" />
              <path d="M8.75 13.5l2.4 2.4 4.35-4.9" />
            </svg>
          </div>
          <div style={{ display: "flex", fontSize: 46, fontWeight: 700, letterSpacing: -1 }}>
            CloseRoom
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 920 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: 88,
              fontWeight: 700,
              lineHeight: 1.06,
              letterSpacing: -2.5,
            }}
          >
            <span>Stop chasing clients</span>
            <span>
              for <span style={{ color: colors.brandBright }}>documents.</span>
            </span>
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 30,
              fontSize: 30,
              lineHeight: 1.35,
              color: colors.mist,
            }}
          >
            The client document portal for bookkeeping firms.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 22,
            color: colors.muted,
            letterSpacing: 1,
          }}
        >
          <span style={{ textTransform: "uppercase" }}>closeroom</span>
          <span>Magic-link uploads · Automated reminders · Close-blocking dashboard</span>
        </div>
      </div>
    ),
    { ...size },
  );
}
