/** Longest replaced text that is measured on its own. Above it the whole text is. */
export const PROBE_LIMIT = 20_000;

/** What the textarea was last sized for. */
export interface SizedText {
  text: string;
  font: string;
}

/** How many line breaks `text` has before `end`. */
export function countLineBreaks(text: string, end = text.length): number {
  let count = 0;
  for (let i = text.indexOf("\n"); i !== -1 && i < end; i = text.indexOf("\n", i + 1)) count++;
  return count;
}

/**
 * The lines of `before` that an edit took away or cut in two, or `null` when it
 * only made lines longer.
 */
export function shortenedLines(before: string, after: string): string | null {
  const most = Math.min(before.length, after.length);
  let start = 0;
  while (start < most && before.charCodeAt(start) === after.charCodeAt(start)) start++;
  let tail = 0;
  while (
    tail < most - start &&
    before.charCodeAt(before.length - 1 - tail) === after.charCodeAt(after.length - 1 - tail)
  )
    tail++;
  const end = before.length - tail;
  if (start === end && !after.slice(start, after.length - tail).includes("\n")) return null;
  const from = start === 0 ? 0 : before.lastIndexOf("\n", start - 1) + 1;
  const to = before.indexOf("\n", end);
  return before.slice(from, to === -1 ? before.length : to);
}

/**
 * Size a textarea that does not wrap to its whole text, so the panel around it
 * scrolls and not the textarea.
 *
 * Every width the browser is asked for lays out the whole text. The height is
 * the number of lines, and an edit can only make the text narrower when it
 * shortens the widest line, so most edits need the one layout the browser does
 * anyway.
 */
export function sizeUnwrapped(ta: HTMLTextAreaElement, before: SizedText | null): SizedText {
  const text = ta.value;
  const style = getComputedStyle(ta);
  // The browser multiplies by the row height it draws with, at any zoom.
  ta.rows = Math.max(countLineBreaks(text) + 1, 2);
  ta.style.height = "auto";

  if (before && before.font === style.font && !isNarrower(ta, before.text, text)) {
    if (ta.scrollWidth > ta.clientWidth) ta.style.width = ta.scrollWidth + "px";
  } else {
    // Without a width of its own the textarea is as wide as the panel.
    ta.style.width = "0";
    const width = ta.scrollWidth;
    ta.style.width = width > ta.clientWidth ? width + "px" : "";
  }
  return { text, font: style.font };
}

/** Below this many rows, `offsetHeight` being a whole number costs more than it gives. */
const ROWS_TO_MEASURE = 100;

/**
 * The height of one row as the browser draws it, in CSS pixels.
 *
 * Not the computed `line-height`: zoomed, the browser rounds each row to a
 * fraction of a pixel, and over thousands of lines that adds up to whole rows.
 * A textarea sized by `sizeUnwrapped` is that many real rows tall.
 */
export function rowHeight(ta: HTMLTextAreaElement): number {
  const style = getComputedStyle(ta);
  const computed = parseFloat(style.lineHeight);
  if (ta.rows < ROWS_TO_MEASURE) return computed;
  const padding = (parseFloat(style.paddingTop) || 0) + (parseFloat(style.paddingBottom) || 0);
  const drawn = (ta.offsetHeight - padding) / ta.rows;
  // Further off than rounding goes: something else sets the height.
  return Math.abs(drawn - computed) < computed / 100 ? drawn : computed;
}

/** Whether the edit may have shortened the line that gave the textarea its width. */
function isNarrower(ta: HTMLTextAreaElement, before: string, after: string): boolean {
  const width = parseFloat(ta.style.width);
  if (!(width > 0)) return false;
  const lines = shortenedLines(before, after);
  if (lines === null) return false;
  if (lines.length > PROBE_LIMIT) return true;
  return measureText(ta, lines, "0").width >= width - 2;
}

/** The size `text` takes in a hidden textarea like `ta`, padding included. */
export function measureText(ta: HTMLTextAreaElement, text: string, width: string): { width: number; height: number } {
  // Not a clone: cloning a textarea copies its whole text.
  const probe = ta.ownerDocument.createElement("textarea");
  probe.className = ta.className;
  probe.style.cssText = ta.style.cssText;
  probe.rows = 1;
  probe.tabIndex = -1;
  Object.assign(probe.style, { position: "absolute", visibility: "hidden", width, minWidth: "0", height: "0", minHeight: "0" });
  probe.value = text;
  ta.parentNode?.appendChild(probe);
  const size = { width: probe.scrollWidth, height: probe.scrollHeight };
  probe.remove();
  return size;
}
