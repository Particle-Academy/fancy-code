import { useEffect, useLayoutEffect, useRef, useCallback, useState, useMemo, useSyncExternalStore, type RefObject } from "react";
import { getLanguage } from "../languages";
import { DARK_COLORS } from "@particle-academy/fancy-file-commons";
import { getTheme } from "../themes";
import { highlightCode } from "../engine/highlight";
import { lineColumnToOffset } from "../engine/position";
import { forgetUndone, noKeyEdits, pieceOf, rememberEdit, selectionAfter } from "../engine/key-edits";
import { replaceText } from "../engine/replace-text";
import { revealCaret } from "../engine/reveal-caret";
import { countLineBreaks, rowHeight, sizeUnwrapped, type SizedText } from "../engine/size-textarea";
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
  /**
   * The text has no colours, so the textarea shows its own text and
   * `highlightedHtml` is empty. Never on the server: its HTML has no textarea text.
   */
  plain: boolean;
  lineCount: number;
  activeLine: number;
  themeColors: ThemeColors;
  handleKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  /** Give it the event: undo and redo need it to put the selection back. */
  handleInput: (e?: { nativeEvent: Event }) => void;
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

const noSubscription = () => () => {};

/** Where the line that holds `offset` starts. */
const lineStart = (text: string, offset: number) => (offset === 0 ? 0 : text.lastIndexOf("\n", offset - 1) + 1);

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

  const onClient = useSyncExternalStore(noSubscription, () => true, () => false);
  const plain = !tokenizer && onClient;

  // Generate highlighted HTML
  const highlightedHtml = useMemo(() => {
    if (plain) return "";
    if (!tokenizer) {
      // No tokenizer — just escape HTML
      return value
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
    }
    const tokens = tokenizer(value);
    return highlightCode(value, tokens, themeColors);
  }, [value, plain, tokenizer, themeColors]);

  const lineCount = useMemo(() => countLineBreaks(value) + 1, [value]);

  // The text and wrap mode the textarea was last sized for. Sizing makes the
  // browser lay out the whole text, so each edit does it once.
  const sizedRef = useRef<(SizedText & { wordWrap: boolean }) | null>(null);

  // The edits our own keys made, and the text the browser's next undo starts from.
  const keyEditsRef = useRef(noKeyEdits());
  const textRef = useRef(value);

  // Auto-resize textarea to match content so caret is always visible
  const autoResize = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const sized = sizedRef.current;
    if (sized && sized.wordWrap === wordWrap && sized.text === ta.value) return;
    if (!wordWrap) {
      sizedRef.current = { ...sizeUnwrapped(ta, sized && !sized.wordWrap ? sized : null), wordWrap };
      return;
    }
    sizedRef.current = { text: ta.value, font: "", wordWrap };
    ta.style.width = "";
    ta.removeAttribute("rows");
    ta.style.height = "auto";
    ta.style.height = ta.scrollHeight + "px";
  }, [wordWrap]);

  // Sync textarea value when it changes. Before paint: without colours the
  // textarea is the only place the text shows.
  useLayoutEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    if (ta.value !== value) {
      const { selectionStart, selectionEnd } = ta;
      ta.value = value;
      keyEditsRef.current = noKeyEdits(); // the browser's undo is gone too
      ta.selectionStart = selectionStart;
      ta.selectionEnd = selectionEnd;
    }
    textRef.current = value;
  }, [value]);

  // Resize after the sync above: on mount and for a value from outside. An edit
  // was already sized inside its own event, before the browser scrolls to the
  // caret: sized later, the view jumps.
  useLayoutEffect(() => {
    autoResize();
  }, [value, autoResize]);

  const updateCursorInfo = useCallback(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    const pos = ta.selectionStart;
    const line = countLineBreaks(ta.value, pos) + 1;
    const col = pos - lineStart(ta.value, pos) + 1;
    const selLen = Math.abs(ta.selectionEnd - ta.selectionStart);
    setActiveLine(line);
    onCursorChangeRef.current?.({ line, col, selectionLength: selLen });
  }, []);

  const handleInput = useCallback((e?: { nativeEvent: Event }) => {
    const ta = textareaRef.current;
    if (!ta) return;
    // An edit (typing, paste, cut, drop, IME) arms Tab-indent for this focus
    // session.
    tabArmedRef.current = true;
    autoResize();
    // Reported by `edit`, once the caret is where it belongs.
    if (editingRef.current) return;
    const text = ta.value;
    const step = (e?.nativeEvent as InputEvent | undefined)?.inputType;
    if (step === "historyUndo" || step === "historyRedo") {
      const selection = selectionAfter(keyEditsRef.current, step, textRef.current, text);
      if (selection) ta.setSelectionRange(...selection);
    } else {
      forgetUndone(keyEditsRef.current);
    }
    textRef.current = text;
    onChangeRef.current?.(text);
    updateCursorInfo();
  }, [autoResize, updateCursorInfo]);

  /** One edit made by a key of ours: replace `start` to `end`, then select. */
  const editingRef = useRef(false);
  const edit = useCallback(
    (ta: HTMLTextAreaElement, start: number, end: number, text: string, selectFrom: number, selectTo: number) => {
      rememberEdit(keyEditsRef.current, {
        start,
        removed: pieceOf(ta.value, start, end),
        inserted: pieceOf(text),
        before: [ta.selectionStart, ta.selectionEnd],
        after: [selectFrom, selectTo],
      });
      editingRef.current = true;
      try {
        replaceText(ta, start, end, text);
      } finally {
        editingRef.current = false;
      }
      ta.setSelectionRange(selectFrom, selectTo);
      textRef.current = ta.value;
      onChangeRef.current?.(textRef.current);
      autoResize();
      if (ta.selectionStart === ta.selectionEnd) revealCaret(ta, wordWrap);
      updateCursorInfo();
    },
    [autoResize, updateCursorInfo, wordWrap],
  );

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
      const lineHeight = rowHeight(ta) || 19.5;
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
        const { value: text, selectionStart: start, selectionEnd: end } = ta;
        const spaces = " ".repeat(tabSize);

        if (!e.shiftKey && start === end) {
          edit(ta, start, end, spaces, start + tabSize, start + tabSize);
          return;
        }

        // Whole lines, from the one the selection starts in to the one it ends in.
        const from = lineStart(text, start);
        const lineEnd = text.indexOf("\n", end);
        const to = lineEnd === -1 ? text.length : lineEnd;
        const lines = text.slice(from, to).split("\n");
        if (e.shiftKey) {
          // Dedent: remove leading spaces from selected lines
          const leading = new RegExp(`^ {1,${tabSize}}`);
          const cuts = lines.map((line) => line.match(leading)?.[0].length ?? 0);
          const cut = cuts.reduce((sum, n) => sum + n, 0);
          const dedented = lines.map((line, i) => line.slice(cuts[i])).join("\n");
          // The caret stays on its own line.
          const lastLine = from + dedented.lastIndexOf("\n") + 1;
          edit(ta, from, cut ? to : from, cut ? dedented : "", Math.max(from, start - cuts[0]), Math.max(lastLine, end - cut));
        } else {
          // Indent selected lines
          const indented = lines.map((line) => spaces + line).join("\n");
          edit(ta, from, to, indented, start + tabSize, end + lines.length * tabSize);
        }
        return;
      }

      // Enter — auto-indent
      if (e.key === "Enter") {
        e.preventDefault();
        tabArmedRef.current = true;
        const ta = e.currentTarget;
        const { value: text, selectionStart: start, selectionEnd: end } = ta;
        const currentLine = text.slice(lineStart(text, start), start);
        const indent = currentLine.match(/^(\s*)/)?.[1] || "";

        // Extra indent after { or (
        const extraIndent = /[{(]/.test(text.slice(0, start).trimEnd().slice(-1)) ? " ".repeat(tabSize) : "";

        const insertion = "\n" + indent + extraIndent;
        edit(ta, start, end, insertion, start + insertion.length, start + insertion.length);
        return;
      }
    },
    [readOnly, tabSize, edit],
  );

  return {
    textareaRef,
    value,
    highlightedHtml,
    plain,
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
