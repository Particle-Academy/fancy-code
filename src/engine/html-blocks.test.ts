import { describe, expect, it } from "vitest";
import { splitHtmlBlocks } from "./html-blocks";

describe("splitHtmlBlocks", () => {
  it("cuts after whole lines and loses nothing", () => {
    const html = Array.from({ length: 12 }, (_, i) => `<span>l${i}</span>`).join("\n") + "\n";
    const blocks = splitHtmlBlocks(html, 5);
    expect(blocks.map((b) => b.lines)).toEqual([5, 5, 2]);
    expect(blocks.map((b) => b.html).join("")).toBe(html);
    expect(blocks[0].html.endsWith("\n")).toBe(true);
  });

  it("never cuts inside a span", () => {
    const comment = `<span>/*${"\n*".repeat(8)}/</span>`;
    const blocks = splitHtmlBlocks(`a\n${comment}\nb\nc\n`, 3);
    expect(blocks.map((b) => b.lines)).toEqual([10, 2]);
    expect(blocks[0].html).toBe(`a\n${comment}\n`);
  });

  it("counts a last line without a newline, and gives nothing for nothing", () => {
    expect(splitHtmlBlocks("a\nb", 5)).toEqual([{ html: "a\nb", lines: 2 }]);
    expect(splitHtmlBlocks("\n", 5)).toEqual([{ html: "\n", lines: 1 }]);
    expect(splitHtmlBlocks("")).toEqual([]);
  });
});
