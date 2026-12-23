/**
 * Calibrated Analog Brass-Needle Readiness Meter (Concept C USP).
 * Animates needle sweep via compositor transform: rotate() with Emil Kowalski instrument easing.
 */
export function ReadinessNeedleGauge({ score = 0, label = 'Not ready', confirmedCount = 0, totalCount = 0 }) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  // Map 0..100 to -90deg..+90deg
  const needleAngle = -90 + (clamped / 100) * 180;

  const scoreColor = clamped >= 80
    ? 'var(--ok)'
    : clamped >= 55
      ? 'var(--accent)'
      : clamped >= 30
        ? 'var(--vague)'
        : 'var(--conf)';

  // Generate 11 calibrated brass tick marks along the 180-deg semicircle
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const deg = -180 + i * 18;
    const rad = (deg * Math.PI) / 180;
    const major = i % 5 === 0;
    const rOuter = 54;
    const rInner = major ? 44 : 48;
    const cx = 70;
    const cy = 66;
    return {
      x1: cx + Math.cos(rad) * rInner,
      y1: cy + Math.sin(rad) * rInner,
      x2: cx + Math.cos(rad) * rOuter,
      y2: cy + Math.sin(rad) * rOuter,
      major,
    };
  });

  return (
    <div
      className="flex flex-col items-center rounded-xl border px-4 py-3"
      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
    >
      <svg
        viewBox="0 0 140 82"
        className="h-20 w-36 overflow-visible"
        role="img"
        aria-label={`Readiness score ${clamped} out of 100, ${label}`}
      >
        {/* Background track */}
        <path
          d="M 16 66 A 54 54 0 0 1 124 66"
          fill="none"
          stroke="var(--band)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        {/* Progress arc */}
        <path
          d="M 16 66 A 54 54 0 0 1 124 66"
          fill="none"
          stroke={scoreColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${Math.max(2, (clamped / 100) * 169.6)} 170`}
        />

        {/* Calibrated instrument ticks */}
        {ticks.map((tk, idx) => (
          <line
            key={idx}
            x1={tk.x1}
            y1={tk.y1}
            x2={tk.x2}
            y2={tk.y2}
            stroke={tk.major ? 'var(--ink)' : 'var(--faint)'}
            strokeWidth={tk.major ? 1.5 : 1}
            opacity={tk.major ? 0.65 : 0.45}
          />
        ))}

        {/* Rotating brass needle (GPU transform only) */}
        <g
          style={{
            transformOrigin: '70px 66px',
            transform: `rotate(${needleAngle}deg)`,
            transition: 'transform 620ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          <line x1="70" y1="66" x2="70" y2="20" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="70,15 67.5,23 72.5,23" fill="var(--accent)" />
        </g>

        {/* Brass pivot cap */}
        <circle cx="70" cy="66" r="5" fill="var(--ink)" />
        <circle cx="70" cy="66" r="2.2" fill="var(--accent-hi)" />

        <text x="12" y="79" fontSize="8" fill="var(--faint)" className="font-mono-code">0</text>
        <text x="115" y="79" fontSize="8" fill="var(--faint)" className="font-mono-code">100</text>
      </svg>

      <div className="mt-1 flex items-baseline gap-1.5">
        <span className="font-display tabular-nums text-2xl font-normal" style={{ color: scoreColor }}>
          {clamped}
        </span>
        <span className="font-mono-code text-xs" style={{ color: 'var(--faint)' }}>/100</span>
      </div>
      <span className="text-xs font-semibold" style={{ color: scoreColor }}>{label}</span>
      <span className="font-mono-code tabular-nums mt-0.5 text-[11px]" style={{ color: 'var(--faint)' }}>
        {confirmedCount} of {totalCount} confirmed
      </span>
    </div>
  );
}
