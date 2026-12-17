// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { DARK_COLORS } from "@particle-academy/fancy-file-commons";
import { useEditorEngine } from "./use-editor-engine";
import type { ThemeColors } from "../themes/types";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function colorsFor(theme: string): ThemeColors {
  let out: ThemeColors | null = null;
  function Probe() {
    const containerRef = useRef<HTMLDivElement>(null);
    out = useEditorEngine({
      containerRef,
      value: "",
      language: "plaintext",
      theme,
      readOnly: false,
      lineNumbers: true,
      wordWrap: false,
      tabSize: 2,
    }).themeColors;
    return null;
  }
  const root = createRoot(document.createElement("div"));
  act(() => root.render(<Probe />));
  act(() => root.unmount());
  return out!;
}

describe("useEditorEngine theme colours", () => {
  it("draws an unregistered theme with the shared dark palette", () => {
    expect(colorsFor("no-such-theme")).toBe(DARK_COLORS);
  });
});
