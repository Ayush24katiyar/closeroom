/**
 * Decorative closing plate for the footer: a ruled moon, layered night clouds
 * and a small flock of paper planes drifting toward it. Hand-built SVG, purely
 * ornamental, and hidden from assistive tech. On lg+ it fills the footer canvas
 * behind the closing content; below lg it renders as a 230–300px band.
 */
const STARS: {
  x: number;
  y: number;
  r: number;
  opacity: number;
  delay?: string;
}[] = [
  { x: 64, y: 42, r: 1.2, opacity: 0.45 },
  { x: 92, y: 118, r: 0.8, opacity: 0.3 },
  { x: 140, y: 64, r: 1.5, opacity: 0.5 },
  { x: 172, y: 166, r: 0.9, opacity: 0.35 },
  { x: 215, y: 34, r: 1.1, opacity: 0.4 },
  { x: 248, y: 96, r: 1.7, opacity: 0.55, delay: "-3.1s" },
  { x: 288, y: 190, r: 0.8, opacity: 0.28 },
  { x: 322, y: 58, r: 1.3, opacity: 0.48 },
  { x: 370, y: 132, r: 1, opacity: 0.36 },
  { x: 398, y: 36, r: 1.6, opacity: 0.58 },
  { x: 432, y: 96, r: 1.4, opacity: 0.5, delay: "-1.4s" },
  { x: 452, y: 176, r: 0.9, opacity: 0.3 },
  { x: 486, y: 218, r: 1.1, opacity: 0.4 },
  { x: 520, y: 48, r: 0.8, opacity: 0.3 },
  { x: 552, y: 128, r: 1.8, opacity: 0.62 },
  { x: 584, y: 68, r: 1, opacity: 0.34 },
  { x: 612, y: 190, r: 1.2, opacity: 0.44, delay: "-2.7s" },
  { x: 648, y: 98, r: 0.9, opacity: 0.32 },
  { x: 682, y: 36, r: 1.5, opacity: 0.52 },
  { x: 704, y: 148, r: 1.1, opacity: 0.38 },
  { x: 738, y: 72, r: 0.8, opacity: 0.28 },
  { x: 766, y: 122, r: 1.6, opacity: 0.56, delay: "-0.8s" },
  { x: 798, y: 42, r: 1, opacity: 0.36 },
  { x: 824, y: 96, r: 0.9, opacity: 0.32 },
  { x: 852, y: 204, r: 1.3, opacity: 0.45 },
  { x: 878, y: 52, r: 1.2, opacity: 0.42, delay: "-3.6s" },
  { x: 910, y: 124, r: 0.8, opacity: 0.3 },
  { x: 936, y: 30, r: 1.7, opacity: 0.58 },
  { x: 960, y: 86, r: 1, opacity: 0.35 },
  { x: 986, y: 168, r: 1.4, opacity: 0.48 },
  { x: 1006, y: 58, r: 0.8, opacity: 0.28, delay: "-2.1s" },
  { x: 1046, y: 102, r: 1.2, opacity: 0.42 },
  { x: 1082, y: 44, r: 0.9, opacity: 0.33 },
  { x: 1138, y: 92, r: 1.5, opacity: 0.5 },
  { x: 1172, y: 28, r: 0.8, opacity: 0.3 },
  { x: 1216, y: 118, r: 1.1, opacity: 0.4, delay: "-4.2s" },
  { x: 1268, y: 58, r: 1.6, opacity: 0.55 },
  { x: 1308, y: 142, r: 0.9, opacity: 0.3 },
  { x: 1352, y: 42, r: 1.2, opacity: 0.44 },
  { x: 1398, y: 92, r: 1, opacity: 0.36 },
  { x: 1446, y: 164, r: 1.7, opacity: 0.58, delay: "-1.9s" },
  { x: 1482, y: 52, r: 0.8, opacity: 0.28 },
  { x: 1518, y: 116, r: 1.3, opacity: 0.45 },
  { x: 1552, y: 38, r: 0.9, opacity: 0.32 },
  { x: 1570, y: 182, r: 1.1, opacity: 0.38 },
  { x: 118, y: 222, r: 0.9, opacity: 0.3 },
];

const PLANES: {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  delay: string;
}[] = [
  { x: 400, y: 300, rotate: -20, scale: 0.55, delay: "-0.6s" },
  { x: 520, y: 258, rotate: -16, scale: 0.66, delay: "-1.8s" },
  { x: 632, y: 220, rotate: -12, scale: 0.77, delay: "-3s" },
  { x: 736, y: 196, rotate: -8, scale: 0.87, delay: "-1.1s" },
  { x: 828, y: 172, rotate: -13, scale: 0.95, delay: "-3.8s" },
  { x: 760, y: 282, rotate: -4, scale: 0.6, delay: "-2.4s" },
  { x: 872, y: 236, rotate: -2, scale: 0.78, delay: "-0.2s" },
];

export function FooterPlate() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none relative h-[230px] select-none overflow-hidden sm:h-[300px] lg:h-full"
    >
      <svg
        viewBox="0 0 1600 520"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 h-full w-full"
        focusable="false"
      >
        <defs>
          <linearGradient id="fp-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#12110e" />
            <stop offset="0.42" stopColor="#0e1512" />
            <stop offset="0.68" stopColor="#16221b" />
            <stop offset="1" stopColor="#0b0a08" />
          </linearGradient>

          <radialGradient id="fp-halo-grad">
            <stop offset="0" stopColor="#e9b85c" stopOpacity="0.34" />
            <stop offset="0.45" stopColor="#e9b85c" stopOpacity="0.16" />
            <stop offset="1" stopColor="#e9b85c" stopOpacity="0" />
          </radialGradient>

          <radialGradient id="fp-moon" cx="38%" cy="34%" r="72%">
            <stop offset="0" stopColor="#fbf3dc" />
            <stop offset="0.55" stopColor="#f0dcae" />
            <stop offset="1" stopColor="#cfa45c" />
          </radialGradient>

          <clipPath id="fp-moon-clip">
            <circle cx="1000" cy="235" r="96" />
          </clipPath>

          <linearGradient
            id="fp-cloud-far"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="280"
            x2="0"
            y2="460"
          >
            <stop offset="0" stopColor="#3b3427" />
            <stop offset="0.55" stopColor="#1d1a15" />
            <stop offset="1" stopColor="#12110e" />
          </linearGradient>

          <linearGradient
            id="fp-cloud-mid"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="320"
            x2="0"
            y2="560"
          >
            <stop offset="0" stopColor="#322c21" />
            <stop offset="0.55" stopColor="#16140f" />
            <stop offset="1" stopColor="#0c0b09" />
          </linearGradient>

          <linearGradient
            id="fp-cloud-near"
            gradientUnits="userSpaceOnUse"
            x1="0"
            y1="390"
            x2="0"
            y2="600"
          >
            <stop offset="0" stopColor="#211d16" />
            <stop offset="1" stopColor="#0b0a08" />
          </linearGradient>

          <pattern
            id="fp-etch"
            width="7"
            height="7"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(-26)"
          >
            <line
              x1="0"
              y1="0"
              x2="7"
              y2="0"
              stroke="#f7f4ec"
              strokeWidth="0.9"
              strokeOpacity="0.08"
            />
          </pattern>

          <g id="fp-cloud-far-shapes">
            <circle cx="-40" cy="412" r="112" />
            <circle cx="58" cy="398" r="104" />
            <circle cx="168" cy="386" r="118" />
            <circle cx="278" cy="404" r="100" />
            <circle cx="372" cy="392" r="116" />
            <circle cx="478" cy="410" r="102" />
            <circle cx="572" cy="396" r="112" />
            <circle cx="680" cy="414" r="108" />
            <circle cx="790" cy="398" r="120" />
            <circle cx="900" cy="412" r="104" />
            <circle cx="1004" cy="394" r="112" />
            <circle cx="1088" cy="384" r="110" />
            <circle cx="1186" cy="398" r="118" />
            <circle cx="1288" cy="410" r="104" />
            <circle cx="1392" cy="392" r="116" />
            <circle cx="1498" cy="406" r="108" />
            <circle cx="1608" cy="396" r="118" />
            <rect x="-100" y="392" width="1800" height="128" />
          </g>

          <g id="fp-cloud-mid-shapes">
            <circle cx="-80" cy="470" r="142" />
            <circle cx="60" cy="452" r="128" />
            <circle cx="196" cy="462" r="146" />
            <circle cx="340" cy="444" r="124" />
            <circle cx="470" cy="466" r="138" />
            <circle cx="612" cy="450" r="130" />
            <circle cx="748" cy="470" r="144" />
            <circle cx="892" cy="452" r="126" />
            <circle cx="1030" cy="464" r="140" />
            <circle cx="1170" cy="446" r="128" />
            <circle cx="1300" cy="468" r="146" />
            <circle cx="1440" cy="452" r="132" />
            <circle cx="1580" cy="464" r="144" />
            <circle cx="1680" cy="458" r="138" />
            <rect x="-100" y="466" width="1800" height="120" />
          </g>

          <g id="fp-cloud-near-shapes">
            <circle cx="-60" cy="560" r="164" />
            <circle cx="122" cy="540" r="140" />
            <circle cx="292" cy="554" r="158" />
            <circle cx="452" cy="530" r="136" />
            <circle cx="620" cy="552" r="162" />
            <circle cx="790" cy="532" r="140" />
            <circle cx="958" cy="550" r="158" />
            <circle cx="1128" cy="528" r="138" />
            <circle cx="1298" cy="552" r="162" />
            <circle cx="1470" cy="536" r="142" />
            <circle cx="1640" cy="548" r="158" />
            <rect x="-100" y="542" width="1800" height="80" />
          </g>

          <g id="fp-plane">
            <path d="M30 0 L-14 -13 L-1 -1 Z" fill="#f7f4ec" />
            <path d="M30 0 L-1 -1 L-10 13 Z" fill="#d5c49c" />
            <path d="M30 0 L-1 -1 L-5 -7 Z" fill="#fffaf0" />
          </g>

          <linearGradient id="fp-edge" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0a0908" stopOpacity="0.55" />
            <stop offset="0.2" stopColor="#0a0908" stopOpacity="0" />
            <stop offset="0.8" stopColor="#0a0908" stopOpacity="0" />
            <stop offset="1" stopColor="#0a0908" stopOpacity="0.55" />
          </linearGradient>

          <linearGradient id="fp-top-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#12110e" stopOpacity="1" />
            <stop offset="1" stopColor="#12110e" stopOpacity="0" />
          </linearGradient>

          <linearGradient id="fp-bottom-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#0a0908" stopOpacity="0" />
            <stop offset="1" stopColor="#0a0908" stopOpacity="0.45" />
          </linearGradient>
        </defs>

        {/* Sky */}
        <rect width="1600" height="520" fill="url(#fp-sky)" />

        {/* Stars */}
        <g fill="#efe4c8">
          {STARS.map((star) => (
            <circle
              key={`${star.x}-${star.y}`}
              cx={star.x}
              cy={star.y}
              r={star.r}
              opacity={star.opacity}
              className={star.delay ? "fp-twinkle" : undefined}
              style={star.delay ? { animationDelay: star.delay } : undefined}
            />
          ))}
        </g>

        {/* Tiny sparkles */}
        <path
          d="M0 -9 L1.4 -1.4 L9 0 L1.4 1.4 L0 9 L-1.4 1.4 L-9 0 L-1.4 -1.4 Z"
          transform="translate(492 158) scale(0.8)"
          fill="#efe4c8"
          opacity="0.5"
          className="fp-twinkle"
          style={{ animationDelay: "-2.3s" }}
        />
        <path
          d="M0 -9 L1.4 -1.4 L9 0 L1.4 1.4 L0 9 L-1.4 1.4 L-9 0 L-1.4 -1.4 Z"
          transform="translate(1228 64) scale(0.65)"
          fill="#efe4c8"
          opacity="0.45"
          className="fp-twinkle"
          style={{ animationDelay: "-4.6s" }}
        />

        {/* Moon halo, ruled disc and ring */}
        <circle
          cx="1000"
          cy="235"
          r="400"
          fill="url(#fp-halo-grad)"
          className="fp-halo"
        />
        <circle cx="1000" cy="235" r="96" fill="url(#fp-moon)" />
        <g
          clipPath="url(#fp-moon-clip)"
          stroke="#6a4e22"
          strokeWidth="1.2"
          opacity="0.16"
        >
          {Array.from({ length: 16 }, (_, index) => 143 + index * 12).map(
            (y) => (
              <line key={y} x1="890" y1={y} x2="1110" y2={y} />
            ),
          )}
        </g>
        <circle
          cx="1000"
          cy="235"
          r="96"
          fill="none"
          stroke="#e9b85c"
          strokeWidth="1.5"
          opacity="0.18"
        />

        {/* Far cloud bank */}
        <g className="fp-drift-slow">
          <use href="#fp-cloud-far-shapes" fill="url(#fp-cloud-far)" />
          <use href="#fp-cloud-far-shapes" fill="url(#fp-etch)" />
          <g fill="none" stroke="#e9c37a" strokeLinecap="round">
            <path
              d="M992.7 329 A110 110 0 0 1 1050.4 280.6"
              strokeWidth="2"
              opacity="0.38"
            />
            <path
              d="M924.8 314.8 A112 112 0 0 1 1013.8 282.4"
              strokeWidth="1.8"
              opacity="0.3"
            />
            <path
              d="M1216.5 284 A118 118 0 0 1 1282.7 330.3"
              strokeWidth="2"
              opacity="0.34"
            />
            <path
              d="M840.4 326.8 A104 104 0 0 1 900 308"
              strokeWidth="1.6"
              opacity="0.26"
            />
            <path
              d="M1323.6 312.3 A104 104 0 0 1 1378 358"
              strokeWidth="1.6"
              opacity="0.26"
            />
            <path
              d="M730 294.1 A120 120 0 0 1 810.8 279.8"
              strokeWidth="1.6"
              opacity="0.24"
            />
          </g>
        </g>

        {/* Mid cloud bank */}
        <g className="fp-drift-slower">
          <use href="#fp-cloud-mid-shapes" fill="url(#fp-cloud-mid)" />
          <use href="#fp-cloud-mid-shapes" fill="url(#fp-etch)" />
          <g fill="none" stroke="#e9c37a" strokeLinecap="round">
            <path
              d="M848.9 333.6 A126 126 0 0 1 955 342.9"
              strokeWidth="2"
              opacity="0.3"
            />
            <path
              d="M993.8 328.8 A140 140 0 0 1 1100 342.8"
              strokeWidth="2.2"
              opacity="0.34"
            />
            <path
              d="M1213.8 325.7 A128 128 0 0 1 1280.9 382"
              strokeWidth="1.8"
              opacity="0.28"
            />
            <path
              d="M567.5 327.8 A130 130 0 0 1 645.6 324.4"
              strokeWidth="1.6"
              opacity="0.22"
            />
          </g>
        </g>

        {/* Near foreground bank */}
        <g>
          <use href="#fp-cloud-near-shapes" fill="url(#fp-cloud-near)" />
          <use href="#fp-cloud-near-shapes" fill="url(#fp-etch)" />
        </g>

        {/* Flight trails */}
        <g
          fill="none"
          stroke="#e7c37a"
          strokeOpacity="0.36"
          strokeWidth="1.4"
          strokeLinecap="round"
          strokeDasharray="1 9"
        >
          <path
            d="M120 400 C 400 320 600 230 860 186"
            className="fp-trail"
          />
          <path
            d="M320 326 C 520 262 720 180 892 226"
            className="fp-trail"
          />
        </g>

        {/* Paper planes */}
        {PLANES.map((plane) => (
          <g
            key={`${plane.x}-${plane.y}`}
            transform={`translate(${plane.x} ${plane.y}) rotate(${plane.rotate}) scale(${plane.scale})`}
          >
            <g className="fp-bob" style={{ animationDelay: plane.delay }}>
              <use href="#fp-plane" />
            </g>
          </g>
        ))}

        {/* Finishing overlays */}
        <rect width="1600" height="520" fill="url(#fp-edge)" />
        <rect y="400" width="1600" height="120" fill="url(#fp-bottom-grad)" />
        <rect width="1600" height="70" fill="url(#fp-top-fade)" />
      </svg>
    </div>
  );
}
