import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore, type RefObject } from "react";
import { flushSync } from "react-dom";

/** Lines `from` up to but not including `to`, counted from 0. */
export interface LineRange {
  from: number;
  to: number;
}

/** Room drawn above and below what is in view, in pixels. */
const MARGIN = 800;
/** The range moves in steps of this many lines, so most scrolling draws nothing new. */
const STEP = 50;

const noSubscription = () => () => {};

/**
 * Which lines of the coloured text to draw: the ones in view and a margin
 * around them, or `null` for all of them. For a text that does not wrap, where
 * line `n` always starts at `n` row heights.
 *
 * All lines are drawn when nothing can be measured (server HTML, a hidden
 * editor) and while the page is printed.
 *
 * Put `codeRef` on the element whose top is the top of line 0, and `aboveRef`
 * and `belowRef` on the empty boxes that stand in for the lines left out.
 */
export function useDrawnLines(
  codeRef: RefObject<HTMLElement | null>,
  aboveRef: RefObject<HTMLElement | null>,
  belowRef: RefObject<HTMLElement | null>,
  enabled: boolean,
): LineRange | null {
  // Server HTML has every line, and hydration must start from the same.
  const onClient = useSyncExternalStore(noSubscription, () => true, () => false);
  const [range, setRange] = useState<LineRange | null>({ from: 0, to: STEP * 2 });
  const rangeRef = useRef(range);

  const update = useCallback(
    (now: boolean, all = false) => {
      const next = all ? null : linesInView(codeRef.current);
      const drawn = rangeRef.current;
      if (next === drawn || (next && drawn && next.from === drawn.from && next.to === drawn.to)) return;
      rangeRef.current = next;
      // In the same frame as the scroll, or a jump shows an empty frame.
      if (now) flushSync(() => setRange(next));
      else setRange(next);
    },
    [codeRef],
  );

  useLayoutEffect(() => {
    if (enabled) update(false);
  }, [enabled, onClient, update]);

  useEffect(() => {
    if (!enabled) return;
    const refresh = () => update(true);
    const drawAll = () => update(true, true);
    // Capture: the editor's own panel may scroll, or any box around it.
    window.addEventListener("scroll", refresh, { capture: true, passive: true });
    window.addEventListener("resize", refresh);
    window.addEventListener("beforeprint", drawAll);
    window.addEventListener("afterprint", refresh);
    const panel = codeRef.current?.closest("[data-fancy-code-panel]");
    const resized = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(refresh);
    if (panel) resized?.observe(panel);
    // The editor can also come into view with no scroll of its own: something
    // above it closes, or a dialog opens.
    const seen =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver((entries) => {
            if (entries.some((e) => e.isIntersecting)) refresh();
          });
    if (aboveRef.current) seen?.observe(aboveRef.current);
    if (belowRef.current) seen?.observe(belowRef.current);
    return () => {
      window.removeEventListener("scroll", refresh, { capture: true });
      window.removeEventListener("resize", refresh);
      window.removeEventListener("beforeprint", drawAll);
      window.removeEventListener("afterprint", refresh);
      resized?.disconnect();
      seen?.disconnect();
    };
  }, [enabled, update, codeRef, aboveRef, belowRef]);

  return enabled && onClient ? range : null;
}

function linesInView(code: HTMLElement | null): LineRange | null {
  const panel = code?.closest<HTMLElement>("[data-fancy-code-panel]");
  if (!code || !panel) return null;
  const box = panel.getBoundingClientRect();
  // A CSS transform scales the boxes and not the line height.
  const scale = panel.offsetHeight > 0 ? box.height / panel.offsetHeight : 0;
  const row = parseFloat(getComputedStyle(code).lineHeight) * scale;
  if (!(row > 0)) return null;
  const top = code.getBoundingClientRect().top;
  const from = Math.max(box.top, 0) - MARGIN - top;
  const to = Math.min(box.bottom, window.innerHeight) + MARGIN - top;
  return {
    from: Math.max(0, Math.floor(from / row / STEP) * STEP),
    to: Math.max(0, Math.ceil(to / row / STEP) * STEP),
  };
}
