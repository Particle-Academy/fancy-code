import { countLineBreaks, measureText, PROBE_LIMIT } from "./size-textarea";

/**
 * Scroll the caret into view: in the editor's panel, and in the page around it.
 * The browser does this for keys it handles itself, not for an edit by a script.
 *
 * `ta` is as large as its text, and its parent is the box it is placed in.
 */
export function revealCaret(ta: HTMLTextAreaElement, wrap: boolean): void {
  const style = getComputedStyle(ta);
  const row = parseFloat(style.lineHeight);
  if (!(row > 0) || !ta.parentNode) return;
  const paddingTop = parseFloat(style.paddingTop) || 0;
  const paddingBottom = parseFloat(style.paddingBottom) || 0;
  const { value, selectionEnd: caret } = ta;
  const lineStart = caret === 0 ? 0 : value.lastIndexOf("\n", caret - 1) + 1;

  let top: number;
  let left = 0;
  if (wrap) {
    // Rows can only be measured. Measure the shorter side of the text.
    const width = ta.offsetWidth + "px";
    const rowsHeight = (text: string) => measureText(ta, text, width).height - paddingTop - paddingBottom;
    const bottom =
      caret <= value.length / 2
        ? rowsHeight(value.slice(0, caret))
        : ta.scrollHeight - paddingTop - paddingBottom - rowsHeight(value.slice(lineStart)) + rowsHeight(value.slice(lineStart, caret));
    top = paddingTop + bottom - row;
  } else {
    top = paddingTop + countLineBreaks(value, caret) * row;
    const before = value.slice(lineStart, caret);
    if (before.length <= PROBE_LIMIT) left = measureText(ta, before, "0").width - (parseFloat(style.paddingRight) || 0);
  }

  const mark = ta.ownerDocument.createElement("div");
  mark.setAttribute("aria-hidden", "true");
  // The line numbers stay put on the left, over the text.
  const gutter = ta.closest("[data-fancy-code-panel]")?.querySelector<HTMLElement>("[data-fancy-code-gutter]")?.offsetWidth ?? 0;
  Object.assign(mark.style, {
    position: "absolute",
    visibility: "hidden",
    pointerEvents: "none",
    top: `${top}px`,
    left: `${left}px`,
    width: "1px",
    height: `${row}px`,
    scrollMarginLeft: `${gutter + (parseFloat(style.paddingLeft) || 0)}px`,
  });
  ta.parentNode.appendChild(mark);
  mark.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "instant" });
  mark.remove();
}
