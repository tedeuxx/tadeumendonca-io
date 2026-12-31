import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { Markdown } from '../components/Markdown';
import { markdownPayload } from '../components/shareMarkdown';
import { renderAdrTitle } from '../content/adr-title';
import { adrRecords } from '../content/adrs';
import { diagramSources } from '../content/diagrams';
import { renderWithLocale } from '../test-utils';
import { curlQuotes, curlRun } from './curlQuotes';

const draw = (markdown: string) =>
  renderWithLocale(<Markdown>{markdown}</Markdown>, { locale: 'en' }).container;

describe('curlQuotes — a straight quote is set by its place', () => {
  it.each([
    ['at the start of a block', '"one" two', '“one” two'],
    ['after a space', 'say "one" now', 'say “one” now'],
    ['after a bracket', '("one") ["two"] {"three"}', '(“one”) [“two”] {“three”}'],
    ['after a slash', '"one"/"two"', '“one”/“two”'],
    ['after a dash', 'a—"one" b-"two" c–"three"', 'a—“one” b-“two” c–“three”'],
    ['closing after a dash', 'he said "wait—" and "no-".', 'he said “wait—” and “no-”.'],
    ['before punctuation inside', 'the ".env" file (".gitignore")', 'the “.env” file (“.gitignore”)'],
    ['around punctuation', '"one," she said: "two".', '“one,” she said: “two”.'],
    ['across a soft line break', '"one\ntwo"', '“one\ntwo”'],
  ])('%s', (_, source, drawn) => {
    expect(curlQuotes(source)).toBe(drawn);
  });

  it('leaves single quotes and apostrophes as they are', () => {
    expect(curlQuotes("it's 'one'")).toBe("it's 'one'");
  });

  it('treats opaque content as a word, and returns it as opaque', () => {
    expect(curlRun(['"', null, '" and ', null, '"'])).toEqual(['“', null, '” and ', null, '”']);
  });
});

describe('Markdown — quotes are set across the markup of a block', () => {
  it.each([
    ['at the start of each block', '# "one"\n\n"two"\n\n- "three"', '“one”\n“two”\n\n“three”'],
    ['inside bold and links', '**"one"** and ["two"](/library)', '“one” and “two”'],
    ['across emphasis', '"*one*" and *"two*" and "**three** four"', '“one” and “two” and “three four”'],
    ['beside and across a link', '"[one](/library)" and "a [two](/library)"', '“one” and “a two”'],
    ['beside and across inline code', '"`one`" and "run `two`" and `three` "four"', '“one” and “run two” and three “four”'],
    ['across a hard line break', '"one\\\n"two"', '“one\n“two”'],
  ])('%s', (_, source, drawn) => {
    expect(draw(source).querySelector('.markdown')!.textContent!.trim()).toBe(drawn);
  });

  it('does not let a quote look at the block before it', () => {
    const cells = draw('| a | b |\n|---|---|\n| x | "one" |').querySelectorAll('td');
    expect(cells[1].textContent).toBe('“one”');
  });

  it('sets the caption of a photograph and leaves its alt text', () => {
    const container = draw('![a sign saying "here"](/photos/five-year-badge.jpg "The \\"wall\\"")');
    expect(container.querySelector('figcaption')!.textContent).toBe('The “wall”');
    expect(container.querySelector('img')!.getAttribute('alt')).toBe('a sign saying "here"');
  });
});

describe('Markdown — what is not prose is unchanged', () => {
  it('leaves inline code and a highlighted block as written', () => {
    const container = draw('`a "b"`\n\n```js\nconst a = "b";\n```');
    const [inline, block] = container.querySelectorAll('code');
    expect(inline.textContent).toBe('a "b"');
    expect(block.textContent).toBe('const a = "b";\n');
  });

  it('leaves a mermaid fence as written, so its compiled drawing is still found', () => {
    const source = diagramSources().find((s) => s.includes('"'))!;
    expect(source).toBeDefined();
    const container = draw(`\`\`\`mermaid\n${source}\n\`\`\``);
    expect(container.querySelector('figure svg')).not.toBeNull();
  });

  it('leaves a venn fence as written', () => {
    const description = 'Three circles that share one area. '.repeat(14);
    const container = draw(
      [
        '```venn',
        'accTitle: A "venn"',
        `accDescr: ${description}`,
        'centre: the|"middle"',
        'pillar: One|first',
        '- "a"',
        'pillar: Two|second',
        '- b',
        'pillar: Three|third',
        '- c',
        '```',
      ].join('\n'),
    );
    expect(container.querySelector('figcaption')!.textContent).toBe('A "venn"');
    expect(container.querySelector('svg')!.textContent).toContain('"middle"');
    expect(container.querySelector('svg')!.textContent).not.toMatch(/[“”]/);
  });

  it('leaves a link target as written', () => {
    const href = draw('[a](https://example.com/?q=%22b%22 \'say "c"\')').querySelector('a')!;
    expect(href.getAttribute('href')).toBe('https://example.com/?q=%22b%22');
    expect(href.getAttribute('title')).toBe('say "c"');
  });

  it('copies the markdown with the quotes the author typed', () => {
    const body = 'He said "one" and **"two"**.';
    const copied = markdownPayload({
      title: 't',
      path: '/en/blog/t',
      body,
      localizePath: (p) => p,
      sourceLabel: 'Source',
      adrIndexLabel: 'index',
      adrIndexUrl: 'https://example.com/adr',
      economicsLabel: 'numbers',
      economicsUrl: 'https://example.com/numbers',
    });
    expect(copied).toContain(body);
    expect(copied).not.toMatch(/[“”]/);
  });
});

describe('the decision titles on /architecture', () => {
  const html = (title: string) => render(<span>{renderAdrTitle(title)}</span>).container.innerHTML;

  it('sets their quotes through the same function, and leaves a code span as written', () => {
    expect(html('say "denies" about **a "thing"** in `"code"`')).toBe(
      '<span>say “denies” about <strong>a “thing”</strong> in <code>"code"</code></span>',
    );
  });

  it('draws the title that quotes a word with a pair of marks', () => {
    const record = adrRecords().find((r) => r.title.includes('"denies"'))!;
    expect(record).toBeDefined();
    expect(html(record.title)).toContain('“denies”');
  });
});

// Every content file, in both languages, drawn by the renderer the pages use.
const bodies = import.meta.glob('../content/**/*.{pt,en}.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const BLOCKS = 'p, li, h1, h2, h3, h4, h5, h6, th, td, figcaption, caption, dt, dd';
/** Not prose: code, drawings. */
const NOT_PROSE = 'pre, code, svg, style';

function prose(element: Element, alsoDrop?: string): string {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll(alsoDrop ? `${NOT_PROSE}, ${alsoDrop}` : NOT_PROSE).forEach((e) => e.remove());
  return copy.textContent ?? '';
}

const count = (text: string, mark: string) => text.split(mark).length - 1;

describe('the content files', () => {
  it('covers both editions of every file', () => {
    const paths = Object.keys(bodies);
    expect(paths.length).toBeGreaterThanOrEqual(22);
    for (const path of paths) {
      expect(bodies[path.replace(/\.(pt|en)\.md$/, (_, l) => `.${l === 'pt' ? 'en' : 'pt'}.md`)]).toBeDefined();
    }
  });

  it('has quotes to set, so the check below is not vacuous', () => {
    expect(Object.values(bodies).filter((raw) => raw.includes('"')).length).toBeGreaterThan(0);
  });

  it.each(Object.entries(bodies))(
    '%s draws no straight quote in prose, and as many openings as closings in each block',
    (path, raw) => {
      const locale = path.endsWith('.pt.md') ? 'pt' : 'en';
      const body = raw.replace(/^---\n[\s\S]*?\n---\n/, '');
      const { container } = renderWithLocale(<Markdown>{body}</Markdown>, { locale });

      expect(prose(container)).not.toContain('"');
      for (const block of container.querySelectorAll(BLOCKS)) {
        if (block.closest('pre, svg')) continue;
        // A list item's nested blocks are counted on their own.
        const text = prose(block, BLOCKS);
        expect(count(text, '“'), text).toBe(count(text, '”'));
      }
    },
    20_000,
  );
});
