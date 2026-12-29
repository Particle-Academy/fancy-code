export type Selection = [start: number, end: number];

/**
 * A piece of the text, by length and checksum. Never the piece itself: a string
 * cut from a large text can keep all of that text in memory.
 */
export interface Piece {
  length: number;
  sum: number;
}

export function pieceOf(text: string, from = 0, to = text.length): Piece {
  let sum = 0;
  for (let i = from; i < to; i++) sum = (Math.imul(sum, 31) + text.charCodeAt(i)) | 0;
  return { length: to - from, sum };
}

/** An edit one of our own keys made, and what was selected around it. */
export interface KeyEdit {
  start: number;
  removed: Piece;
  inserted: Piece;
  before: Selection;
  after: Selection;
}

/** The remembered edits, oldest first, and how many of them are not undone. */
export interface KeyEdits {
  list: KeyEdit[];
  done: number;
}

export const noKeyEdits = (): KeyEdits => ({ list: [], done: 0 });

/** Past this many the browser's own selection is left as it is. */
const KEPT = 100;

/** Something new was typed: what was undone cannot be redone any more. */
export function forgetUndone(edits: KeyEdits): void {
  edits.list.length = edits.done;
}

export function rememberEdit(edits: KeyEdits, edit: KeyEdit): void {
  if (edit.removed.length === edit.inserted.length && edit.removed.sum === edit.inserted.sum) return;
  forgetUndone(edits);
  edits.list.push(edit);
  if (edits.list.length > KEPT) edits.list.shift();
  edits.done = edits.list.length;
}

/** Is `to` the text `from` with `out` at `start` replaced by `put`? */
function turns(from: string, to: string, start: number, out: Piece, put: Piece): boolean {
  return (
    to.length - from.length === put.length - out.length &&
    pieceOf(from, start, start + out.length).sum === out.sum &&
    pieceOf(to, start, start + put.length).sum === put.sum &&
    from.slice(0, start) === to.slice(0, start) &&
    from.slice(start + out.length) === to.slice(start + put.length)
  );
}

/**
 * What to select after the browser undid or redid one of `edits`. By itself it
 * selects the characters we replaced, so the next key would type over them.
 * Null when the step was not one of ours: the browser is right there.
 */
export function selectionAfter(edits: KeyEdits, step: "historyUndo" | "historyRedo", was: string, now: string): Selection | null {
  const { list, done } = edits;
  const undo = step === "historyUndo";
  // The same change can be made twice in a row, so the nearest one counts.
  for (let n = 0; n < list.length; n++) {
    const i = undo ? (done - 1 - n + list.length) % list.length : (done + n) % list.length;
    const { start, removed, inserted, before, after } = list[i];
    if (undo ? turns(was, now, start, inserted, removed) : turns(was, now, start, removed, inserted)) {
      edits.done = undo ? i : i + 1;
      return undo ? before : after;
    }
  }
  return null;
}
