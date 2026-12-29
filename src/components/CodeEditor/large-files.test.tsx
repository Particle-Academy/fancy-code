// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { CodeEditor } from "./CodeEditor";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** A large text costs one measurement per edit, and only the lines in view are drawn. */
let host: HTMLDivElement;
let root: Root;
const text = Array.from({ length: 1000 }, (_, i) => `const v${i} = ${i};`).join("\n");

beforeEach(() => {
  // jsdom has no matchMedia; the "auto" theme asks it for dark mode.
  window.matchMedia ??= (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const render = (el: ReactElement) => act(() => root.render(el));
const area = () => host.querySelector("textarea")!;
const drawnText = () => host.querySelector("pre code")!.textContent!;

function type(value: string) {
  act(() => {
    area().value = value;
    area().dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("sizing the textarea", () => {
  /** Every read of `scrollHeight` lays out the whole text. */
  const countReads = () => {
    let reads = 0;
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockImplementation(function (this: HTMLTextAreaElement) {
      reads++;
      return this.value.length;
    });
    return () => reads;
  };

  it("measures once per edit", () => {
    const reads = countReads();
    render(<CodeEditor defaultValue="a"><CodeEditor.Panel /></CodeEditor>);
    expect(reads()).toBe(1);
    type("ab");
    expect(reads()).toBe(2);
    expect(area().style.height).toBe("2px");
  });

  it("has the new size before the edit's event ends, when the browser scrolls to the caret", () => {
    countReads();
    render(<CodeEditor defaultValue="a"><CodeEditor.Panel /></CodeEditor>);
    let height = "";
    const read = () => { height = area().style.height; };
    window.addEventListener("input", read);
    type("abcd");
    window.removeEventListener("input", read);
    expect(height).toBe("4px");
  });

  it("still follows the text when the host keeps the old value", () => {
    countReads();
    render(<CodeEditor value="a" onChange={() => {}}><CodeEditor.Panel /></CodeEditor>);
    type("abc");
    expect(area().style.height).toBe("3px");
  });

  it("measures a value that comes from outside", () => {
    countReads();
    render(<CodeEditor value="a"><CodeEditor.Panel /></CodeEditor>);
    render(<CodeEditor value="abcde"><CodeEditor.Panel /></CodeEditor>);
    expect(area().style.height).toBe("5px");
  });
});

describe("drawing the lines in view", () => {
  /** jsdom has no layout: a 500 px panel over rows of 20 px, scrolled by `scrolled`. */
  let scrolled = 0;
  const layout = () => {
    scrolled = 0;
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      return el.tagName === "CODE" ? ({ lineHeight: "20px" } as CSSStyleDeclaration) : style;
    });
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(500);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      return this.tagName === "CODE" ? new DOMRect(0, -scrolled, 100, 20_000) : new DOMRect(0, 0, 100, 500);
    });
  };
  const scrollTo = (y: number) =>
    act(() => {
      scrolled = y;
      host.querySelector("[data-fancy-code-panel]")!.dispatchEvent(new Event("scroll"));
    });

  it("draws what is in view, follows a scroll, and keeps the room of the rest", () => {
    layout();
    render(<CodeEditor value={text}><CodeEditor.Panel /></CodeEditor>);
    expect(drawnText()).toContain("const v0 =");
    expect(drawnText()).not.toContain("const v500 =");
    scrollTo(10_000);
    expect(drawnText()).toContain("const v500 =");
    expect(drawnText()).not.toContain("const v0 =");
    const code = host.querySelector("pre code")!;
    const room = [code.firstElementChild!, code.lastElementChild!].map((el) => parseFloat((el as HTMLElement).style.height) / 1.5);
    expect(room[0] + room[1] + drawnText().split("\n").length - 1).toBe(1000);
  });

  it("draws everything while printing", () => {
    layout();
    render(<CodeEditor value={text}><CodeEditor.Panel /></CodeEditor>);
    act(() => { window.dispatchEvent(new Event("beforeprint")); });
    expect(drawnText()).toBe(text + "\n");
    act(() => { window.dispatchEvent(new Event("afterprint")); });
    expect(drawnText()).not.toContain("const v500 =");
  });

  it("draws everything when lines wrap, when nothing can be measured, and on the server", () => {
    render(<CodeEditor value={text}><CodeEditor.Panel /></CodeEditor>);
    expect(drawnText()).toBe(text + "\n");
    layout();
    render(<CodeEditor key="wrap" value={text} wordWrap><CodeEditor.Panel /></CodeEditor>);
    expect(drawnText()).toBe(text + "\n");
    expect(renderToString(<CodeEditor value={text}><CodeEditor.Panel /></CodeEditor>)).toContain("v999");
  });
});
