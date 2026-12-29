import { describe, expect, it } from "vitest";
import { forgetUndone, noKeyEdits, pieceOf, rememberEdit, selectionAfter, type KeyEdit } from "./key-edits";

const enter = (at: number): KeyEdit => ({ start: at, removed: pieceOf(""), inserted: pieceOf("\n"), before: [at, at], after: [at + 1, at + 1] });

describe("selectionAfter", () => {
  it("tells the same change made twice apart by its place in the history", () => {
    const edits = noKeyEdits();
    rememberEdit(edits, enter(1));
    rememberEdit(edits, enter(1));
    // Taking either line break out of two gives the same text.
    edits.list[1].before = [1, 1];
    edits.list[0].before = [0, 1];
    expect(selectionAfter(edits, "historyUndo", "a\n\nb", "a\nb")).toEqual([1, 1]);
    expect(selectionAfter(edits, "historyUndo", "a\nb", "ab")).toEqual([0, 1]);
    edits.list[1].after = [3, 3];
    expect(selectionAfter(edits, "historyRedo", "ab", "a\nb")).toEqual([2, 2]);
    expect(selectionAfter(edits, "historyRedo", "a\nb", "a\n\nb")).toEqual([3, 3]);
  });

  it("knows only its own edits", () => {
    const edits = noKeyEdits();
    expect(selectionAfter(edits, "historyUndo", "ab", "a")).toBeNull();
    rememberEdit(edits, enter(1));
    expect(selectionAfter(edits, "historyUndo", "a\nbc", "a\nb")).toBeNull();
    expect(selectionAfter(edits, "historyUndo", "x\nb", "ab")).toBeNull();
  });

  it("forgets what was undone once something new is typed", () => {
    const edits = noKeyEdits();
    rememberEdit(edits, enter(1));
    selectionAfter(edits, "historyUndo", "a\nb", "ab");
    forgetUndone(edits);
    expect(edits).toEqual(noKeyEdits());
  });

  it("tells a piece from another one of the same length", () => {
    const edits = noKeyEdits();
    rememberEdit(edits, { start: 1, removed: pieceOf("  "), inserted: pieceOf(""), before: [3, 3], after: [1, 1] });
    expect(selectionAfter(edits, "historyUndo", "ab", "axxb")).toBeNull();
    expect(selectionAfter(edits, "historyUndo", "ab", "a  b")).toEqual([3, 3]);
  });

  it("keeps no text, which would keep the whole file in memory", () => {
    const file = "    some code\n".repeat(100);
    const edits = noKeyEdits();
    rememberEdit(edits, { start: 0, removed: pieceOf(file, 0, 40), inserted: pieceOf(file.slice(4, 40)), before: [0, 40], after: [0, 36] });
    const strings: string[] = [];
    JSON.stringify(edits, (_key, value) => (typeof value === "string" && strings.push(value), value));
    expect(edits.list).toHaveLength(1);
    expect(strings).toEqual([]);
  });

  it("keeps the last hundred", () => {
    const edits = noKeyEdits();
    for (let i = 0; i < 150; i++) rememberEdit(edits, enter(i));
    expect(edits.list).toHaveLength(100);
    expect(edits.done).toBe(100);
    expect(edits.list[99].start).toBe(149);
  });
});
