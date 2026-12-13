import { useCallback, useEffect, useRef, useState } from 'react';

/** Proporción de la altura visible donde se ubica la línea de lectura. */
export const FOCUS_LINE_RATIO = 0.36;
const COUNTDOWN_SECONDS = 3;
const COUNTDOWN_STEP_MS = 1000;
/** Tolerancia para distinguir el desplazamiento propio del que hace el instructor con la rueda. */
const OWN_SCROLL_TOLERANCE_PX = 2;
const SECTION_SELECTOR = '[data-teleprompter-section]';

/**
 * Motor de desplazamiento con requestAnimationFrame: avance independiente de los FPS
 * (delta de tiempo), posición en coma flotante y respeto al desplazamiento manual.
 * El hook es dueño de los refs del área de lectura y de la barra de avance.
 */
export function useTeleprompterScroll({ pixelsPerSecond, countdown }: { pixelsPerSecond: number; countdown: boolean }) {
  const viewport = useRef<HTMLElement>(null);
  const progressBar = useRef<HTMLDivElement>(null);
  const position = useRef(0);
  const speed = useRef(pixelsPerSecond);
  const [playing, setPlaying] = useState(false);
  const [counting, setCounting] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => { speed.current = pixelsPerSecond; }, [pixelsPerSecond]);

  /** Actualiza la barra (en el DOM, sin re-render) y la sección bajo la línea de lectura. */
  const measure = useCallback(() => {
    const element = viewport.current;
    if (!element) return;
    const max = Math.max(element.scrollHeight - element.clientHeight, 1);
    const bar = progressBar.current;
    if (bar) bar.style.transform = `scaleX(${Math.min(1, element.scrollTop / max)})`;
    const focus = element.scrollTop + element.clientHeight * FOCUS_LINE_RATIO;
    let index = 0;
    element.querySelectorAll<HTMLElement>(SECTION_SELECTOR).forEach((section, sectionIndex) => {
      if (section.offsetTop <= focus) index = sectionIndex;
    });
    setActiveIndex(index);
  }, []);

  // Bucle de lectura: vive solo mientras `playing` es verdadero.
  useEffect(() => {
    if (!playing) return;
    let frame = 0;
    let last: number | null = null;
    const step = (time: number) => {
      const element = viewport.current;
      if (!element) return;
      const delta = last === null ? 0 : (time - last) / 1000;
      last = time;
      const max = element.scrollHeight - element.clientHeight;
      position.current = Math.min(max, position.current + speed.current * delta);
      element.scrollTop = position.current;
      if (position.current >= max) {
        setPlaying(false);
        measure();
        return;
      }
      frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [measure, playing]);

  // Cuenta regresiva 3-2-1 antes de empezar desde el inicio.
  useEffect(() => {
    if (counting === null) return;
    const timer = setTimeout(() => {
      if (counting > 1) setCounting(counting - 1);
      else { setCounting(null); setPlaying(true); }
    }, COUNTDOWN_STEP_MS);
    return () => clearTimeout(timer);
  }, [counting]);

  const pause = useCallback(() => {
    setCounting(null);
    setPlaying(false);
  }, []);

  const play = useCallback(() => {
    const element = viewport.current;
    if (!element || playing || counting !== null) return;
    position.current = element.scrollTop;
    if (countdown && element.scrollTop <= 0) setCounting(COUNTDOWN_SECONDS);
    else setPlaying(true);
  }, [countdown, counting, playing]);

  const toggle = useCallback(() => {
    if (playing || counting !== null) pause();
    else play();
  }, [counting, pause, play, playing]);

  const scrollToOffset = useCallback((offset: number) => {
    const element = viewport.current;
    if (!element) return;
    position.current = Math.max(0, Math.min(offset, element.scrollHeight - element.clientHeight));
    element.scrollTop = position.current;
    measure();
  }, [measure]);

  const jumpTo = useCallback((index: number) => {
    const element = viewport.current;
    const sections = element ? Array.from(element.querySelectorAll<HTMLElement>(SECTION_SELECTOR)) : [];
    if (!element || !sections.length) return;
    const target = sections[Math.max(0, Math.min(index, sections.length - 1))];
    scrollToOffset(target.offsetTop - element.clientHeight * FOCUS_LINE_RATIO + 8);
  }, [scrollToOffset]);

  const restart = useCallback(() => {
    pause();
    scrollToOffset(0);
  }, [pause, scrollToOffset]);

  // El desplazamiento manual (rueda, barra) se respeta: la lectura continúa desde ahí.
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const onScroll = () => {
      if (Math.abs(element.scrollTop - position.current) > OWN_SCROLL_TOLERANCE_PX) position.current = element.scrollTop;
      measure();
    };
    element.addEventListener('scroll', onScroll, { passive: true });
    return () => element.removeEventListener('scroll', onScroll);
  }, [measure]);

  // Rellenos en píxeles: la primera y la última línea pueden llegar a la línea de lectura.
  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const apply = () => {
      element.style.setProperty('--tp-pad-top', `${Math.round(element.clientHeight * FOCUS_LINE_RATIO)}px`);
      element.style.setProperty('--tp-pad-bottom', `${Math.round(element.clientHeight * (1 - FOCUS_LINE_RATIO))}px`);
      measure();
    };
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(apply);
    observer?.observe(element);
    const frame = requestAnimationFrame(apply);
    return () => { observer?.disconnect(); cancelAnimationFrame(frame); };
  }, [measure]);

  return { viewport, progressBar, playing, counting, activeIndex, play, pause, toggle, restart, jumpTo };
}
