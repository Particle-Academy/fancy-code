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
  it("is as many rows tall as the text has lines, without a measurement", () => {
    const read = vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get");
    render(<CodeEditor defaultValue={text}><CodeEditor.Panel /></CodeEditor>);
    expect(area().rows).toBe(1000);
    expect(area().style.height).toBe("auto");
    type(text + "\n");
    expect(area().rows).toBe(1001);
    expect(read).not.toHaveBeenCalled();
  });

  it("has the new size before the edit's event ends, when the browser scrolls to the caret", () => {
    render(<CodeEditor defaultValue="a"><CodeEditor.Panel /></CodeEditor>);
    let rows = 0;
    const read = () => { rows = area().rows; };
    window.addEventListener("input", read);
    type("a\nb\nc\nd");
    window.removeEventListener("input", read);
    expect(rows).toBe(4);
  });

  it("still follows the text when the host keeps the old value", () => {
    render(<CodeEditor value="a" onChange={() => {}}><CodeEditor.Panel /></CodeEditor>);
    type("a\nb\nc");
    expect(area().rows).toBe(3);
  });

  it("follows a value that comes from outside", () => {
    render(<CodeEditor value="a"><CodeEditor.Panel /></CodeEditor>);
    render(<CodeEditor value={"a\nb\nc\nd\ne"}><CodeEditor.Panel /></CodeEditor>);
    expect(area().rows).toBe(5);
  });

  it("measures wrapped text, with no rows left over from before", () => {
    vi.spyOn(HTMLTextAreaElement.prototype, "scrollHeight", "get").mockReturnValue(70);
    render(<CodeEditor value={text}><CodeEditor.Toolbar /><CodeEditor.Panel /></CodeEditor>);
    act(() => host.querySelector<HTMLElement>('[title="Enable Word Wrap"]')!.click());
    expect(area().hasAttribute("rows")).toBe(false);
    expect(area().style.height).toBe("70px");
  });
});

describe("drawing the lines in view", () => {
  /**
   * jsdom has no layout: a 500 px panel over rows of `row` px, scrolled by
   * `scrolled`. The computed line height is 20 px whatever is drawn.
   */
  let scrolled = 0;
  const layout = ({ row = 20, panel = 500 } = {}) => {
    scrolled = 0;
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, "getComputedStyle").mockImplementation((el, pseudo) => {
      const style = real(el, pseudo);
      return el.tagName === "CODE" || el.tagName === "TEXTAREA" ? ({ lineHeight: "20px", font: "" } as CSSStyleDeclaration) : style;
    });
    const lines = () => area().value.split("\n").length;
    const tall = (el: HTMLElement) => (el.tagName === "CODE" || el.tagName === "TEXTAREA" ? lines() * row : panel);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return Math.round(tall(this));
    });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const inside = this.tagName === "CODE" || this.tagName === "TEXTAREA";
      return new DOMRect(0, inside ? -scrolled : 0, 100, tall(this));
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
    const room = [code.firstElementChild!, code.lastElementChild!].map((el) => parseFloat((el as HTMLElement).style.height) / 20);
    expect(room[0] + room[1] + drawnText().split("\n").length - 1).toBe(1000);
  });

  const numbers = () => [...host.querySelectorAll("[data-fancy-code-gutter-line]")].map((el) => Number(el.getAttribute("data-fancy-code-gutter-line")));

  it("draws the line numbers in view, and keeps the room of the rest", () => {
    layout();
    render(<CodeEditor value={text}><CodeEditor.Panel /></CodeEditor>);
    expect(numbers()[0]).toBe(1);
    expect(numbers()).not.toContain(500);
    scrollTo(10_000);
    expect(numbers()).toContain(501);
    expect(numbers()).not.toContain(1);
    const gutter = host.querySelector("[data-fancy-code-gutter]")!;
    const room = [gutter.firstElementChild!, gutter.lastElementChild!].map((el) => parseFloat((el as HTMLElement).style.height) / 20);
    expect(room[0] + room[1] + numbers().length).toBe(1000);
  });

  const long = "a\n".repeat(199_999) + "a";

  it("draws the numbers in view far down a long text, in a panel with a fraction of a pixel", () => {
    layout({ panel: 669.5 });
    render(<CodeEditor value={long} language="plaintext"><CodeEditor.Panel /></CodeEditor>);
    for (const line of [50_000, 99_900, 150_000, 199_960]) {
      scrollTo((line - 1) * 20);
      expect(numbers()).toEqual(expect.arrayContaining([line, line + 30]));
    }
  });

  it("goes by the rows the browser draws, not by the computed line height", () => {
    // What a zoom of 110% does: each row is rounded to a fraction of a pixel.
    layout({ row: 19.99 });
    render(<CodeEditor value={long} language="plaintext" highlightLines={[150_001]}><CodeEditor.Panel /></CodeEditor>);
    scrollTo(149_999 * 19.99);
    expect(numbers()).toEqual(expect.arrayContaining([150_000, 150_020]));
    const above = host.querySelector("[data-fancy-code-gutter]")!.firstElementChild as HTMLElement;
    expect(parseFloat(above.style.height)).toBeCloseTo((numbers()[0] - 1) * 19.99, 0);
    const band = host.querySelector<HTMLElement>("[data-fancy-code-highlight-line]")!.style.top;
    expect(Number(band.match(/[0-9.]+(?=px)/)![0])).toBeCloseTo(150_000 * 19.99, 0);
  });

  it("a text with no colours is shown by the textarea, with no copy of it", () => {
    layout();
    render(<CodeEditor value={text} language="plaintext"><CodeEditor.Panel /></CodeEditor>);
    expect(drawnText()).toBe("");
    expect(area().value).toBe(text);
    expect(area().style.color).not.toBe("");
    expect(area().className).not.toContain("text-transparent");
    scrollTo(10_000);
    expect(numbers()).toContain(501);
  });

  it("wrapped text with no colours has no copy either", () => {
    render(<CodeEditor value={text} language="plaintext" wordWrap><CodeEditor.Panel /></CodeEditor>);
    expect(drawnText()).toBe("");
    expect(numbers()).toHaveLength(1000);
  });

  it("server HTML has the text with no colours, since its textarea is empty", () => {
    expect(renderToString(<CodeEditor value={text} language="plaintext"><CodeEditor.Panel /></CodeEditor>)).toContain("v999");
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
