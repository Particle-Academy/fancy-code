/** A run of whole lines of highlighted HTML. */
export interface HtmlBlock {
  html: string;
  /** How many lines it draws. */
  lines: number;
}

/**
 * Split highlighted HTML into blocks of whole lines, each at least `size` lines
 * tall except the last. A block never ends inside a `<span>`, so a comment that
 * runs over many lines stays in one block. Joining the blocks gives the input.
 *
 * The editor draws each block on its own: typing replaces the one block that
 * changed, and the browser skips laying out the blocks out of view.
 */
export function splitHtmlBlocks(html: string, size = 50): HtmlBlock[] {
  const blocks: HtmlBlock[] = [];
  let from = 0;
  let lines = 0;
  let depth = 0;
  // Text is escaped, so a `<` here is always a real tag.
  const mark = /\n|<(\/?)/g;
  for (let m = mark.exec(html); m; m = mark.exec(html)) {
    if (m[0] !== "\n") {
      depth += m[1] ? -1 : 1;
      continue;
    }
    lines++;
    if (depth === 0 && lines >= size) {
      blocks.push({ html: html.slice(from, m.index + 1), lines });
      from = m.index + 1;
      lines = 0;
    }
  }
  if (from < html.length) blocks.push({ html: html.slice(from), lines: lines + (html.endsWith("\n") ? 0 : 1) });
  return blocks;
}
