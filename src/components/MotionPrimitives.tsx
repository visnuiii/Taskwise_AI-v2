import { useEffect, useRef, useState } from 'react';

/**
 * Smoothly interpolates from the previous displayed number to the new value,
 * avoiding jarring jumps back to zero when dashboard data updates.
 */
export function AnimatedCounter({
  value,
  decimals = 0,
  duration = 520,
  suffix = '',
}: {
  value: number;
  decimals?: number;
  duration?: number;
  suffix?: string;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    const to = value;
    prevRef.current = to;

    if (
      from === to ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      setDisplay(to);
      return;
    }

    const start = performance.now();
    let frameId = 0;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = from + (to - from) * eased;
      setDisplay(current);
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      } else {
        setDisplay(to);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [value, duration]);

  const formatted =
    decimals > 0 ? display.toFixed(decimals) : String(Math.round(display));

  return (
    <>
      {formatted}
      {suffix}
    </>
  );
}

/**
 * Animated SVG circular progress ring styled for Stitch tokens.
 */
export function CircularProgress({
  percent,
  size = 56,
  strokeWidth = 5,
  color = '#10B981',
  trackColor = '#0E1422',
  label,
}: {
  percent: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
  trackColor?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, percent));
  const [animatedPct, setAnimatedPct] = useState(0);

  useEffect(() => {
    const raf = requestAnimationFrame(() => setAnimatedPct(clamped));
    return () => cancelAnimationFrame(raf);
  }, [clamped]);

  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - animatedPct / 100);

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
      aria-label={label ?? `${clamped}% selesai`}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={trackColor}
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{
            transition: 'stroke-dashoffset 700ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        />
      </svg>
      <span className="absolute font-mono text-[11px] font-bold text-on-surface tabular-nums">
        <AnimatedCounter value={clamped} suffix="%" duration={600} />
      </span>
    </div>
  );
}

/**
 * Progressively reveals freshly generated AI text without delaying saved/seed content.
 */
export function ProgressiveText({
  text,
  active,
  className = '',
  speedMs = 14,
  chunkSize = 3,
}: {
  text: string;
  active: boolean;
  className?: string;
  speedMs?: number;
  chunkSize?: number;
}) {
  const [shownLength, setShownLength] = useState(active ? 0 : text.length);

  useEffect(() => {
    if (
      !active ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      setShownLength(text.length);
      return;
    }

    setShownLength(0);
    let idx = 0;
    const timer = window.setInterval(() => {
      idx += chunkSize;
      if (idx >= text.length) {
        setShownLength(text.length);
        window.clearInterval(timer);
      } else {
        setShownLength(idx);
      }
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [text, active, speedMs, chunkSize]);

  const isTyping = active && shownLength < text.length;

  return (
    <span className={className}>
      {text.slice(0, shownLength)}
      {isTyping && (
        <span
          aria-hidden="true"
          className="inline-block w-1.5 h-3.5 ml-0.5 align-middle bg-ai-violet-text tw-shimmer rounded-[1px]"
        />
      )}
    </span>
  );
}

/**
 * Keeps a modal or overlay mounted briefly so exit animations play smoothly.
 */
export function useAnimatedMount(open: boolean, durationMs = 180) {
  const [shouldRender, setShouldRender] = useState(open);
  const [isExiting, setIsExiting] = useState(false);

  useEffect(() => {
    if (open) {
      setShouldRender(true);
      setIsExiting(false);
      return;
    }
    if (!shouldRender) return;

    setIsExiting(true);
    const timer = window.setTimeout(() => {
      setShouldRender(false);
      setIsExiting(false);
    }, durationMs);

    return () => window.clearTimeout(timer);
  }, [open, durationMs, shouldRender]);

  return { shouldRender, isExiting };
}
