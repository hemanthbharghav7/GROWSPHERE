import { useEffect, useRef, useState } from 'react';

const LINE_ONE = 'Every department, employee, and Rupee in one calm workspace,';
const LINE_TWO = 'so founders make clear decisions without burning out their team.';

const WORDS_ONE = LINE_ONE.split(' ');
const WORDS_TWO = LINE_TWO.split(' ');
const TOTAL_WORDS = WORDS_ONE.length + WORDS_TWO.length;

/**
 * Mandatory Tagline Reveal Section (B11).
 * Words transition from muted opacity to full color one by one in reading order
 * using a single requestAnimationFrame-throttled scroll listener.
 */
export default function TaglineReveal() {
  const sectionRef = useRef(null);
  const [litCount, setLitCount] = useState(0);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducedMotion) {
      setLitCount(TOTAL_WORDS);
      return undefined;
    }

    let rafId = null;

    const updateProgress = () => {
      rafId = null;
      const el = sectionRef.current;
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const start = vh * 0.85;
      const end = vh * 0.28;
      const progress = Math.max(0, Math.min(1, (start - rect.top) / (start - end)));
      const nextCount = Math.round(progress * TOTAL_WORDS);

      setLitCount((prev) => (nextCount > prev ? nextCount : prev));
    };

    const onScroll = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      aria-label="Core product promise"
      className="mx-auto max-w-5xl px-4 py-20 sm:px-6 sm:py-24"
    >
      <div className="mx-auto max-w-[680px]">
        <p className="heading-3 text-slate-900">
          {WORDS_ONE.map((word, idx) => (
            <span
              key={`l1-${idx}`}
              className={`tagline-word inline-block ${idx < litCount ? 'is-lit' : ''}`}
            >
              {word}
              {'\u00A0'}
            </span>
          ))}
          <br />
          {WORDS_TWO.map((word, idx) => {
            const globalIdx = WORDS_ONE.length + idx;
            return (
              <span
                key={`l2-${idx}`}
                className={`tagline-word inline-block ${globalIdx < litCount ? 'is-lit' : ''}`}
              >
                {word}
                {idx < WORDS_TWO.length - 1 ? '\u00A0' : ''}
              </span>
            );
          })}
        </p>
      </div>
    </section>
  );
}
