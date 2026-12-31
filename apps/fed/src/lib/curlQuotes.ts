// Straight double quotes set as “ and ” when the text is DRAWN (ADR-0008, *Self-hosted type pairing*).
//
// In Space Grotesk 400 the straight `"` has the outline of `”`, so an opening quote reads as a closing
// one. The source is never edited: authors keep typing `"`, and the copy-as-markdown payload reads that
// source. Single quotes and apostrophes stay as they are.

/**
 * `null` stands for content that is not ours to change but still counts as a neighbour: inline code, an
 * image. It is one opaque character, so a quote beside it is placed like a quote beside a word.
 */
export type Piece = string | null;

/** After one of these (or at the start) a quote can open. */
const OPENS_AFTER = /[\s([{/\-–—“‘]/;
/** Only punctuation, then a space or the end: nothing is left for the quote to open. */
const NOTHING_TO_OPEN = /^[.,;:!?)\]}]*(\s|$)/;

/** Curls the quotes of one run of text, given in pieces, so a quote sees across them. */
export function curlRun(pieces: Piece[]): Piece[] {
  const chars = pieces.map((piece) => piece ?? 'x').join('').split('');
  for (let i = 0; i < chars.length; i += 1) {
    if (chars[i] !== '"') continue;
    const before = chars[i - 1];
    // `before` is already curled, so `""` and `("` resolve from left to right.
    const opens =
      before === undefined ||
      /\s/.test(before) ||
      (OPENS_AFTER.test(before) && !NOTHING_TO_OPEN.test(chars.slice(i + 1).join('')));
    chars[i] = opens ? '“' : '”';
  }
  const curled = chars.join('');
  let at = 0;
  return pieces.map((piece) => {
    const length = piece === null ? 1 : piece.length;
    at += length;
    return piece === null ? null : curled.slice(at - length, at);
  });
}

export const curlQuotes = (text: string): string => curlRun([text])[0] as string;

/** The part of a hast node this plugin reads. */
interface Node {
  type: string;
  tagName?: string;
  value?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

// One run over the whole tree: the parser puts a line break between blocks, so a quote at the start of a
// block (and after a hard break) sees a space behind it and never the text of the block before.
function curlTree(root: Node): void {
  // `null` entries are opaque, the others are the text nodes to rewrite.
  const run: (Node | null)[] = [];

  const visit = (node: Node) => {
    if (node.type === 'text') {
      run.push(node);
      return;
    }
    const tag = node.tagName;
    // Code, inline or fenced (mermaid and venn included), is left alone whole.
    if (tag === 'pre' || tag === 'code') {
      run.push(null);
      return;
    }
    if (tag === 'img') {
      // The title is the drawn caption of a photograph. `alt` and `src` are not drawn text.
      const title = node.properties?.title;
      if (typeof title === 'string') node.properties!.title = curlQuotes(title);
      run.push(null);
      return;
    }
    node.children?.forEach(visit);
  };

  visit(root);

  const curled = curlRun(run.map((node) => node?.value ?? null));
  run.forEach((node, i) => {
    if (node) node.value = curled[i] as string;
  });
}

/** The rehype plugin. It runs before the code highlighter. */
export function rehypeCurlQuotes() {
  return curlTree;
}
