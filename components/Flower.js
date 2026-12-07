// The flower has 8 petals: each finished focus round opens one pair.
// During a focus round the next pair grows with the timer's progress.

const C = 200;
const R = 170;
const CIRC = 2 * Math.PI * R;

export default function Flower({ mode, cycle, progress }) {
  const done = mode === "long" ? 4 : cycle;

  const petals = Array.from({ length: 8 }, (_, i) => {
    const pair = Math.floor(i / 2);
    let scale = 0;
    if (pair < done) scale = 1;
    else if (mode === "focus" && pair === done) scale = Math.max(0.08, progress);

    return (
      <g key={i} transform={`rotate(${i * 45} ${C} 150)`}>
        <ellipse
          className="petal"
          cx={C}
          cy={96}
          rx={30}
          ry={54}
          fill={i % 2 ? "var(--petal2)" : "var(--petal)"}
          style={{ transformOrigin: `${C}px 150px`, transform: `scale(${scale})`, opacity: scale > 0 ? 1 : 0 }}
        />
      </g>
    );
  });

  return (
    <svg viewBox="0 0 400 400" aria-hidden="true">
      <circle cx={C} cy={C} r={R} fill="none" stroke="var(--line)" strokeWidth="10" />
      <circle
        cx={C}
        cy={C}
        r={R}
        fill="none"
        stroke={mode === "focus" ? "var(--leaf)" : "var(--petal)"}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={CIRC}
        strokeDashoffset={CIRC * (1 - progress)}
        transform={`rotate(-90 ${C} ${C})`}
      />
      <path d="M200 170 C 198 230, 206 270, 200 330" stroke="var(--leaf)" strokeWidth="9" fill="none" strokeLinecap="round" />
      <path d="M201 262 C 230 236, 262 240, 276 252 C 252 270, 224 274, 201 262Z" fill="var(--leaf)" />
      <path d="M199 292 C 170 268, 138 272, 124 284 C 148 302, 176 306, 199 292Z" fill="var(--leaf)" opacity="0.85" />
      <path d="M150 330 L250 330 L238 372 Q200 380 162 372Z" fill="#c9774f" />
      <rect x="142" y="320" width="116" height="16" rx="6" fill="#b5653f" />
      {petals}
      <circle cx={C} cy={150} r={26} fill="var(--core)" />
      <circle cx={C - 6} cy={144} r={8} fill="#fff" opacity="0.35" />
    </svg>
  );
}
