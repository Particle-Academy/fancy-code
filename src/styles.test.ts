/// <reference types="vite/client" />
import { describe, expect, it } from "vitest";
import css from "./styles.css?raw";

/** The declaration block of the rule with exactly this selector. */
function rule(selector: string): string {
  const at = css.split("\n").findIndex((line) => line.trim().startsWith(`${selector} {`));
  expect(at, `no rule for ${selector}`).toBeGreaterThanOrEqual(0);
  const rest = css.split("\n").slice(at).join("\n");
  return rest.slice(rest.indexOf("{"), rest.indexOf("}"));
}

function tokenOf(selector: string, property: string): string {
  const declaration = rule(selector).split(/[{;]/).find((d) => d.trim().startsWith(`${property}:`));
  return declaration?.match(/var[(]([a-z0-9-]+),/)?.[1] ?? "";
}

/**
 * Two parts of the preview that must stay apart cannot read one token: a host
 * that sets it would paint both the same colour.
 */
describe("Markdown preview theme tokens", () => {
  it("inline code does not share the preview's surface token", () => {
    expect(rule(".fancy-md-preview code")).toContain("background: var(--fancy-surface-muted,#f4f4f5)");
    expect(rule(".dark .fancy-md-preview code")).toContain("background: var(--fancy-surface-muted-dark,#27272a)");
    expect(tokenOf(".fancy-md-preview code", "background")).not.toBe(tokenOf(".fancy-md-preview", "background"));
    expect(tokenOf(".dark .fancy-md-preview code", "background")).not.toBe(tokenOf(".dark .fancy-md-preview", "background"));
  });

  it("a code block is dark in both modes, so it reads primitives and not the dark-mode roles", () => {
    expect(rule(".fancy-md-preview pre")).toContain("background: var(--fancy-p-neutral-950,#09090b)");
    expect(rule(".fancy-md-preview pre")).toContain("color: var(--fancy-p-neutral-100,#f4f4f5)");
  });

  it("dark body copy reads the body role, not the heading one", () => {
    expect(rule(".dark .fancy-md-preview")).toContain("color: var(--fancy-text-soft-dark,#d4d4d8)");
  });
});
