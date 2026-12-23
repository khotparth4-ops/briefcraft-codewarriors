import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/**
 * Evidence threads: the site's signature device.
 * `measure(hostRect)` returns [{ id, d, color, faint?, dim?, pins?: [[x, y]] }] in host coordinates.
 * Threads are decorative; every connection they show is also written in the text.
 */
export function ThreadLayer({ hostRef, measure, version, animate = true, className = '' }) {
  const [threads, setThreads] = useState([]);
  const measureRef = useRef(measure);
  measureRef.current = measure;

  const runRef = useRef(() => {});
  runRef.current = () => {
    const host = hostRef.current;
    if (!host) return;
    const next = measureRef.current(host.getBoundingClientRect()) || [];
    setThreads((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  };

  useLayoutEffect(() => { runRef.current(); }, [version]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return undefined;
    let raf = 0;
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(() => { raf = 0; runRef.current(); });
    };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(schedule) : null;
    ro?.observe(host);
    for (const child of host.children) ro?.observe(child);
    window.addEventListener('resize', schedule);
    // Capture phase: also follows inner scrollers, such as the letter or the request panel.
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    document.fonts?.ready.then(schedule);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      ro?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, { capture: true });
    };
  }, [hostRef]);

  return (
    <svg aria-hidden="true" className={`thread-layer ${animate ? 'thread-animate' : ''} ${className}`}>
      {threads.map((t, i) => (
        <g key={t.id} style={{ color: t.color, opacity: t.dim ? 0.16 : 1, '--i': i }}>
          {t.d && <path d={t.d} pathLength="1" className={t.faint ? 'thread-faint' : 'thread'} />}
          {(t.pins || []).map(([x, y]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" className="thread-pin" />
          ))}
        </g>
      ))}
    </svg>
  );
}
