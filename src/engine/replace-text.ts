/**
 * Replace `start` to `end` in a textarea as if a person typed it, so the
 * browser's undo keeps working. Setting `value` throws the undo history away,
 * and the browser lays out the whole text again.
 *
 * Fires `input` when the browser did it. Leaves the caret after the new text.
 */
export function replaceText(ta: HTMLTextAreaElement, start: number, end: number, text: string): void {
  if (start === end && text === "") return;
  ta.setSelectionRange(start, end);
  const root = ta.getRootNode() as Document | ShadowRoot;
  const doc = ta.ownerDocument;
  // The command goes to whatever has the focus. Deprecated, and still the only
  // way in any browser to edit a textarea and keep undo.
  const done =
    root.activeElement === ta &&
    typeof doc.execCommand === "function" &&
    doc.execCommand(text === "" ? "delete" : "insertText", false, text);
  if (!done) ta.setRangeText(text, start, end, "end");
}
