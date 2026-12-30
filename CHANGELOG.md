# Changelog

All notable changes to `@particle-academy/fancy-code` are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

> **Pre-1.0:** breaking changes land in MINOR releases. Until 1.0 the minor
> number is not a compatibility promise — read the entry, not the version.

> This file starts here. Earlier releases predate it and were never written up;
> `git log` is the record for those. It is not backfilled rather than
> guessed-at, because a changelog that invents its own history is worse than one
> that admits where it begins.

## [Unreleased]

## [0.18.8] - 2026-12-29

### Changed

- Docs: how to make a long text file scroll inside `FileViewer`. Give it a height
  or a `maxHeight`; without one it is as tall as its text.
- Requires `@particle-academy/fancy-file-commons` 0.5.1 or later (was 0.4).
  Change marks on a long file are much faster from that version on, and an older
  lockfile could stay on 0.5.0. Nothing to do.

## [0.18.7] - 2026-12-29

### Fixed

- Line numbers were missing far down in a long file, from about line 100,000 on
  (the exact line depends on the height of the panel). The lines in view were
  worked out from a height rounded to a whole pixel. The coloured text of such a
  file could be missing in the same way. Line numbers since 0.18.3, coloured
  text since 0.18.1.
- With the page zoomed to a step such as 90% or 110%, line numbers, highlighted
  lines and coloured text drifted away from the text you type in: by half a row
  at line 1,000 and by 29 rows at line 50,000. They now use the row height the
  browser really draws with, and so does scrolling to a line. Without word wrap
  only. Nothing to change in an app.
  - Known limit: in WebKit (Safari), zoomed, the text field itself places rows
    unevenly somewhere past 20,000 lines, so line numbers still drift there. At
    100% they are right.

## [0.18.6] - 2026-12-29

### Fixed

- **Many Enters or Tabs in a large file no longer fill the memory.** Since 0.18.5
  the editor could keep a copy of the whole text for each of the last hundred: up
  to 100 MB for a 1 MB file. It now keeps no text for them. Nothing to do.

## [0.18.5] - 2026-12-29

### Fixed

- **Undo and redo put your selection back after Enter, Tab and Shift+Tab.** After
  undoing Shift+Tab the whole line was selected, so the next key typed over it.
  Undo now gives back the cursor or selection from before the key, and redo the one
  from after it. Nothing to do.

## [0.18.4] - 2026-12-29

### Fixed

- **The view follows the cursor after Enter and Tab.** At the end of a file, or on
  the last row in view, Enter put the cursor below what was shown, and it came back
  only when a letter was typed. The same for Tab at the end of a long line. Now both
  scroll it into view, in the editor and in the page around it. Nothing to do.

## [0.18.3] - 2026-12-29

### Fixed

- **Undo works after Enter, Tab and Shift+Tab.** Each of them replaced the whole
  text, which threw away the browser's undo: Ctrl+Z could not go back past the last
  one. They now change only the characters they touch. Nothing to do.
- **Typing in a very large file is faster.** Without word wrap the height comes
  from the number of lines, the width is measured again only when an edit may have
  shortened the widest line, and only the line numbers in view are drawn. In 1 MB
  of plain text a key went from 63 ms to 36 ms on our machine, Enter from 354 ms to
  81 ms and opening the file from 0.84 s to 0.28 s. At 8 MB a key went from 416 ms to
  304 ms and Enter from 3.2 s to 0.75 s. **If a test
  or script reads `[data-fancy-code-gutter-line]`:** a long file does not have every
  number there any more.
- **A text without colours is drawn once.** With a language that has no colours, such
  as `plaintext`, the `textarea` shows its own text and `pre code` stays empty, also
  with word wrap. There, a key in 1 MB went from 265 ms to 126 ms. It looks the same as long as you import the package's `styles.css`,
  as the README says. **If a test or script reads the text from `pre code`:** read the
  `textarea`, or `getValue()`.
- Shift+Tab with the caret at the start of an indented line keeps the caret on that
  line. It moved to the line above.

## [0.18.2] - 2026-12-28

### Fixed

- **The view no longer jumps when a script puts a long text in the editor.** In
  0.18.1 it could move by many lines. The textarea is again resized inside the
  edit's own event, as before 0.18.1, and still only once per edit. Nothing to do.

## [0.18.1] - 2026-12-28

### Fixed

- **Typing in a large file is fast.** The editor measured and redrew the whole
  text at every key. It now measures once per edit and, without word wrap, draws
  only the coloured lines in view and some around them. A key in 200 KB of
  TypeScript went from 0.61 s to 0.07 s on our machine, and opening the file from
  0.85 s to 0.30 s. With word wrap all lines are still drawn, and a key takes
  about 40% less time. **If a test or script reads the text from `pre code`:** a
  long file is not all there any more. Read the `textarea`, or `getValue()`.
  The `textarea` holds the whole text, also with `readOnly` and in `FileViewer`, so
  the browser's search, a screen reader and an agent still reach the lines out of
  view.

## [0.18.0] - 2026-12-25

### Changed

- **Colours read the kit-wide `--fancy-*` tokens.** The toolbar, status bar, scrollbar and the `MarkdownEditor` preview now read react-fancy's semantic roles (`--fancy-surface`, `--fancy-text-muted`, ...) or its `--fancy-p-*` primitives, and fall back to the exact colour they painted before. Editor themes and the diff bars are not tokens and stay as they are. **What you have to do:** normally nothing. With no token set, the only colours that change are the ones listed under Fixed. If your app already sets `--fancy-*` tokens for react-fancy, this package now follows them too, so look at it once after upgrading.
- An unregistered `theme` name now draws with `DARK_COLORS` from fancy-file-commons, the palette the built-in `dark` theme uses, instead of a second copy of the same colours. Nothing renders differently.
- **CI: the lab-certificate gate verifies against the lab's rotated key list.**
  The lab's first signing key is retired: certificates it already issued still
  verify, and nothing new it signs ever can. Consumers do nothing.
- CI: re-pin org third-party allowlist to 2614224

### Fixed

- **The file viewer's "Opening" message is readable in dark mode.** With no `--fancy-text-muted-dark` set, it was zinc-500 (3.7:1 on zinc-900); it is now zinc-400 (6.7:1), react-fancy's own value for that token. Nothing to do.

## [0.17.2] - 2026-11-16

### Fixed

- **A text file fills a sized `<FileViewer>`.** Give FileViewer a height (a
  `style`, or a class) and the code editor now fills it, gutter and background
  included, the way an image, PDF or video already did. Before, the editor
  stopped after the file's last line and the rest of the box showed whatever was
  behind it. An unsized FileViewer still sizes to its content, and
  `minHeight` / `maxHeight` behave as before. Nothing to do.

### Changed

- Rebranded the display name to Fancy Dev Kit (README and package description). Package names, the npm scope, URLs and the `fancy-ui` MCP id are unchanged.
- **Docs:** `AGENTS.md` added: the guide to using this package (install, its entries on the Fancy MCP catalog server, API essentials, traps), and it ships in the package. `CONTRIBUTING.md` added for the contributor notes, with `CLAUDE.md` as a symlink to it. The README points to the MCP server and to `AGENTS.md`. No code changed; nothing to do.

## [0.17.1] - 2026-11-14

### Fixed

- **A soft-wrapped line keeps one gutter number in `<CodeEditor wordWrap>`.**
  The gutter drew one fixed-height row per line while the textarea wrapped a
  long line over several rows, so each number below a long line sat beside the
  wrong row, and the drift grew with every wrapped line. The panel now measures
  how many rows each line takes, using a hidden, unselectable copy of the text
  laid out like the textarea. A wrapped line gets one number, its continuation
  rows stay blank, and the numbers below it match the real lines. It re-measures
  when the text changes, when the pane is resized, and when
  `toggleWordWrap()` from `useCodeEditor()` turns wrap on or off. `highlightLines`
  bands follow the same rows. The wrap is still soft, so copying a wrapped line
  adds no newline. Consumers do nothing. Gutter rows also gain a
  `data-fancy-code-gutter-line` handle, and the gutter gains
  `data-fancy-code-gutter`.

## [0.17.0] - 2026-11-13

### Changed

- **Releases need a lab-run certificate.** `publish.yml` gains a read-only
  `lab-certificate` job that every publishing job needs: a tag is published only
  when the fancy-labs lab has certified that exact version and commit. Consumers
  do nothing; this changes how releases are cut, not what the package does.

### Fixed

- **The editing textarea of `CodeEditor`, `FileViewer` and `MarkdownEditor`
  shows a focus ring.** It was `outline-none` with nothing in its place, so a
  keyboard user could not see where focus was. It now carries the kit ring
  (`focus-visible:ring-2 ring-inset`, `--fancy-focus` / `--fancy-focus-dark`) on
  the textarea itself. Consumers do nothing.
- **`FileViewer` (and any `readOnly` editor) no longer traps keyboard focus.**
  Its key handler called `preventDefault` on every key except copy and
  select-all, Tab included, so focus could never leave and the caret could not
  move. Read-only now intercepts nothing; the textarea's `readOnly` attribute
  already refuses edits.
- **Editable `CodeEditor` and `MarkdownEditor` no longer trap keyboard focus
  (WCAG 2.1.2).** Tab always inserted indentation, so tabbing in meant never
  tabbing out. Tab / Shift+Tab now indent and dedent only once you have edited
  in the current focus session (typed, pasted, pressed Enter); until then Tab
  moves focus on. Escape disarms, so the next Tab leaves; blur disarms too.
  **Behaviour change:** a Tab pressed straight after focusing the editor, with
  no edit yet, now moves focus instead of indenting. Nothing to do unless you
  relied on that; type first, and Tab indents as before.
- **`CodeEditor`, `FileViewer` and `MarkdownEditor` can be named, and are named
  by default** (axe `label`, critical, lab run 601, K28). The `<textarea>` a
  person types into had no accessible name and none of the three accepted one.
  Each now takes `aria-label`, `aria-labelledby` and `aria-describedby`, and
  puts them on that textarea, not on a wrapper. Defaults: "Code editor",
  the `filename` (else "File contents") for `FileViewer`, and "Markdown
  editor". A `aria-labelledby` wins and suppresses the default label. Nothing
  to do on upgrade; pass a name that says what the field is for, where you can.

## [0.16.0] - 2026-11-02

### Added

- **Shell and dotenv highlighting.** `language="shell"` (aliases `sh`, `bash`, `zsh`) and `language="dotenv"` (alias `env`) are registered built-ins, and `FileViewer` now highlights `.sh` / `.bash` / `.zsh` files, shell rc files and `.env` / `.env.*` files, which it showed as plain text before.

### Changed

- **The tokenizers now come from `@particle-academy/fancy-file-commons`.** fancy-code's own copies of the JavaScript/TypeScript, PHP, Python, Go and Markdown grammars moved there unchanged (react-fancy's `CodeBlock` and `CodeView` now use the same ones), and fancy-code registers the shared functions. Highlighting is identical. `tokenizeMarkdown` is still exported from this package.
- **The `@particle-academy/fancy-file-commons` range floor rose from `>=0.2` to `>=0.4`** (still `<2.0`): 0.4 is the first release that ships these grammars. npm installs it for you. **Consumer action:** none.

### Fixed

- **PHP with an unterminated `<!--` before a `<?php` tag no longer shows text twice.** The fix is in fancy-file-commons' `highlightCode`, which now trims a token that overlaps the one before it.

## [0.15.1] - 2026-11-01

### Changed

- **The `@particle-academy/react-fancy` peer range now also accepts 6.x** (`>=5.49.0 <6.0.0` to `>=5.49.0 <7.0.0`). react-fancy 6.0.0 makes `Button` default to `type="button"` instead of submitting an enclosing form (Change Council CC-fancy-0003). Audited for that: it renders no react-fancy `Button` and no form. No `Button` needed `type="submit"` and no `PromptInput` is used, so the package behaves the same on 5 and 6. The devDependency moved to `^6.0.0`, so this package's own suite, typecheck and build now run against 6. Widening only adds candidates, so the react-fancy you already have still resolves. **Consumer action:** none on react-fancy 5; on react-fancy 6 it works as-is.

## [0.15.0] - 2026-10-19

### Added

- **Office files open in the kit's own viewers.** `registerOfficeViewer(kind,
  View, { read })` wires a viewer for `pptx`, `xlsx` or `docx` into
  `FileViewer`, one line per format at app start:

  ```ts
  registerOfficeViewer("pptx", DeckFileView, { read: (b) => new PptxReader().read(b) });
  ```

  `DeckFileView` ships in fancy-slides and `WorkbookFileView` in fancy-sheets.
  The viewer gets the file's contents in this order: the new `document` prop,
  the contents the app's server already read (preferred); else the file at
  `src`, read in the browser by the registered `read`; else the download card
  as before. A file the reader cannot open shows the reason beside the
  download. A registry rather than an import so fancy-code never depends on the
  slide or sheet packages, and an app with neither cannot fail to build on them.
  **Nothing to do** unless you want Office previews: unregistered formats behave
  exactly as in 0.14.

## [0.14.0] - 2026-10-19

### Changed

- **Images and PDFs in `FileViewer` sit in the `FauxClient` frame**, like
  documents: an image gets the frame's zoom bar (driving its own pan/zoom) and
  full screen; a PDF gets full screen, with zoom left to the browser's PDF
  toolbar, and its file name in the address bar. Revealed on hover.
  **What to do:** nothing to keep the new look. To turn it off, pass
  `mediaProps={{ imageProps: { frame: false } }}` (or `pdfProps`).
- **Requires react-fancy 5.49.0 or later** (peer `>=5.49.0 <6.0.0`).

## [0.13.0] - 2026-10-19

### Added

- **Documents render as a reader sees them.** `FileViewer` shows Markdown, HTML
  and plain text through react-fancy's `ContentRenderer`, sanitised (a file is
  untrusted), in the `FauxClient` frame every file viewer now carries: zoom and
  full screen, revealed on hover. Plain text keeps its paragraphs and line
  breaks and is escaped, so `*x*` stays asterisks. `view="source"` shows the
  source in the code editor instead, as do editing (`readOnly={false}`) and
  landing on a `line`. `frameProps` reaches the frame.
- **Office files are recognised.** `.docx`, `.xlsx` and `.pptx` (by extension
  or MIME type) resolve to `{ kind: "office", officeKind }`. They show
  MediaViewer's no-preview card with a download until their viewers are wired
  in. They used to be handed to the code editor as text.

### Changed

- **BREAKING:** a `.md`, `.html` or `.txt` file in `FileViewer` is rendered,
  not shown as source. **What to do:** to keep the source, pass
  `view="source"`. A viewer that lands on a `line` (a link into a file) already
  shows the source, so file links need nothing.
- **BREAKING (types):** `FileKind` gains `{ kind: "document"; format; language }`
  and `{ kind: "office"; officeKind }`. **What to do:** only if you `switch` on
  `resolveFileKind(...).kind` exhaustively: add the two cases, or a `default`.
  `notes.txt` now resolves to `document`, not `text`.
- The extension decides over a generic MIME type: a host that serves `app.ts`
  as `text/plain` still gets the code editor.
- **Requires react-fancy 5.48.1 or later** (peer `>=5.48.1 <6.0.0`, was
  `>=4.9.0`), for the frame and for the sanitiser that strips `<title>`.

## [0.12.1] - 2026-10-18

### Security

- **`<MarkdownEditor>`'s preview no longer renders a link or image whose URL
  can run script.** The preview is built as an HTML string and inserted with
  `innerHTML`, where React's `javascript:` guard does not apply. URLs were kept
  inside their attribute but their scheme was never checked, so
  `[x](javascript:...)` became a live script link in the preview, in the page's
  own origin. A link now needs a relative URL or `http`, `https`, `mailto` or
  `tel`; an image needs a relative URL, `http(s)`, or a raster
  `data:image/...`. Anything else renders as its text (a link) or its alt text
  (an image). The scheme is read the way a browser reads it: case-insensitive,
  with leading control characters and embedded tabs and newlines ignored.
  **Upgrade if any markdown you preview was written by someone else**, an agent
  included. Nothing else changes. Found while auditing the viewers fancy-labs
  uses to show agent-written documents.

## [0.12.0] - 2026-10-17

### Added

- **`<FileViewer line={42}>` lands on a line**: scrolled to the middle of the
  view, caret placed, and highlighted — on mount and again whenever `line`
  changes, so re-targeting an open file scrolls again. `column` places the caret
  within it. Text files only; it does not steal focus.

  Asked for by Genie 2, whose `openFileForUser(path, line)` now opens files in its
  own FileViewer panel. `CodeEditor` could already reveal a line (`cursorLine`);
  `FileViewer` never passed one through, and nothing marked the line on arrival.

- **`highlightLines` on `FileViewer` and `CodeEditor`** draws a full-width band
  behind each listed line and bolds its gutter number. `FileViewer` highlights
  `[line]` by default; pass a range or several hits to override, or `[]` to land
  without a highlight. Lines outside the document are ignored. Measured in a real
  browser: the band lines up with the gutter row to the pixel. Sized for
  unwrapped lines, as the gutter is.

  Handle: `data-fancy-code-highlight-line={n}`.

**What you must DO: nothing.** Both props are optional; without them the viewer
renders exactly as before.

### Fixed

- **`CHANGELOG.md` is now in the published tarball.** `files` did not whitelist it, so npm never shipped it — and this package puts breaking changes in MINOR releases and tells you in the README to read the entry before taking one. The instruction existed for the author, who has the file, and not for the consumer, who is the only one being instructed. Nothing for you to do; the file simply arrives from this release on.

### Security

- `source-map-js` is pinned forward to `^1.2.2` via `overrides`. Versions up to
  1.2.1 allow an event-loop denial of service through indexed source-map section
  offsets, and it arrives here transitively through the build toolchain.
  **Nothing for a consumer to do, and no runtime change**: an npm package does
  not ship a lockfile, so this governs builds OF this repo, not anything
  installed FROM it. Recorded rather than left silent because the override it
  sits beside — `shell-quote` `^1.9.0`, added for an earlier advisory — was
  carried with no note of why, and had drifted back inside the vulnerable range
  before anyone looked.

## [0.11.0] — 2026-08-14

### Changed

- **The `MarkdownEditor` preview now renders through react-fancy's `<ContentRenderer format="markdown">`** — a full CommonMark + GFM parse — instead of the small built-in renderer.

  Reported by a consumer reviewing documents through this surface, and measured before changing anything: a GFM table collapsed into a single run-on `<p>` (no table support at all), a hard-wrapped blockquote became one `<blockquote>` per source line, and a wrapped list item's continuation escaped the `<ul>` to become a `<p>`. On a document hard-wrapped at ~95 characters that degrades *everything*, and reads as though the author wrote it badly. Their most important block — a claim/evidence/status table — was the worst rendered.

  The fix adds **no dependency**. `marked` was already in this tree as a runtime dependency of react-fancy, which fancy-code already requires, so the built-in renderer was a second, weaker markdown implementation sitting next to a complete one. Output is sanitised by default, as before.

  **What you must do:** nothing to install, and nothing if you already pass `renderPreview` — that still wins and is still injected as-is. If you style the preview, note the rendered HTML is now marked's output: real `<table>`/`<thead>`/`<td>`, one `<blockquote>` per quote, and `<p>` inside `<blockquote>`. Selectors written against the old flattened markup may need updating.

  `renderMarkdown` is unchanged and still exported for direct use; it is simply no longer the preview default.

### Fixed

- **`maxHeight` now constrains the preview pane.** It was passed only to the editor, so a long document rendered at full height instead of scrolling. The preview gets `maxHeight` + `overflow-y: auto` when the prop is set.

## [0.10.0] — 2026-08-07

### Changed

- **BREAKING — Node 22 is now declared as the floor.** `engines.node` is `>=22`, where this package previously declared **nothing at all**.

  Declaring nothing was not the same as supporting old Node: a consumer on 18 installed cleanly and found out at runtime.

  **What you must do:** on Node 22 or newer, nothing. Note npm only *warns* on an `engines` mismatch while **pnpm fails the install**, so this surfaces differently depending on your package manager. Node 18 is end-of-life and 20 is maintenance-only.

- **BREAKING — React 18 is no longer supported.** `peerDependencies.react` / `react-dom` are now `^19.0.0`.

  **What you must do:** on React 19, nothing. On React 18, stay on the previous release, or upgrade your app to 19 first.

  React 18 support was a claim nothing tested — every build and test in this package ran against 19, so the 18 half of the old range was never executed. An untested compatibility claim is worse than an absent one, because it reads as support.

### Why

These are the kit 0.5 platform floors, applied across every package at once so a consumer never has to resolve a mix. **No API changed, nothing was removed, nothing was renamed** — only what the package requires.

## [0.9.1] — 2026-07-28

### Fixed

- **`CodeEditorPanel` crashed when the editor engine arrived after first
  render.** `if (!engine) return null` sat above the `useMemo` that builds the
  gutter, so a render without an engine ran zero hooks and the next ran one —
  React desyncs on the changed count and throws from inside itself.
  `_engineReturn` is typed `| null` and starts null, so any host rendering the
  panel before the engine settles hit this.

  **No action needed** — the fix is internal and the API is unchanged.

### Added

- `jsdom` as a devDependency, and the first component test in this package.
  There was previously no way to render a component in a test here at all, which
  is precisely how the bug above shipped.

### Changed

- Widened the `@particle-academy/fancy-file-commons` requirement from `^0.2.0` to
  `>=0.2 <2.0`, so a sibling minor release is an upgrade and not a resolver
  conflict. **No action needed** — widening a range only adds candidates; the
  version you have today still resolves.

  A caret on a `0.x` range locks the MINOR, so this pinned a sibling at
  whatever it happened to be on the day it was written, and each sibling
  release then read as a conflict to the resolver rather than an upgrade.
  Nothing here was using an API the newer minors removed — the range was the
  whole problem.
