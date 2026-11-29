type WordmarkProps = {
  size?: "header" | "hero";
};

/** Festival lockup. The header is the chosen badge wordmark. The hero size stays the older mark. */
export function Wordmark({ size = "header" }: WordmarkProps) {
  if (size === "header") {
    return (
      <span className="brand-lockup">
        <span className="brand-badge">第7回</span>
        <span className="brand-name">RUNTEQ祭</span>
      </span>
    );
  }
  return (
    <svg
      className="wordmark wordmark-hero"
      viewBox="0 0 640 108"
      role="img"
      aria-label="第7回 RUNTEQ祭"
    >
      <title>第7回 RUNTEQ祭</title>
      <g aria-hidden="true">
        <line x1="36" y1="8" x2="36" y2="18" stroke="#1c1c1c" strokeWidth="2" />
        <ellipse cx="36" cy="20" rx="8" ry="3.2" fill="#ff4d6d" stroke="#1c1c1c" strokeWidth="1.6" />
        <path d="M24 24h24c2 10 2 22 0 32H24c-2-10-2-22 0-32z" fill="#fff" stroke="#1c1c1c" strokeWidth="2" />
        <path d="M25 32h22M25 40h22M25 48h22" stroke="#ff4d6d" strokeWidth="2.4" strokeLinecap="round" />
        <ellipse cx="36" cy="56" rx="7" ry="2.8" fill="#ff4d6d" stroke="#1c1c1c" strokeWidth="1.6" />
        <circle cx="118" cy="54" r="40" fill="#b11b3d" stroke="#1c1c1c" strokeWidth="2.4" />
        <text
          x="118"
          y="62"
          textAnchor="middle"
          fill="#fff"
          fontFamily="Dela Gothic One, sans-serif"
          fontSize="18"
        >
          第7回
        </text>
        <text
          x="176"
          y="74"
          fill="#1c1c1c"
          fontFamily="Dela Gothic One, sans-serif"
          fontSize="46"
          textLength="250"
          lengthAdjust="spacingAndGlyphs"
        >
          RUNTEQ
        </text>
        <text x="440" y="74" fill="#e11d48" fontFamily="Dela Gothic One, sans-serif" fontSize="46">
          祭
        </text>
        {Array.from({ length: 9 }, (_, index) => (
          <rect key={index} x={176 + index * 34} y="84" width="22" height="12" fill={index % 2 ? "#fff" : "#ff4d6d"} stroke="#1c1c1c" strokeWidth="1.3" />
        ))}
      </g>
    </svg>
  );
}
