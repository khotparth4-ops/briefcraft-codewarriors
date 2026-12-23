/**
 * Calibrated Analog Brass-Needle Readiness Meter.
 * Animates needle rotate() and progress arc stroke-dashoffset in tight 260ms sync.
 */
const ARC_LENGTH = 169.65;

export function ReadinessNeedleGauge({
  score = 0,
  label = 'Not ready',
  confirmedCount = 0,
  totalCount = 0,
  showLabel = false,
}) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const needleAngle = -90 + (clamped / 100) * 180;
  const arcOffset = ARC_LENGTH * (1 - clamped / 100);

  const scoreColor = clamped >= 80
    ? 'var(--ok)'
    : clamped >= 55
      ? 'var(--accent)'
      : clamped >= 30
        ? 'var(--vague)'
        : 'var(--conf)';

  const cx = 74;
  const cy = 68;
  const ticks = Array.from({ length: 11 }, (_, i) => {
    const deg = -180 + i * 18;
    const rad = (deg * Math.PI) / 180;
    const major = i % 5 === 0;
    // Arc inner edge is at r = 50 (54 - 8/2); keep all ticks strictly inside
    const rOuter = 46;
    const rInner = major ? 39 : 42;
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
      className="flex shrink-0 flex-col items-center rounded-xl border px-4 py-3"
      style={{ backgroundColor: 'var(--bg)', borderColor: 'var(--line)' }}
    >
      <svg
        viewBox="0 0 148 88"
        className="h-[88px] w-[148px]"
        role="img"
        aria-label={`Readiness score ${clamped} out of 100, ${label}`}
      >
        <path
          d="M 20 68 A 54 54 0 0 1 128 68"
          fill="none"
          stroke="var(--band)"
          strokeWidth="8"
          strokeLinecap="round"
        />

        <path
          d="M 20 68 A 54 54 0 0 1 128 68"
          fill="none"
          stroke={scoreColor}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={ARC_LENGTH}
          strokeDashoffset={arcOffset}
          className="gauge-arc"
        />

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

        <g
          className="gauge-needle"
          style={{
            transformBox: 'view-box',
            transformOrigin: '74px 68px',
            transform: `rotate(${needleAngle}deg)`,
          }}
        >
          <line x1="74" y1="68" x2="74" y2="27" stroke="var(--ink)" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="74,24 71.5,31 76.5,31" fill="var(--accent)" />
        </g>

        <circle cx="74" cy="68" r="5" fill="var(--ink)" />
        <circle cx="74" cy="68" r="2.2" fill="var(--accent-hi)" />

        <text x="20" y="83" textAnchor="middle" fontSize="10" fill="var(--faint)" className="font-mono-code">0</text>
        <text x="128" y="83" textAnchor="middle" fontSize="10" fill="var(--faint)" className="font-mono-code">100</text>
      </svg>

      <div aria-live="polite" className="flex flex-col items-center">
        <div className="mt-0.5 flex items-baseline gap-0.5">
          <span className="font-display tabular-nums text-2xl font-normal leading-none" style={{ color: scoreColor }}>
            {clamped}
          </span>
          <span className="font-mono-code text-xs leading-none" style={{ color: 'var(--faint)' }}>/100</span>
        </div>
        {showLabel && (
          <span className="mt-1 text-xs font-semibold" style={{ color: scoreColor }}>{label}</span>
        )}
        <span className="font-mono-code tabular-nums mt-1 text-[11px]" style={{ color: 'var(--faint)' }}>
          {confirmedCount} of {totalCount} confirmed
        </span>
      </div>
    </div>
  );
}
