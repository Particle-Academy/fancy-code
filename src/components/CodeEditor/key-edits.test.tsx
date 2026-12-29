// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { CodeEditor } from "./CodeEditor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/**
 * Enter and Tab edit the text through the browser, a few characters at a time.
 * Setting the textarea's `value` instead throws the browser's undo away.
 */
let host: HTMLDivElement;
let root: Root;
let commands: [string, string][] = [];
let assigned = 0;
const onChange = vi.fn();

beforeEach(() => {
  window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  commands = [];
  onChange.mockClear();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  Reflect.deleteProperty(document, "execCommand");
  vi.restoreAllMocks();
});

const area = () => host.querySelector("textarea")!;

/** jsdom has no `execCommand`; this one edits and fires `input`, as browsers do. */
function browserEditing() {
  Object.defineProperty(document, "execCommand", {
    configurable: true,
    value: (command: string, _ui: boolean, text: string) => {
      const ta = document.activeElement as HTMLTextAreaElement;
      commands.push([command, text]);
      ta.setRangeText(text, ta.selectionStart, ta.selectionEnd, "end");
      ta.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    },
  });
}

function open(text: string) {
  act(() => root.render(<CodeEditor defaultValue={text} onChange={onChange}><CodeEditor.Panel /></CodeEditor>));
  act(() => {
    area().focus();
    area().dispatchEvent(new Event("input", { bubbles: true })); // an edit arms Tab
  });
  onChange.mockClear();
  commands = [];
  assigned = 0;
  const value = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!;
  Object.defineProperty(area(), "value", { configurable: true, get: value.get, set(v) { assigned++; value.set!.call(this, v); } });
}

function press(key: string, from: number, to = from, shiftKey = false) {
  area().setSelectionRange(from, to);
  act(() => { area().dispatchEvent(new KeyboardEvent("keydown", { key, shiftKey, bubbles: true, cancelable: true })); });
}
const caret = () => [area().selectionStart, area().selectionEnd];

const cases: [name: string, text: string, key: [string, number, number?, boolean?], command: [string, string], after: string, caret: [number, number]][] = [
  ["Enter keeps the indent", "  a\nb", ["Enter", 3], ["insertText", "\n  "], "  a\n  \nb", [6, 6]],
  ["Enter indents after a brace", "f {", ["Enter", 3], ["insertText", "\n  "], "f {\n  ", [6, 6]],
  ["Tab inserts spaces", "ab", ["Tab", 1], ["insertText", "  "], "a  b", [3, 3]],
  ["Tab indents the selected lines only", "x\na\nb\ny", ["Tab", 2, 5], ["insertText", "  a\n  b"], "x\n  a\n  b\ny", [4, 9]],
  ["Shift+Tab dedents the selected lines only", "x\n  a\n b\ny", ["Tab", 4, 8, true], ["insertText", "a\nb"], "x\na\nb\ny", [2, 5]],
  ["Shift+Tab on a line of spaces only", "x\n  ", ["Tab", 4, 4, true], ["delete", ""], "x\n", [2, 2]],
];

describe("keys that edit", () => {
  for (const [name, text, key, command, after, selection] of cases) {
    it(name, () => {
      browserEditing();
      open(text);
      press(...key);
      expect(commands).toEqual([command]);
      expect(area().value).toBe(after);
      expect(caret()).toEqual(selection);
      expect(assigned, "value was set: undo is lost").toBe(0);
      expect(onChange.mock.calls).toEqual([[after]]);
    });

    it(`${name}, where the browser cannot do it`, () => {
      open(text);
      press(...key);
      expect(area().value).toBe(after);
      expect(caret()).toEqual(selection);
      expect(onChange.mock.calls).toEqual([[after]]);
    });
  }

  it("scrolls the caret into view after Enter, and leaves nothing behind", () => {
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) =>
      el.tagName === "TEXTAREA" ? ({ lineHeight: "20px", paddingTop: "10px", paddingBottom: "10px", font: "" } as CSSStyleDeclaration) : real(el, pseudo));
    const seen: string[] = [];
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value(this: HTMLElement) { seen.push(this.style.top); } });
    try {
      open("a\nb\nc");
      const before = area().parentElement!.childElementCount;
      press("Enter", 5);
      expect(area().value).toBe("a\nb\nc\n");
      expect(seen).toEqual(["70px"]); // the fourth row
      expect(area().parentElement!.childElementCount).toBe(before);
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
    }
  });

  /** What the browser's undo and redo do: they set the text, select what we had replaced, and fire `input`. */
  function history(inputType: string, text: string, from: number, to: number) {
    act(() => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value")!.set!.call(area(), text);
      area().setSelectionRange(from, to);
      area().dispatchEvent(new InputEvent("input", { inputType, bubbles: true }));
    });
  }

  it("undo and redo put the selection back, not the characters we replaced", () => {
    browserEditing();
    open("x\n  a");
    press("Tab", 5, 5, true);
    history("historyUndo", "x\n  a", 2, 5);
    expect(caret()).toEqual([5, 5]);
    history("historyRedo", "x\na", 2, 2);
    expect(caret()).toEqual([3, 3]);
    expect(onChange.mock.calls).toEqual([["x\na"], ["x\n  a"], ["x\na"]]);
  });

  it("redo of a Tab over lines selects them again", () => {
    browserEditing();
    open("a\nb");
    press("Tab", 0, 3);
    history("historyUndo", "a\nb", 0, 3);
    history("historyRedo", "  a\n  b", 7, 7);
    expect(caret()).toEqual([2, 7]);
  });

  it("leaves the browser's selection alone when it undoes something typed", () => {
    browserEditing();
    open("ab");
    press("Enter", 1);
    history("insertText", "a\nzb", 3, 3);
    history("historyUndo", "a\nb", 2, 2);
    expect(caret()).toEqual([2, 2]);
  });

  it("Shift+Tab at the start of a line keeps the caret on that line", () => {
    open("x\n  a");
    press("Tab", 2, 2, true);
    expect(area().value).toBe("x\na");
    expect(caret()).toEqual([2, 2]);
  });
});
