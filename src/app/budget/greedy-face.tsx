import { useId } from "react";

/** An original "greedy face": a grinning gold face with dollar-sign eyes. */
export function GreedyFace({ className, title }: { className?: string; title?: string }) {
  const skinId = `gf-skin-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  return (
    <svg
      viewBox="0 0 200 200"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <radialGradient id={skinId} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ffe27a" />
          <stop offset="70%" stopColor="#f7c12f" />
          <stop offset="100%" stopColor="#e09d12" />
        </radialGradient>
      </defs>

      {/* face */}
      <circle cx="100" cy="100" r="92" fill={`url(#${skinId})`} stroke="#b87a0a" strokeWidth="4" />

      {/* raised, scheming eyebrows */}
      <path d="M40 52 Q62 34 86 50" fill="none" stroke="#6b3f06" strokeWidth="7" strokeLinecap="round" />
      <path d="M114 50 Q138 34 160 52" fill="none" stroke="#6b3f06" strokeWidth="7" strokeLinecap="round" />

      {/* dollar-sign eyes */}
      <g fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontSize="50" textAnchor="middle" fill="#13863f">
        <text x="64" y="100">$</text>
        <text x="136" y="100">$</text>
      </g>

      {/* wide open grin */}
      <path d="M46 116 Q100 196 154 116 Q100 132 46 116 Z" fill="#5a2a05" stroke="#6b3f06" strokeWidth="4" strokeLinejoin="round" />
      {/* teeth */}
      <path d="M52 119 Q100 134 148 119 L145 130 Q100 143 55 130 Z" fill="#fffdf5" />
      {/* tongue hanging out, shaped like a banknote */}
      <rect x="84" y="146" width="32" height="38" rx="8" fill="#2fb26a" stroke="#13863f" strokeWidth="3" />
      <text x="100" y="174" textAnchor="middle" fontFamily="Arial Black, Arial, sans-serif" fontWeight="900" fontSize="20" fill="#e9ffe9">
        $
      </text>

      {/* drool and shine */}
      <path d="M150 128 q6 14 0 22 q-6 -8 0 -22 Z" fill="#9fdcff" opacity="0.9" />
      <ellipse cx="62" cy="40" rx="16" ry="8" fill="#fff6c9" opacity="0.7" transform="rotate(-25 62 40)" />
    </svg>
  );
}
