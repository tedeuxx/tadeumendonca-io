import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { collectFences, contentFiles, mermaidFences, normalise, hashOf, diffAgainstArtifact, roundCoordinates, spacingFor } from './diagram-source.mjs';

const root = resolve(import.meta.dirname, '..');
const contentDir = join(root, 'src', 'content');
const artifact = JSON.parse(readFileSync(join(contentDir, 'generated', 'diagrams.json'), 'utf8'));
const fences = collectFences(contentDir);

// The rendered half of the SVG.
//
// mermaid emits boilerplate into every diagram: CSS rules for shapes this one does not use, and <defs>
// nothing references. Asserting the palette over the whole string would fail on CORRECT output, which is
// how a rule gets weakened until it says nothing.
//
// But the first version of this dropped the entire <style> block, and that was too generous in exactly
// the way the caller feared: the node-box fill is declared ONLY there, so the assertion named "uses only
// the palette" could not see it. Regressing it to magenta left the test green. Caught by the
// quality-assurance; the fix is to drop only the two selector families that are genuinely dead here, and
// keep the rules that decide what a reader sees.
//
// (The theme has since been inverted — the canvas is near-black, so the node fill is #0A0A0A and
// #F5F4EF is the text and the strokes. The point is unchanged and the stripping rule is unchanged; only
// which literal sits in which slot moved.)
//
// Dead by inspection, not by assumption: the markup renders `data-look="classic"`, so every
// `[data-look="neo"]` rule is unreachable, and there is no KaTeX in a flowchart.
const DEAD_SELECTORS = /[^{}]*(?:\[data-look=|\.katex)[^{}]*\{[^}]*\}/g;
const rendered = (svg) =>
  svg.replace(/<style[\s\S]*?<\/style>/g, (block) => block.replace(DEAD_SELECTORS, '')).replace(/<defs[\s\S]*?<\/defs>/g, '');

// THE COLLECTOR'S REACH. The defect this pins is an ASYMMETRY, not a missing feature: the renderer
// reaches every content body — `ArticlePage` renders an article through the same `Markdown`, whose
// `mermaidBlock()` calls the THROWING `diagramSvg()` — while the collector was a flat `readdirSync` and
// opened no subdirectory. A fence in a blog body was therefore demanded by one half of the pipeline and
// invisible to the other, and the failure named a regeneration that could not have fixed it.
//
// Both directions are asserted, and the first is the one that would rot quietly. Widening a collector is
// the kind of change that silently drops a member of the old set — a walk that returns only nested paths
// is a plausible bug and every diagram on /architecture would vanish from the artifact, which the
// staleness gate further down would report as an ORPHAN pile rather than as a missing walk.
describe('the collector reaches every content body, at any depth', () => {
  const files = contentFiles(contentDir).map((f) => relative(contentDir, f));

  it('still collects the four long-form bodies that sit at the top level', () => {
    // Named literally rather than derived. Deriving the expectation from a directory read would make
    // this assertion agree with whatever the function did, which is the shape of a test that cannot fail.
    expect(files).toEqual(
      expect.arrayContaining(['architecture.en.md', 'architecture.pt.md', 'rampup.en.md', 'rampup.pt.md']),
    );
  });

  it('collects bodies inside a subdirectory, which the flat read never opened', () => {
    const nested = files.filter((f) => f.includes('/'));
    // Non-vacuous first: an empty `nested` would make every claim below true of nothing, and `blog/` is
    // a real directory with real articles in it, so zero here means the walk stopped rather than that
    // there was nothing to find.
    expect(nested.length, 'no nested content body was collected — the walk is flat again').toBeGreaterThan(0);
    expect(nested.some((f) => f.startsWith('blog/'))).toBe(true);
    expect(nested.every((f) => f.endsWith('.md'))).toBe(true);
  });

  it('orders by relative path, so the committed artifact does not churn on filesystem order', () => {
    // `collectFences` order reaches `diagrams.json`'s key order. An unsorted walk enumerates differently
    // per platform, which would show up as an unreviewable diff on a machine rather than as a content
    // change — so the sort is behaviour, not tidiness.
    expect(files).toEqual([...files].sort());
  });

  // THE GAP THE WIDENING OPENS, closed here rather than named and left.
  //
  // `architecture-diagrams.test.mjs` asserts fence-count parity across the two editions of /architecture,
  // for a reason ADR-0008 (*Diagrams compiled from Mermaid at build time*) records as a COST of this pipeline — a diagram is duplicated per locale, so the
  // editions can drift, and a drifting diagram is worse than drifting prose because nobody re-reads a
  // picture to check it. That assertion reads its two files BY NAME, so it has never covered anything
  // else, and before this change nothing else could carry a fence at all.
  //
  // Now an article can. `content.test.ts` already pairs the editions of a blog article and compares their
  // markdown LINKS for exactly this reason; nothing compared their figures. Without this, a fence added
  // to the `.en.md` alone ships the figure to one edition and silently not to the other — and the pt
  // reader meets a paragraph referring to a picture that is not there. Every gate stays green: the
  // collector finds the one fence, the generator compiles it, the artifact matches.
  //
  // IT WAS VACUOUS WHEN WRITTEN AND IS NOT ANY MORE. The sentence is corrected rather than deleted,
  // because it is what told a reader this arm could not fail: `what-my-agents-do` now carries one fence
  // in each edition, so the comparison has a non-zero subject for the first time. Calibrated by planting
  // a fence in `my-commitment.en.md` alone — RED, naming the article — then restored.
  //
  // The pairing guard above is the non-vacuous half regardless, and its figure was wrong on the day it
  // was written. ~~sixteen files pair into eight articles~~ counted every content body, including the
  // four long-form ones that are not blog articles and are never paired; `pairs` is built from
  // `blog/` only. Re-derive rather than carry it:
  //   ls src/content/blog/*.md | wc -l   ->  12, and pairs.size below is half of that
  describe('both editions of one article carry the same number of figures', () => {
    const pairs = new Map();
    for (const f of files.filter((f) => f.startsWith('blog/'))) {
      const key = f.replace(/\.(en|pt)\.md$/, '');
      const locale = f.endsWith('.en.md') ? 'en' : 'pt';
      pairs.set(key, { ...(pairs.get(key) ?? {}), [locale]: f });
    }

    it('paired both editions of every article, so the comparison below has subjects', () => {
      expect(pairs.size).toBeGreaterThan(0);
      for (const [key, sides] of pairs) {
        expect(Object.keys(sides).sort(), `${key} is missing an edition`).toEqual(['en', 'pt']);
      }
    });

    it('counts the same fences in the en and pt editions', () => {
      const count = (rel) => mermaidFences(readFileSync(join(contentDir, rel), 'utf8')).length;
      // Complete pairs only. An unpaired article is the arm ABOVE's finding, and letting it reach this
      // loop turns a clean assertion failure into a TypeError on an undefined path — two failures where
      // one is a diagnosis and the other is noise from the same cause.
      for (const [key, sides] of [...pairs].filter(([, s]) => s.en && s.pt)) {
        expect(count(sides.en), `${key}: the editions carry different numbers of figures`).toBe(count(sides.pt));
      }
    });
  });
});

describe('mermaid source extraction', () => {
  it('finds a fence and ignores an indented one inside another code block', () => {
    const md = ['```mermaid', 'flowchart LR', '  A --> B', '```', '', 'Prose.', '', '    ```mermaid', '    not a diagram', '    ```'].join('\n');
    const found = mermaidFences(md);
    expect(found).toHaveLength(1);
    expect(found[0].source).toContain('flowchart LR');
  });

  // Normalisation decides what counts as "the same diagram". Without it, re-indenting a fence or a CRLF
  // checkout invalidates the committed artifact and fails the build for a whitespace edit — and a guard
  // that cries wolf is a guard someone turns off.
  it('treats trailing whitespace, CRLF and outer padding as noise, and interior structure as signal', () => {
    expect(normalise('flowchart LR  \r\n  A --> B\t\n\n')).toBe('flowchart LR\n  A --> B');
    expect(hashOf('flowchart LR\nA --> B')).toBe(hashOf('  flowchart LR\nA --> B  \n'));
    expect(hashOf('flowchart LR\nA --> B')).not.toBe(hashOf('flowchart LR\nA --> C'));
  });
});

// The direction-keyed spacing (#473). Both branches are asserted, and the TB one is the one that
// matters: `rankSpacing` is ABSENT there on purpose, so mermaid keeps its default and the band a
// subgraph's title is drawn in survives. A regression here is invisible to every other assertion in this
// repo — the figure gets NARROWER, which is what the ratchet below rewards, while the `TIER 1 · product`
// label renders struck through by the box beneath it.
describe('dagre spacing is keyed on the flow direction', () => {
  it('lowers rankSpacing only where ranks run horizontally, and nodeSpacing everywhere', () => {
    expect(spacingFor('flowchart LR\n  A --> B')).toEqual({ rankSpacing: 16, nodeSpacing: 12 });
    expect(spacingFor('flowchart RL\n  A --> B')).toEqual({ rankSpacing: 16, nodeSpacing: 12 });
    // No `rankSpacing` key at all, not a large one: the generator spreads this over the base config, so
    // absence is what leaves mermaid's own default in place.
    expect(spacingFor('flowchart TB\n  A --> B')).toEqual({ nodeSpacing: 12 });
    expect(spacingFor('flowchart TD\n  A --> B')).toEqual({ nodeSpacing: 12 });
    // mermaid's older keyword for the same thing. A fence authored `graph LR` that fell through would
    // keep the wide default and simply stay unreadable, with nothing to say why.
    expect(spacingFor('graph LR\n  A --> B')).toEqual({ rankSpacing: 16, nodeSpacing: 12 });
  });

  it('does not mistake a direction that merely appears in a label for the fence direction', () => {
    // `LR` inside a node label must not flip a top-down chart onto the horizontal branch and take its
    // subgraph titles with it.
    expect(spacingFor('flowchart TB\n  A["reads LR and RL"] --> B')).toEqual({ nodeSpacing: 12 });
  });

  it('takes the vertical branch for a non-flowchart, where the whole block is inert anyway', () => {
    // A sequence or state diagram lays out on its own engine and never reads `flowchart:` config, so
    // what this returns for one cannot matter. Asserted so that a future reader does not mistake the
    // fall-through for a decision about diagrams this repo does not have.
    expect(spacingFor('sequenceDiagram\n  A->>B: hi')).toEqual({ nodeSpacing: 12 });
  });
});

// THE STALENESS GATE. It runs here, in Node, and not at module load in the browser: recomputing hashes
// on the client would ship a sha256 into the bundle and run it on every page load to catch a mistake
// only makeable in this repo. Both directions are checked, for different reasons — `missing` means a
// diagram was edited without regenerating, and a STALE picture is worse than an absent one because a
// picture reads as current in a way prose does not; `orphaned` never breaks anything, which is exactly
// why nobody would notice the artifact accumulating dead SVGs.
describe('coordinates are rounded, and only coordinates', () => {
  it('rounds inside a tag, keeps the sign, and leaves short numbers alone', () => {
    expect(roundCoordinates('<path d="M12.34567890123456,-0.98765 L1.5,20Z"/>')).toBe('<path d="M12.346,-0.988 L1.5,20Z"/>');
    expect(roundCoordinates('<g transform="translate(-0.00001, 7.99996)">')).toBe('<g transform="translate(0, 8)">');
  });

  it('reads an em unit as a unit, and an exponent as part of the number', () => {
    expect(roundCoordinates('<tspan y="4.300000000000001em">')).toBe('<tspan y="4.3em">');
    expect(roundCoordinates('<path d="M1.234567e-7,2"/>')).toBe('<path d="M1.234567e-7,2"/>');
  });

  it('leaves the text of a label as written', () => {
    expect(roundCoordinates('<text x="1.23456">3.14159265</text>')).toBe('<text x="1.235">3.14159265</text>');
  });

  // The committed artifact, so a generator that stopped rounding cannot pass on the function alone.
  it('left no coordinate past three decimals in the committed artifact', () => {
    const artifact = JSON.parse(readFileSync(resolve(root, 'src/content/generated/diagrams.json'), 'utf8'));
    const tags = Object.values(artifact).flatMap((svg) => svg.match(/<[^>]*>/g) ?? []);
    expect(tags.length).toBeGreaterThan(0);
    expect(tags.filter((tag) => /\.\d{4,}/.test(tag))).toEqual([]);
  });
});

describe('the committed artifact matches the authored sources', () => {
  it('has an entry for every fence, and no entry that is not a fence', () => {
    const { missing, orphaned } = diffAgainstArtifact(fences, artifact);
    expect(
      missing.map((f) => relative(root, f.file)),
      'edited without regenerating — run `npm run gen-diagrams`',
    ).toEqual([]);
    expect(orphaned, 'dead diagrams left in diagrams.json — run `npm run gen-diagrams`').toEqual([]);
  });

  it('compiled something at all — an empty artifact must not pass as "in sync"', () => {
    expect(fences.length).toBeGreaterThan(0);
    // The artifact is keyed on the NORMALISED FENCE SOURCE, so two byte-identical fences in different
    // bodies compile to ONE entry. That is the content-addressing working, not a miss: the second
    // occurrence renders from the same compiled SVG, and forcing it to hash apart would duplicate
    // 310,489 bytes of identical markup into the bundle for no reader benefit.
    //
    // Comparing against `fences.length` therefore asserted something this arm was never for — that
    // every fence source is UNIQUE. That was an incidental identity, true only while no diagram was
    // reused, and it stopped holding the moment the collector's walk widened to `blog/` (#650) and a
    // body could repeat a figure from /architecture. Nothing in that slice could have caught it: no
    // blog body carried a fence yet, so the condition was unreachable.
    //
    // The DISTINCT count is what the vacuity guard was always reaching for, and it still reddens on
    // the mutation this arm exists for — an emptied or truncated diagrams.json fails HERE, in this
    // arm, without borrowing the staleness gate's reds.
    expect(Object.keys(artifact).length).toBe(new Set(fences.map((f) => f.source)).size);
  });
});

describe('every compiled diagram is in the site’s visual language and carries no live surface', () => {
  const entries = Object.entries(artifact);

  it.each(entries.map(([, svg], i) => [i, svg]))('diagram %i uses only the palette', (_i, svg) => {
    const used = [...new Set([...rendered(svg).matchAll(/#[0-9a-fA-F]{3,8}/g)].map((m) => m[0].toUpperCase()))];
    // Near-black, off-white, and the one accent (ADR-0008). A default mermaid theme fails on the first.
    expect(used.filter((c) => !['#0A0A0A', '#F5F4EF', '#FF5A00'].includes(c))).toEqual([]);
    // POSITIVE too, not only negative. "No forbidden colour" is satisfied by a diagram that lost the
    // colour entirely — including by this very filter over-stripping again. Both palette members that
    // actually appear must still be there.
    expect(used).toEqual(expect.arrayContaining(['#0A0A0A', '#F5F4EF']));
  });

  it.each(entries.map(([, svg], i) => [i, svg]))('diagram %i has square corners and no depth', (_i, svg) => {
    const r = [...rendered(svg).matchAll(/\br[xy]="([\d.]+)"/g)].map((m) => Number(m[1]));
    expect(r.filter((n) => n > 0)).toEqual([]);
    // The defs exist in every mermaid output; what must not exist is anything USING them.
    expect(rendered(svg)).not.toMatch(/(filter|fill|stroke)="url\(/);
  });

  // The justification for dangerouslySetInnerHTML is that this string is build-generated and in-repo.
  // That is a claim about provenance, so the content is checked rather than trusted.
  it.each(entries.map(([, svg], i) => [i, svg]))('diagram %i carries no script, handler or foreignObject', (_i, svg) => {
    expect(svg).not.toContain('<script');
    expect(svg).not.toMatch(/\son[a-z]+="/);
    // htmlLabels:false. If this regresses, labels become HTML inside <foreignObject> — invisible to a
    // crawler reading the SVG and unreadable as text, which is the reason inline SVG was chosen at all.
    expect(svg).not.toContain('<foreignObject');
  });

  it.each(entries.map(([, svg], i) => [i, svg]))('diagram %i renders its labels as real text', (_i, svg) => {
    expect(svg.match(/<text/g)?.length ?? 0).toBeGreaterThan(3);
  });

  it.each(entries.map(([, svg], i) => [i, svg]))('diagram %i declares a viewBox, so it can actually size', (_i, svg) => {
    expect(svg).toMatch(/viewBox="[-\d. ]+"/);
  });

  // THE WIDTH RATCHET (#473), and what it is NOT is the first thing to say about it: it does not assert
  // the figure is legible on a phone. At this very ceiling a 390px viewport paints 15px * 320/1700 =
  // 2.8px type, which this repo's own record calls unreadable. It asserts only that the direction-keyed
  // spacing is still being applied and that the figures have not grown back — the ratchet the page never
  // had, and whose absence is why "every figure passed every assertion at 7.2px" was true.
  //
  // The width is the whole ballgame: each figure ships `width="100%"` with an inline `max-width` at its
  // natural width, so its render scale on a narrow canvas is `canvas ÷ this number`. Height is not
  // ratcheted, deliberately — a taller figure costs a phone reader scrolling, not resolution.
  it.each(entries.map(([, svg], i) => [i, svg]))(
    'diagram %i stays under the width ratchet, so its phone render scale cannot silently regress',
    (_i, svg) => {
      const width = Number(/viewBox="0 0 ([\d.]+) /.exec(svg)[1]);
      expect(width, `${width.toFixed(0)}px wide — a figure that grows shrinks the phone reader's type`).toBeLessThan(1700);
    },
  );
});
