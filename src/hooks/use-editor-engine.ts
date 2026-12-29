import { useEffect, useRef, useCallback, useState, useMemo, type RefObject } from "react";
import { getLanguage } from "../languages";
import { DARK_COLORS } from "@particle-academy/fancy-file-commons";
import { getTheme } from "../themes";
import { highlightCode } from "../engine/highlight";
import { lineColumnToOffset } from "../engine/position";
import type { ThemeColors } from "../themes/types";
import type { Tokenizer } from "../engine/tokenizer";

export interface UseEditorEngineOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  value: string;
  onChange?: (value: string) => void;
  language: string;
  theme: string;
  readOnly: boolean;
  lineNumbers: boolean;
  wordWrap: boolean;
  tabSize: number;
  placeholder?: string;
  minHeight?: number;
  maxHeight?: number;
  onCursorChange?: (pos: { line: number; col: number; selectionLength: number }) => void;
}

export interface UseEditorEngineReturn {
  textareaRef: RefObject<HTMLTextAreaElement | null>;
  /** The text being edited. The panel measures soft-wrapped rows from it. */
  value: string;
  highlightedHtml: string;
  lineCount: number;
  activeLine: number;
  themeColors: ThemeColors;
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  handleInput: () => void;
  /**
   * Ends the focus session: disarms Tab-indent so the next Tab into the editor
   * moves focus rather than indenting. Wire to the textarea's `onBlur`.
   */
  handleBlur: () => void;
  handleScroll: () => void;
  handleSelect: () => void;
  /**
   * Place the caret on a 1-based `line` / `column` and scroll the editor so the
   * line is centered in view. Out-of-range positions clamp to document bounds.
   */
  revealLine: (line: number, column?: number, opts?: { focus?: boolean }) => void;
  scrollTop: number;
  scrollLeft: number;
}

// An unregistered theme name draws with the dark palette, the one copy of it.
const DEFAULT_COLORS: ThemeColors = DARK_COLORS;

export function useEditorEngine({
  value,
  onChange,
  language,
  theme,
  readOnly,
  wordWrap,
  tabSize,
  onCursorChange,
}: UseEditorEngineOptions): UseEditorEngineReturn {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const onChangeRef = useRef(onChange);
  const onCursorChangeRef = useRef(onCursorChange);
  onChangeRef.current = onChange;
  onCursorChangeRef.current = onCursorChange;

  const [scrollTop, setScrollTop] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);
  const [activeLine, setActiveLine] = useState(1);

  // "Armed" Tab (WCAG 2.1.2, no keyboard trap): Tab / Shift+Tab indent and
  // dedent only after the user has edited in the current focus session.
  // Escape and blur disarm. A ref, not state: it never affects rendering.
  const tabArmedRef = useRef(false);

  // Resolve theme colors
  const themeColors = useMemo<ThemeColors>(() => {
    const def = getTheme(theme);
    return def?.colors ?? DEFAULT_COLORS;
  }, [theme]);

  // Resolve tokenizer
  const tokenizer = useMemo<Tokenizer | null>(() => {
    const def = getLanguage(language);
    return def?.tokenize ?? null;
  }, [language]);

  // Generate highlighted HTML
  const highlightedHtml = useMemo(() => {
    if (!tokenizer) {
      // No tokenizer — just escape HTML
      return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }
    const tokens = tokenizer(value);
    return highlightCode(value, tokens, themeColors);
  }, [value, tokenizer, themeColors]);

  const lineCount = useMemo(() => {
    let count = 1;
    for (let i = 0; i < value.length; i++) {
      if (value[i] === "\n") count++;
    }
    return count;
  }, [value]);

  // The text and wrap mode the textarea was last sized for. Sizing makes the
  // browser lay out the whole text, so each edit does it once.
  const sizedRef = useRef<{ text: string; wordWrap: boolean } | null>(null);
  // Bumped by every edit, so the effect below runs even when the host keeps the
  // old `value` (or passes the new one later) and the textarea already changed.
  const [edits, setEdits] = useState(0);

  // Auto-resize textarea to match content so caret is always visible
  const autoResize = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const sized = sizedRef.current;
    if (sized && sized.wordWrap === wordWrap && sized.text === ta.value) return;
    sizedRef.current = { text: ta.value, wordWrap };
    ta.style.height = "auto";
    ta.style.height = ta.scrollHeight + "px";

    if (!wordWrap) {
      // Shrink to 0 to measure true content width, then expand
      ta.style.width = "0";
      ta.style.width = ta.scrollWidth + "px";
    } else {
      ta.style.width = "";
    }
  }, [wordWrap]);

  // Sync textarea value when it changes
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (ta.value !== value) {
      const { selectionStart, selectionEnd } = ta;
      ta.value = value;
      ta.selectionStart = selectionStart;
      ta.selectionEnd = selectionEnd;
    }
  }, [value]);

  // Resize after the sync above: on mount, for a value from outside, and for an
  // edit. An edit arrives here in the same commit as its new `value`.
  useEffect(() => {
    autoResize();
  }, [value, edits, autoResize]);

  const updateCursorInfo = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const pos = ta.selectionStart;
    const textBefore = ta.value.slice(0, pos);
    const line = (textBefore.match(/\n/g) || []).length + 1;
    const lastNewline = textBefore.lastIndexOf("\n");
    const col = pos - lastNewline;
    const selLen = Math.abs(ta.selectionEnd - ta.selectionStart);
    setActiveLine(line);
    onCursorChangeRef.current?.({ line, col, selectionLength: selLen });
  }, []);

  const handleInput = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    // An edit (typing, paste, cut, drop, IME) arms Tab-indent for this focus
    // session.
    tabArmedRef.current = true;
    onChangeRef.current?.(ta.value);
    setEdits((n) => n + 1);
    updateCursorInfo();
  }, [updateCursorInfo]);

  const handleSelect = useCallback(() => {
    updateCursorInfo();
  }, [updateCursorInfo]);

  const handleScroll = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    setScrollTop(ta.scrollTop);
    setScrollLeft(ta.scrollLeft);
  }, []);

  const revealLine = useCallback(
    (line: number, column = 1, opts?: { focus?: boolean }) => {
      const ta = textareaRef.current;
      if (!ta) return;

      const offset = lineColumnToOffset(ta.value, line, column);
      if (opts?.focus) ta.focus();
      ta.selectionStart = ta.selectionEnd = offset;
      updateCursorInfo();

      // Scroll the editor's scroll container (the panel) so the target line is
      // centered. The textarea is auto-sized to fit its content, so the panel —
      // not the textarea — is what scrolls.
      const panel = ta.closest<HTMLElement>("[data-fancy-code-panel]");
      if (!panel) return;
      const cs = getComputedStyle(ta);
      const lineHeight = parseFloat(cs.lineHeight) || 19.5;
      const paddingTop = parseFloat(cs.paddingTop) || 0;
      const lineIndex = (ta.value.slice(0, offset).match(/\n/g) || []).length; // clamped (targetLine - 1)
      const textareaTopInPanel =
        ta.getBoundingClientRect().top - panel.getBoundingClientRect().top + panel.scrollTop;
      const lineTop = textareaTopInPanel + paddingTop + lineIndex * lineHeight;
      const target = lineTop - panel.clientHeight / 2 + lineHeight / 2;
      const maxScroll = panel.scrollHeight - panel.clientHeight;
      panel.scrollTop = Math.max(0, Math.min(target, maxScroll));
    },
    [updateCursorInfo],
  );

  const handleBlur = useCallback(() => {
    // Leaving the editor ends the focus session: the next Tab in moves on.
    tabArmedRef.current = false;
  }, []);

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (readOnly) {
        // The textarea's own `readOnly` attribute already refuses edits. Every
        // other key — Tab / Shift+Tab out, caret and navigation keys, copy —
        // must reach the browser, or focus can never leave (WCAG 2.1.2).
        return;
      }

      // Escape disarms Tab-indent, so the next Tab moves focus out.
      if (e.key === "Escape") {
        tabArmedRef.current = false;
        return;
      }

      // Tab only indents once the user has edited in this focus session.
      // Until then it moves focus like any other control (no keyboard trap).
      if (e.key === "Tab" && !tabArmedRef.current) return;

      // Tab key — insert spaces
      if (e.key === "Tab") {
        e.preventDefault();
        const ta = e.currentTarget;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const spaces = " ".repeat(tabSize);

        if (e.shiftKey) {
          // Dedent: remove leading spaces from selected lines
          const lines = ta.value.split("\n");
          const startLine = ta.value.slice(0, start).split("\n").length - 1;
          const endLine = ta.value.slice(0, end).split("\n").length - 1;
          let removed = 0;
          for (let i = startLine; i <= endLine; i++) {
            const match = lines[i].match(new RegExp(`^ {1,${tabSize}}`));
            if (match) {
              removed += match[0].length;
              lines[i] = lines[i].slice(match[0].length);
            }
          }
          const newValue = lines.join("\n");
          ta.value = newValue;
          ta.selectionStart = Math.max(0, start - (startLine === endLine ? removed : tabSize));
          ta.selectionEnd = Math.max(0, end - removed);
          onChangeRef.current?.(newValue);
        } else if (start !== end) {
          // Indent selected lines
          const lines = ta.value.split("\n");
          const startLine = ta.value.slice(0, start).split("\n").length - 1;
          const endLine = ta.value.slice(0, end).split("\n").length - 1;
          for (let i = startLine; i <= endLine; i++) {
            lines[i] = spaces + lines[i];
          }
          const newValue = lines.join("\n");
          ta.value = newValue;
          ta.selectionStart = start + tabSize;
          ta.selectionEnd = end + (endLine - startLine + 1) * tabSize;
          onChangeRef.current?.(newValue);
        } else {
          // Insert tab at cursor
          const before = ta.value.slice(0, start);
          const after = ta.value.slice(end);
          ta.value = before + spaces + after;
          ta.selectionStart = ta.selectionEnd = start + tabSize;
          onChangeRef.current?.(ta.value);
        }
        setEdits((n) => n + 1);
        updateCursorInfo();
        return;
      }

      // Enter — auto-indent
      if (e.key === "Enter") {
        e.preventDefault();
        tabArmedRef.current = true;
        const ta = e.currentTarget;
        const start = ta.selectionStart;
        const end = ta.selectionEnd;
        const before = ta.value.slice(0, start);
        const after = ta.value.slice(end);
        const currentLine = before.split("\n").pop() || "";
        const indent = currentLine.match(/^(\s*)/)?.[1] || "";

        // Extra indent after { or (
        const lastChar = before.trimEnd().slice(-1);
        const extraIndent = (lastChar === "{" || lastChar === "(") ? " ".repeat(tabSize) : "";

        const insertion = "\n" + indent + extraIndent;
        ta.value = before + insertion + after;
        ta.selectionStart = ta.selectionEnd = start + insertion.length;
        onChangeRef.current?.(ta.value);
        setEdits((n) => n + 1);
        updateCursorInfo();
        return;
      }
    },
    [readOnly, tabSize, updateCursorInfo],
  );

  return {
    textareaRef,
    value,
    highlightedHtml,
    lineCount,
    activeLine,
    themeColors,
    handleKeyDown,
    handleInput,
    handleBlur,
    handleScroll,
    handleSelect,
    revealLine,
    scrollTop,
    scrollLeft,
  };
}
