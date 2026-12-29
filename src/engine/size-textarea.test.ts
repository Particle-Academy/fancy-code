import { describe, expect, it } from "vitest";
import { countLineBreaks, shortenedLines } from "./size-textarea";

describe("countLineBreaks", () => {
  it("counts all of them, or the ones before an offset", () => {
    expect(countLineBreaks("")).toBe(0);
    expect(countLineBreaks("a\n\nb\n")).toBe(3);
    expect(countLineBreaks("a\n\nb\n", 2)).toBe(1);
    expect(countLineBreaks("a\nb", 1)).toBe(0);
  });
});

describe("shortenedLines", () => {
  it("is null when an edit only made a line longer", () => {
    expect(shortenedLines("one\ntwo\nsix", "one\ntwwo\nsix")).toBeNull();
    expect(shortenedLines("one", "one")).toBeNull();
    expect(shortenedLines("", "a")).toBeNull();
  });

  it("gives the whole line a deletion touched", () => {
    expect(shortenedLines("one\ntwo\nsix", "one\nto\nsix")).toBe("two");
    expect(shortenedLines("one\ntwo", "ne\ntwo")).toBe("one");
    expect(shortenedLines("one\ntwo", "one\ntw")).toBe("two");
  });

  it("gives every line of a longer deletion", () => {
    expect(shortenedLines("one\ntwo\nsix\nten", "one\nt\nten")).toBe("two\nsix");
    expect(shortenedLines("one\ntwo", "")).toBe("one\ntwo");
  });

  it("gives the line that a new line break cuts in two", () => {
    expect(shortenedLines("one\nlonger\nsix", "one\nlon\nger\nsix")).toBe("longer");
  });
});
