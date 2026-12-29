import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { cn } from "@particle-academy/react-fancy";
import { useCodeEditor } from "./CodeEditor.context";
import {
  diffMarkColor,
  diffRemovedColor,
  gutterDiffMark,
  hasDeletedAtEnd,
} from "./diff-gutter";
import { splitHtmlBlocks } from "../../engine/html-blocks";
import { useDrawnLines } from "../../hooks/use-drawn-lines";
import type { CodeEditorPanelProps } from "./CodeEditor.types";

/** U+200B: gives the wrap probe one row of height and no width. */
const ZERO_WIDTH_SPACE = String.fromCharCode(0x200b);

export function CodeEditorPanel({ className }: CodeEditorPanelProps) {
  const {
    _engineReturn: engine,
    lineNumbers,
    wordWrap,
    readOnly,
    placeholder,
    _diffAnnotations: diffAnnotations,
    _maxHeight,
    _minHeight,
    _highlightLines: highlightLines,
    _aria: aria,
  } = useCodeEditor();

  // Soft-wrap rows per logical line. With `wordWrap` on, one logical line can
  // take several visual rows in the textarea, and the gutter has to give that
  // line ONE number followed by blank rows, or every number below it drifts
  // onto the wrong row. A textarea cannot report where its own text wraps, so a
  // hidden, zero-height copy of the text (`measureRef`), laid out exactly like
  // the textarea, is measured instead: one block per logical line, plus a probe
  // block that is one row tall by construction.
  //
  // `null` means "one row per line": wrap is off, or nothing was measurable.
  const measureRef = useRef<HTMLPreElement>(null);
  const [wrapRows, setWrapRows] = useState<number[] | null>(null);
  const hasEngine = engine != null;
  const value = engine?.value ?? "";
  const measureLines = useMemo(
    () => (wordWrap && hasEngine ? value.split("\n") : null),
    [wordWrap, hasEngine, value],
  );

  const measureWrap = useCallback(() => {
    const el = measureRef.current;
    let next: number[] | null = null;
    if (el && el.children.length > 1) {
      const rowPx = el.children[0].getBoundingClientRect().height;
      if (rowPx > 0) {
        next = [];
        for (let i = 1; i < el.children.length; i++) {
          const h = el.children[i].getBoundingClientRect().height;
          next.push(Math.max(1, Math.round(h / rowPx)));
        }
      }
    }
    setWrapRows((prev) => {
      if (prev === next) return prev;
      if (prev && next && prev.length === next.length && prev.every((r, i) => r === next![i])) {
        return prev;
      }
      return next;
    });
  }, []);

  // Before paint, so the gutter never shows the drifted numbering for a frame.
  useLayoutEffect(() => {
    measureWrap();
  }, [measureWrap, measureLines]);

  // Width changes (a resized pane, a late web font) re-wrap the text without
  // changing it; the measuring copy's box changes with them.
  const measuring = measureLines != null;
  useEffect(() => {
    const el = measureRef.current;
    if (!el || !measuring || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measureWrap());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measureWrap, measuring]);

  // Rows only count when they describe the text on screen right now.
  const lineCountNow = engine?.lineCount ?? -1;
  const rows = wordWrap && wrapRows && wrapRows.length === lineCountNow ? wrapRows : null;

  // Without wrap line `n` starts at `n` rows, so only what is in view is drawn:
  // the coloured text and the line numbers.
  const codeRef = useRef<HTMLElement>(null);
  const aboveRef = useRef<HTMLSpanElement>(null);
  const belowRef = useRef<HTMLSpanElement>(null);
  const drawn = useDrawnLines(codeRef, aboveRef, belowRef, hasEngine && !wordWrap);

  // This `useMemo` MUST run before the `!engine` guard below it.
  //
  // The guard used to come first, so a render without an engine ran ZERO hooks
  // and the next one ran one. React compares hook counts between renders, so
  // that transition desyncs the hook order and throws from deep inside React,
  // naming none of this code. `_engineReturn` is typed `| null` and starts null,
  // so the transition is real rather than theoretical.
  //
  // Its inputs are read off the engine one by one: the engine object is new on
  // every render, and depending on it rebuilt every row at every render.
  const gutterColors = engine?.themeColors;
  const gutterLines = engine?.lineCount ?? 0;
  const gutterActive = engine?.activeLine ?? 0;
  const firstNumber = drawn ? Math.min(drawn.from, gutterLines) + 1 : 1;
  const lastNumber = drawn ? Math.min(drawn.to, gutterLines) : gutterLines;
  const lineNumberElements = useMemo(() => {
    if (!gutterColors || !lineNumbers) return null;
    const themeColors = gutterColors;
    const lineCount = gutterLines;
    const activeLine = gutterActive;
    const removed = diffRemovedColor(themeColors);
    const highlighted = new Set(highlightLines ?? []);
    const lines = [];
    for (let i = firstNumber; i <= lastNumber; i++) {
      const mark = gutterDiffMark(diffAnnotations, i);
      // A soft-wrapped line is one gutter row as tall as all its visual rows:
      // the number sits on the first, the continuation rows stay blank.
      const span = rows?.[i - 1] ?? 1;
      lines.push(
        <div
          key={i}
          data-fancy-code-gutter-line={i}
          data-wrap-rows={span > 1 ? span : undefined}
          data-diff={mark?.type}
          data-diff-deleted-above={mark?.deletedAbove ? "" : undefined}
          style={{
            position: "relative",
            height: span > 1 ? `${span * 1.5}em` : undefined,
            color: i === activeLine || highlighted.has(i) ? themeColors.foreground : themeColors.gutterForeground,
            backgroundColor: i === activeLine ? themeColors.activeLineBackground : undefined,
            fontWeight: highlighted.has(i) ? 600 : undefined,
          }}
          className="pr-3 text-right text-[13px] leading-[1.5] select-none"
        >
          {/* Change bar — VS Code convention: green added, blue modified. */}
          {mark?.type && (
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                left: 0,
                top: 0,
                bottom: 0,
                width: 3,
                borderRadius: 2,
                backgroundColor: diffMarkColor(mark.type, themeColors),
              }}
            />
          )}
          {/* Deletion wedge — lines were removed immediately above this one. */}
          {mark?.deletedAbove && (
            <span
              aria-hidden="true"
              style={{
                position: "absolute",
                left: 0,
                top: -4,
                width: 0,
                height: 0,
                borderLeft: `8px solid ${removed}`,
                borderTop: "4px solid transparent",
                borderBottom: "4px solid transparent",
              }}
            />
          )}
          {i}
          {/* Deletion at EOF — removed lines hang below the last line. */}
          {i === lineCount && hasDeletedAtEnd(diffAnnotations) && (
            <span
              aria-hidden="true"
              data-diff-deleted-at-end=""
              style={{
                position: "absolute",
                left: 0,
                bottom: -4,
                width: 0,
                height: 0,
                borderLeft: `8px solid ${removed}`,
                borderTop: "4px solid transparent",
                borderBottom: "4px solid transparent",
              }}
            />
          )}
        </div>,
      );
    }
    return lines;
  }, [gutterColors, gutterLines, gutterActive, firstNumber, lastNumber, lineNumbers, diffAnnotations, highlightLines, rows]);

  const html = engine?.highlightedHtml ?? "";
  const plain = engine?.plain ?? false;
  const blocks = useMemo(() => (plain ? [] : splitHtmlBlocks(html + "\n")), [plain, html]);

  // Every hook is above this line.
  if (!engine) return null;

  const {
    textareaRef,
    lineCount,
    activeLine,
    themeColors,
    handleKeyDown,
    handleInput,
    handleBlur,
    handleScroll,
    handleSelect,
    scrollTop,
    scrollLeft,
  } = engine;

  // Visual rows above logical line `n` (1-based).
  const rowsBefore = (n: number): number => {
    if (!rows) return n - 1;
    let total = 0;
    for (let i = 0; i < n - 1; i++) total += rows[i] ?? 1;
    return total;
  };

  const gutterWidth = lineNumbers ? `${Math.max(String(lineCount).length, 2) * 0.75 + 1.5}em` : "0";

  const containerStyle: React.CSSProperties = {
    backgroundColor: themeColors.background,
    color: themeColors.foreground,
    minHeight: _minHeight,
    maxHeight: _maxHeight,
  };

  // As tall as `n` rows are drawn. `em` is only right until rows are rounded.
  const tall = (n: number) => (drawn?.row ? `${n * drawn.row}px` : `${n * 1.5}em`);

  const isEmpty = textareaRef.current ? textareaRef.current.value.length === 0 : value.length === 0;

  let line = 0;
  let linesAbove = 0;
  let linesBelow = 0;
  const numbersAbove = firstNumber - 1;
  const numbersBelow = lineCount - Math.max(lastNumber, numbersAbove);
  if (plain && drawn) {
    // Nothing to draw, but the boxes still tell when other lines come into view.
    linesAbove = numbersAbove;
    linesBelow = numbersBelow;
  }
  const shownBlocks: React.ReactNode[] = [];
  blocks.forEach((block, i) => {
    const from = line;
    line += block.lines;
    if (drawn && line <= drawn.from) linesAbove += block.lines;
    else if (drawn && from >= drawn.to) linesBelow += block.lines;
    else shownBlocks.push(<span key={i} style={{ display: "block" }} dangerouslySetInnerHTML={{ __html: block.html }} />);
  });

  return (
    <div
      data-fancy-code-panel=""
      className={cn("relative overflow-auto", className)}
      style={containerStyle}
    >
      {/* Drawn lines come and go, so the browser must not pick one to hold on to:
          it would scroll after it when a long text is put in. */}
      <div className="flex min-h-full" style={{ overflowAnchor: "none" }}>
        {/* Line numbers gutter */}
        {lineNumbers && (
          <div
            data-fancy-code-gutter=""
            className="sticky left-0 z-10 shrink-0 pt-2.5 pb-2.5 pl-2"
            style={{
              backgroundColor: themeColors.gutterBackground,
              borderRight: `1px solid ${themeColors.gutterBorder}`,
              width: gutterWidth,
            }}
          >
            {numbersAbove > 0 && <div className="text-[13px]" style={{ height: tall(numbersAbove) }} />}
            {lineNumberElements}
            {numbersBelow > 0 && <div className="text-[13px]" style={{ height: tall(numbersBelow) }} />}
          </div>
        )}

        {/* Editor area */}
        <div className={cn("relative flex-1", wordWrap && "min-w-0")}>
          {/*
            Line bands — "here is the line you were sent to". Behind the code, and
            placed in em so they track the 13px / 1.5 line grid the gutter uses;
            0.625rem is the editor's top padding (p-2.5). With soft wrap a line
            starts below every visual row of the lines above it.
          */}
          {(highlightLines ?? [])
            .filter((n) => Number.isInteger(n) && n >= 1 && n <= lineCount)
            .map((n) => (
              <div
                key={`highlight-${n}`}
                data-fancy-code-highlight-line={n}
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 text-[13px] leading-[1.5]"
                style={{
                  top: `calc(0.625rem + ${tall(rowsBefore(n))})`,
                  height: tall(rows?.[n - 1] ?? 1),
                  backgroundColor: themeColors.selectionBackground,
                  opacity: 0.55,
                }}
              />
            ))}

          {/*
            Wrap measure — a hidden copy of the text, laid out like the textarea
            (same padding, font, pre-wrap), so the panel can learn how many
            visual rows each logical line takes. Zero height and clipped, so it
            adds no scroll area; invisible, aria-hidden and unselectable, so no
            one sees, hears or copies a second copy of the text. Child 0 is a
            one-row probe; child i is logical line i.
          */}
          {measureLines && (
            <pre
              ref={measureRef}
              data-fancy-code-wrap-measure=""
              aria-hidden="true"
              className="pointer-events-none invisible absolute inset-x-0 top-0 m-0 select-none overflow-hidden border-none p-2.5 text-[13px] leading-[1.5]"
              style={{
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: 0,
                margin: 0,
                padding: "0.625rem",
                overflow: "hidden",
                visibility: "hidden",
                pointerEvents: "none",
                userSelect: "none",
                whiteSpace: "pre-wrap",
                overflowWrap: "break-word",
              }}
            >
              <span style={{ display: "block" }}>{ZERO_WIDTH_SPACE}</span>
              {measureLines.map((line, i) => (
                <span key={i} style={{ display: "block" }}>
                  {line}
                </span>
              ))}
            </pre>
          )}

          {/* Highlighted code overlay */}
          <pre
            className="pointer-events-none absolute inset-0 m-0 overflow-hidden border-none p-2.5 text-[13px] leading-[1.5]"
            aria-hidden="true"
            style={{
              whiteSpace: wordWrap ? "pre-wrap" : "pre",
              overflowWrap: wordWrap ? "break-word" : "normal",
            }}
          >
            {/* In blocks of whole lines, so a key redraws one block and not the
                whole text. Without wrap only the blocks in view are drawn, and
                two empty boxes keep the room of the others. A text with no
                colours is not drawn here at all: the textarea shows it. */}
            <code ref={codeRef} style={{ display: "block" }}>
              <span ref={aboveRef} style={{ display: "block", height: tall(linesAbove) }} />
              {plain && drawn && (
                <span style={{ display: "block", height: tall(lineCount - linesAbove - linesBelow) }} />
              )}
              {shownBlocks}
              <span ref={belowRef} style={{ display: "block", height: tall(linesBelow) }} />
            </code>
          </pre>

          {/* Placeholder */}
          {placeholder && isEmpty && (
            <div
              className="pointer-events-none absolute left-0 top-0 p-2.5 text-[13px] leading-[1.5] opacity-40"
              style={{ color: themeColors.foreground }}
            >
              {placeholder}
            </div>
          )}

          {/* Actual textarea for input */}
          <textarea
            ref={textareaRef}
            // The name lands HERE, on the element a person types into.
            aria-label={aria?.["aria-label"]}
            aria-labelledby={aria?.["aria-labelledby"]}
            aria-describedby={aria?.["aria-describedby"]}
            // The focus ring sits on the textarea itself: it is the element that
            // holds focus, and a ring on a wrapper is invisible to a checker
            // (and to anyone who reads focus from the focused element).
            className={cn(
              "relative m-0 block resize-none border-none bg-transparent p-2.5 text-[13px] leading-[1.5]",
              !plain && "text-transparent",
              "focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--fancy-focus,var(--color-blue-500))] dark:focus-visible:ring-[color:var(--fancy-focus-dark,var(--color-blue-400))]",
              wordWrap ? "w-full" : "min-w-full",
            )}
            style={{
              caretColor: themeColors.cursorColor,
              color: plain ? themeColors.foreground : undefined,
              minHeight: _minHeight ? _minHeight - 40 : 80,
              overflow: "hidden",
              whiteSpace: wordWrap ? "pre-wrap" : "pre",
              overflowWrap: wordWrap ? "break-word" : "normal",
            }}
            spellCheck={false}
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            readOnly={readOnly}
            onKeyDown={handleKeyDown}
            onInput={handleInput}
            onBlur={handleBlur}
            onScroll={handleScroll}
            onSelect={handleSelect}
            onClick={handleSelect}
          />
        </div>
      </div>
    </div>
  );
}

CodeEditorPanel.displayName = "CodeEditorPanel";
