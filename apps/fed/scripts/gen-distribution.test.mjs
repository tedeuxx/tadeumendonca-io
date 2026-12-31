import { describe, expect, it } from 'vitest';
import { URL } from 'node:url';
import {
  authorLink,
  bilingualPost,
  buildDrafts,
  editionUrlFor,
  EN_SIGNPOST,
  formatResults,
  hashtagsFor,
  LANGUAGE_SEPARATOR,
  linkedInPost,
  parseArticle,
  PT_SIGNPOST,
  renderDraft,
  shareUrlFor,
  writeDrafts,
  xThread,
  THREAD_GUIDANCE,
  youTubeDescription,
} from './gen-distribution.mjs';
import { localizedArticleRouteFor, localizedRoutes, neutralArticleRoutes, SITE_URL } from './routes.mjs';

// A stand-in for `neutralArticleRoutes()` output (#660): one UNPREFIXED route per article, keyed on the
// CURRENT ENGLISH slug. The Portuguese slug appears nowhere in it, which is what makes the "refuses a PT
// slug" arm below still mean something.
const ROUTES = [
  { route: '/blog/my-commitment', url: '/blog/my-commitment' },
  { route: '/blog/what-my-agents-do', url: '/blog/what-my-agents-do' },
];

// A stand-in for the per-language lookup (#818): `localizedRoutes()` output and
// `localizedArticleRouteFor(key, locale)`. The two editions carry DIFFERENT slugs on purpose, so an arm
// that confused the locales could not pass by accident.
const EDITION_PATHS = {
  'my-commitment': { pt: '/pt/blog/meu-compromisso', en: '/en/blog/my-commitment' },
  'what-my-agents-do': { pt: '/pt/blog/o-que-meus-agentes-fazem', en: '/en/blog/what-my-agents-do' },
};
const EDITIONS = {
  localized: Object.values(EDITION_PATHS).flatMap((p) => [
    { locale: 'pt', route: p.pt.slice(3), url: p.pt },
    { locale: 'en', route: p.en.slice(3), url: p.en },
  ]),
  routeFor: (key, locale) => EDITION_PATHS[key][locale],
};

const ARTICLE = `---
title: "My Commitment"
slug: my-commitment
tag: manifesto
track: engenharia
excerpt: "The first post."
takeaway: 'what this space is.'
---
Intro paragraph.

## What I'm not going to do

Body.
`;

// Language markers read from the OUTPUT, spelled here rather than imported, so a mutation of the
// generator's constants cannot be mirrored into the expectation.
const PT_BLOCK = 'digest em português';
const EN_BLOCK = 'English digest';

/** One `## ` section of a rendered kit, from its heading to the next one. */
function section(content, heading) {
  const start = content.indexOf(`## ${heading}`);
  expect(start, `no section "${heading}"`).toBeGreaterThan(-1);
  const next = content.indexOf('\n## ', start + 3);
  return content.slice(start, next === -1 ? undefined : next);
}

/** The site links in a piece of text, parsed. */
function linksIn(text) {
  return text
    .split('\n')
    .filter((line) => line.startsWith(SITE_URL))
    .map((line) => new URL(line));
}

describe('parseArticle', () => {
  it('splits frontmatter from body', () => {
    const { frontmatter, body } = parseArticle(ARTICLE);
    expect(frontmatter.slug).toBe('my-commitment');
    expect(body).toContain('Intro paragraph.');
    expect(body).not.toContain('title:');
  });

  it('tolerates a file with no frontmatter', () => {
    expect(parseArticle('just text').frontmatter).toEqual({});
  });
});

// Only `localizedRoutes()` targets, the neutral article routes and the bare ROOT are prerendered, and
// CloudFront maps 404 → /index.html with response code 200 — so any un-snapshotted URL answers 200
// carrying the HOME page's OG card, which a scraper pins permanently (ADR-0005). What lookup buys over
// construction is a slug with NO prerendered route at all — unpublished, renamed, or typo'd.
describe('shareUrlFor — the neutral URL must be one the prerender actually snapshotted', () => {
  it('resolves the NEUTRAL prerendered route for a slug', () => {
    expect(shareUrlFor(ROUTES, 'my-commitment')).toBe(`${SITE_URL}/blog/my-commitment`);
  });

  it('never emits a LOCALE-PINNED article URL for a text post', () => {
    const url = shareUrlFor(ROUTES, 'my-commitment');
    expect(url).not.toContain('/en/');
    expect(url).not.toContain('/pt/');
  });

  it('refuses a slug with no prerendered neutral route', () => {
    expect(() => shareUrlFor(ROUTES, 'never-published')).toThrow(/no prerendered neutral route/);
  });

  it('refuses a PT slug — the neutral address is keyed on the English slug', () => {
    expect(() => shareUrlFor(ROUTES, 'meu-compromisso')).toThrow(/no prerendered neutral route/);
  });
});

describe('editionUrlFor — a Short\'s per-language URL must be prerendered in THAT locale', () => {
  it('resolves a member of the locale\'s prerendered routes', () => {
    expect(editionUrlFor(EDITIONS.localized, 'pt', '/pt/blog/meu-compromisso')).toBe(
      `${SITE_URL}/pt/blog/meu-compromisso`,
    );
  });

  it('refuses a path with no prerendered route', () => {
    expect(() => editionUrlFor(EDITIONS.localized, 'pt', '/pt/blog/nunca-publicado')).toThrow(/no prerendered pt route/);
  });

  // The locale is part of the lookup, not decoration: the English path asked for as Portuguese is refused.
  it('refuses another locale\'s path', () => {
    expect(() => editionUrlFor(EDITIONS.localized, 'pt', '/en/blog/my-commitment')).toThrow(/no prerendered pt route/);
  });
});

// The values are spelled here, from the record (#817, the owner's ruling on #819), and NOT read from
// utm.ts: an arm built from the module's own constants would stay green on a renamed constant.
describe('authorLink — the author-post campaign tags', () => {
  it.each([
    ['linkedin'],
    ['x'],
    ['youtube'],
  ])('tags %s as <source> / social / author-post, exactly three parameters', (source) => {
    const url = new URL(authorLink(`${SITE_URL}/blog/my-commitment`, source));
    expect(url.searchParams.get('utm_source')).toBe(source);
    expect(url.searchParams.get('utm_medium')).toBe('social');
    expect(url.searchParams.get('utm_campaign')).toBe('author-post');
    expect([...url.searchParams.keys()]).toHaveLength(3);
    expect(url.pathname).toBe('/blog/my-commitment');
  });
});

describe('hashtagsFor', () => {
  it('leads with the owner-specified launch set, then the article tag', () => {
    expect(hashtagsFor({ tag: 'manifesto' })).toBe(
      '#AIEngineering #BuildInPublic #AgenticDevelopment #manifesto',
    );
  });

  it('omits missing fields rather than emitting empty hashtags', () => {
    expect(hashtagsFor({})).toBe('#AIEngineering #BuildInPublic #AgenticDevelopment');
  });

  // `track` is an internal pt-BR taxonomy (e.g. `engenharia`). Guarded so a future "use every
  // frontmatter field" tidy-up cannot quietly reintroduce it.
  it('never derives a hashtag from the internal pt-BR track field', () => {
    expect(hashtagsFor({ tag: 'manifesto', track: 'engenharia' })).not.toContain('#engenharia');
  });
});

// #818 — LinkedIn opens in PORTUGUESE (ADR-0005's 2026-12-05 amendment; owner ruling on #816). The
// order is pinned by INDICES, never by presence: both blocks are present in either order, so a presence
// arm would stay green on the exact reversal this item exists for.
describe('linkedInPost — bilingual, Portuguese first, neutral link and hashtags at the foot', () => {
  const frontmatter = parseArticle(ARTICLE).frontmatter;
  const url = authorLink(`${SITE_URL}/blog/my-commitment`, 'linkedin');
  const post = linkedInPost({ frontmatter, url });

  it('orders the Portuguese block BEFORE the separator and the English block', () => {
    const portuguese = post.indexOf(PT_BLOCK);
    const separator = post.indexOf(LANGUAGE_SEPARATOR);
    const english = post.indexOf(EN_BLOCK);
    expect(portuguese).toBeGreaterThan(-1);
    expect(portuguese).toBeLessThan(separator);
    expect(separator).toBeLessThan(english);
  });

  // The product-lead's BLOCKING truth item: with Portuguese first, the old «Versão em português abaixo»
  // first line would tell the reader the opposite of what follows. The signpost points at ENGLISH, in English.
  it('opens with a signpost to the English block, and carries no stale Portuguese signpost', () => {
    expect(post.split('\n')[0]).toBe('🇺🇸 English version below.');
    expect(EN_SIGNPOST).toBe('🇺🇸 English version below.');
    expect(post).not.toContain('Versão em português');
  });

  // published-voice rule 19: the trailing block carries its own one-line marker immediately above it.
  // Pinned by LINE ADJACENCY, so a blank line or a marker elsewhere in the post is red.
  it('marks the English block with a one-line 🇺🇸 marker directly above it', () => {
    const lines = post.split('\n');
    const english = lines.findIndex((l) => l.includes(EN_BLOCK));
    expect(lines[english - 1]).toBe('🇺🇸 English');
    expect(lines.indexOf(LANGUAGE_SEPARATOR)).toBeLessThan(english - 1);
  });

  // The owner ruled 🇺🇸 on 2026-09-19 (published-voice rule 19, point 4), against 🇬🇧 and against no
  // flag. Two lines carry a flag, the opening hint and the marker, and both carry that one.
  it('renders the ruled 🇺🇸 on the hint and on the marker, and no other flag', () => {
    expect(post.match(/🇺🇸/g)).toHaveLength(2);
    expect(post).not.toContain('🇬🇧');
    expect(post).not.toContain('🇧🇷');
  });

  it('puts the link and the hashtags at the FOOT, below the English block', () => {
    const english = post.indexOf(EN_BLOCK);
    const link = post.indexOf(url);
    const tags = post.indexOf(hashtagsFor(frontmatter));
    expect(english).toBeLessThan(link);
    expect(link).toBeLessThan(tags);
    expect(post.trimEnd().endsWith(hashtagsFor(frontmatter))).toBe(true);
  });

  it('leaves no link and no hashtags inside the Portuguese block', () => {
    const portuguese = post.slice(0, post.indexOf(LANGUAGE_SEPARATOR));
    expect(portuguese).not.toContain(SITE_URL);
    expect(portuguese).not.toContain('#');
  });

  // The kit scaffolds slots, not words (owner ruling on #818). Nothing from the article's prose is
  // copied into a post, and the two blocks warn against translating each other.
  it('leaves both blocks as marked slots, never the article\'s prose', () => {
    expect(post).not.toContain('The first post.');
    expect(post).not.toContain('what this space is.');
    expect(post).toContain('NÃO traduza');
    expect(post).toContain('Do NOT translate');
  });
});

// Rule 19 is written by role, so a reversed order moves the hint and the marker to the Portuguese block.
describe('bilingualPost — the hint and the marker follow the trailing block', () => {
  it('points at Portuguese, in Portuguese, when English leads', () => {
    const lines = bilingualPost({ order: ['en', 'pt'], url: 'U' }).split('\n');
    expect(lines[0]).toBe(PT_SIGNPOST);
    expect(lines[lines.findIndex((l) => l.includes(PT_BLOCK)) - 1]).toBe('🇧🇷 Português');
    expect(lines.at(-1)).toBe('U');
  });
});

// X is English only (owner ruling on #605, 2026-12-28): an opinion thread ending in the article link.
describe('xThread — English only, 3 to 5 post slots, the link in the last post', () => {
  const url = authorLink(`${SITE_URL}/blog/my-commitment`, 'x');
  const thread = xThread({ url });

  // The owner, 2026-12-30 (#904): 3 to 5 posts, the link in the last one.
  it('offers 3 posts and 2 optional ones, with the link inside the last post', () => {
    expect(thread.split('\n\n')).toEqual([
      '[post 1 — write it in your voice, in English]',
      '[post 2 — write it in your voice, in English]',
      '[post 3, optional — write it in your voice, in English]',
      '[post 4, optional — write it in your voice, in English]',
      `[last post — write it in your voice, in English]\n${url}`,
    ]);
  });

  it('carries no signpost, no second language and no hashtag', () => {
    expect(thread).not.toMatch(/🇧🇷|🇺🇸|português|English version/);
    expect(thread).not.toContain(LANGUAGE_SEPARATOR);
    expect(thread).not.toMatch(/(^|\s)#[A-Za-z]/);
  });

  // No length per post is ruled.
  it('states no length', () => {
    expect(`${thread.replace(url, '')}\n${THREAD_GUIDANCE}`).not.toMatch(/characters?|caracteres|words?\b/i);
  });
});

describe('youTubeDescription — one language, its own edition, no promise to click', () => {
  it('writes the slot in the Short\'s language and ends with the URL', () => {
    const pt = youTubeDescription({ locale: 'pt', url: 'U-PT' });
    const en = youTubeDescription({ locale: 'en', url: 'U-EN' });
    expect(pt).toContain('em português');
    expect(pt).not.toContain('English');
    expect(en).toContain('in English');
    expect(en).not.toContain('português');
    expect(pt.trimEnd().endsWith('U-PT')).toBe(true);
    expect(en.trimEnd().endsWith('U-EN')).toBe(true);
  });

  // ADR-0005, 2026-12-05: YouTube serves audience only; the URL in a description is not clickable from
  // the mobile app, so the scaffold must not promise a click (#818 intake, product-lead item 3).
  it('carries no "link below" or click promise', () => {
    for (const locale of ['pt', 'en']) {
      expect(youTubeDescription({ locale, url: 'U' })).not.toMatch(/link (below|abaixo|na descri)|clique|click/i);
    }
  });
});

describe('renderDraft and buildDrafts — the four posts of one fixture article', () => {
  const [draft] = buildDrafts(['my-commitment.en.md'], ROUTES, () => ARTICLE, EDITIONS);
  const content = draft.content;

  it('emits the sections in order: LinkedIn, X, Instagram, YouTube PT, YouTube EN', () => {
    const order = [
      '## LinkedIn —',
      '## X —',
      '## Instagram —',
      '## YouTube — Portuguese Short',
      '## YouTube — English Short',
    ].map((h) => content.indexOf(h));
    expect(order.every((i) => i > -1)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  // Guards the WIRING: each section carries its own platform's shape, not only the pure functions.
  it('wires the bilingual digest into LinkedIn and the English-only thread into X', () => {
    const li = section(content, 'LinkedIn —');
    const x = section(content, 'X —');
    expect(li.indexOf(PT_BLOCK)).toBeLessThan(li.indexOf(EN_BLOCK));
    expect(li).toContain('Portuguese first, English below');
    expect(li).toContain('🇺🇸 English\n');
    expect(x).toContain('opinion thread, English only');
    expect(x).toContain(xThread({ url: draft.urls.x }));
    // The ruling is visible to the drafter, above the posts.
    expect(x).toContain(
      "> 3 to 5 posts: your whole opinion, the article's turn held back for the link, which is in the last post.",
    );
    expect(x.indexOf('> 3 to 5 posts')).toBeLessThan(x.indexOf('[post 1'));
    expect(x).not.toContain('português');
  });

  it('prints no video line or teaser slot for LinkedIn or X, and no same-batch rule', () => {
    for (const heading of ['LinkedIn —', 'X —']) {
      expect(section(content, heading), heading).not.toMatch(/video|render|teaser/i);
    }
    expect(content).not.toMatch(/same batch|teaser/i);
    // The control: the Shorts still name their video, so the scan above is not matching an empty kit.
    expect(section(content, 'YouTube — Portuguese Short')).toContain('Video: the Portuguese Short.');
    expect(section(content, 'YouTube — English Short')).toContain('Video: the English Short.');
  });

  it('keeps both YouTube description slots, marked optional', () => {
    for (const [heading, locale] of [
      ['YouTube — Portuguese Short', 'pt'],
      ['YouTube — English Short', 'en'],
    ]) {
      const part = section(content, heading);
      expect(part.split('\n')[0]).toContain('(optional)');
      expect(part).toContain(youTubeDescription({ locale, url: draft.urls.youtube[locale] }));
    }
  });

  it("gives the owner's two Story links, one per language, instagram / social / author-post, and the card command", () => {
    const part = section(content, 'Instagram —');
    const links = linksIn(part);
    expect(links.map((l) => l.pathname)).toEqual(['/pt/blog/meu-compromisso', '/en/blog/my-commitment']);
    for (const link of links) {
      expect(Object.fromEntries(link.searchParams)).toEqual({
        utm_source: 'instagram',
        utm_medium: 'social',
        utm_campaign: 'author-post',
      });
    }
    expect(part).toContain('npm --prefix apps/fed run gen-owner-story -- my-commitment <pt|en>');
  });

  it('carries the NEUTRAL address on LinkedIn and X, tagged with each platform', () => {
    for (const [heading, source] of [
      ['LinkedIn —', 'linkedin'],
      ['X —', 'x'],
    ]) {
      const links = linksIn(section(content, heading));
      expect(links, heading).toHaveLength(1);
      expect(links[0].pathname).toBe('/blog/my-commitment');
      expect(links[0].searchParams.get('utm_source')).toBe(source);
      expect(links[0].searchParams.get('utm_medium')).toBe('social');
      expect(links[0].searchParams.get('utm_campaign')).toBe('author-post');
    }
  });

  it('carries each Short\'s OWN edition, tagged youtube / social / author-post', () => {
    for (const [heading, path] of [
      ['YouTube — Portuguese Short', '/pt/blog/meu-compromisso'],
      ['YouTube — English Short', '/en/blog/my-commitment'],
    ]) {
      const links = linksIn(section(content, heading));
      expect(links, heading).toHaveLength(1);
      expect(links[0].pathname).toBe(path);
      expect(links[0].searchParams.get('utm_source')).toBe('youtube');
      expect(links[0].searchParams.get('utm_medium')).toBe('social');
      expect(links[0].searchParams.get('utm_campaign')).toBe('author-post');
    }
  });

  it('marks itself as a scaffold to be voiced, and says nothing is posted', () => {
    expect(content).toMatch(/Voice every slot before posting/);
    expect(content).toContain('Nothing here is posted.');
  });

  it('reports the untagged neutral URL as the draft\'s address', () => {
    expect(draft.url).toBe(`${SITE_URL}/blog/my-commitment`);
  });

  it('renders the same kit when called directly with the tagged URLs', () => {
    expect(renderDraft({ key: 'my-commitment', frontmatter: parseArticle(ARTICLE).frontmatter, urls: draft.urls })).toBe(
      content,
    );
  });

  it('falls back to the key as the title', () => {
    expect(renderDraft({ key: 'k', frontmatter: {}, urls: draft.urls })).toContain('# Distribution kit — k');
  });
});

// Against the REAL route lists, not the stand-ins: the text posts' address is a member of
// `neutralArticleRoutes()`, and each Short's address equals what `localizedArticleRouteFor()` returns
// for that article and locale — read from routes.mjs, never a string built in this test.
describe('every emitted address is a real prerendered route', () => {
  const [draft] = buildDrafts(['my-commitment.en.md'], neutralArticleRoutes(), () => ARTICLE, {
    localized: localizedRoutes(),
    routeFor: localizedArticleRouteFor,
  });

  it('LinkedIn and X carry a member of neutralArticleRoutes()', () => {
    const neutral = new Set(neutralArticleRoutes().map((r) => r.url));
    for (const url of [draft.urls.linkedin, draft.urls.x]) expect(neutral.has(new URL(url).pathname)).toBe(true);
  });

  it.each(['youtube', 'instagram'])('%s carries localizedArticleRouteFor(key, locale), a member of localizedRoutes()', (kind) => {
    const prerendered = new Set(localizedRoutes().map((r) => r.url));
    for (const locale of ['pt', 'en']) {
      const path = new URL(draft.urls[kind][locale]).pathname;
      expect(path).toBe(localizedArticleRouteFor('my-commitment', locale));
      expect(path.startsWith(`/${locale}/`)).toBe(true);
      expect(prerendered.has(path)).toBe(true);
    }
    expect(draft.urls[kind].pt).not.toBe(draft.urls[kind].en);
  });
});

describe('buildDrafts', () => {
  it('reads only the English edition — the Portuguese address comes from routes.mjs', () => {
    const read = (f) => {
      if (f.endsWith('.pt.md')) throw new Error('should not read the pt edition');
      return ARTICLE;
    };
    const drafts = buildDrafts(['my-commitment.en.md', 'my-commitment.pt.md'], ROUTES, read, EDITIONS);
    expect(drafts.map((d) => d.key)).toEqual(['my-commitment']);
  });

  it('ignores files that are not per-locale articles', () => {
    expect(buildDrafts(['README.md', 'notes.txt'], ROUTES, () => ARTICLE, EDITIONS)).toEqual([]);
  });

  // #510 — a HELD article does not enter the kit. Without the skip, `shareUrlFor` would THROW on every
  // held draft (it has no prerendered route by construction) and the whole script would stop working.
  it('skips a held article rather than throwing on its missing route', () => {
    const heldArticle = ARTICLE.replace('---\n', '---\ndraft: true\n');
    expect(buildDrafts(['my-commitment.en.md'], ROUTES, () => heldArticle, EDITIONS)).toEqual([]);
  });

  // Guards the skip from becoming a blanket: "return nothing" passes the assertion above.
  it('still drafts the published articles beside a held one', () => {
    const heldArticle = ARTICLE.replace('---\n', '---\ndraft: true\n');
    const read = (f) => (f.startsWith('held') ? heldArticle : ARTICLE);
    const drafts = buildDrafts(['held.en.md', 'my-commitment.en.md'], ROUTES, read, EDITIONS);
    expect(drafts.map((d) => d.key)).toEqual(['my-commitment']);
  });

  it('refuses an article whose edition has no prerendered route', () => {
    const editions = { ...EDITIONS, routeFor: () => '/pt/blog/nunca-publicado' };
    expect(() => buildDrafts(['my-commitment.en.md'], ROUTES, () => ARTICLE, editions)).toThrow(/no prerendered pt route/);
  });
});

// The "we will not clobber your writing" promise. A draft is hand-voiced after generation, so an
// overwrite would destroy the only part a human made.
describe('writeDrafts', () => {
  const fakeFs = (existing = []) => {
    const written = new Map();
    const seen = new Set(existing);
    return {
      written,
      exists: (p) => seen.has(p),
      write: (p, content) => written.set(p, content),
    };
  };

  it('writes a draft that does not exist yet', () => {
    const fs = fakeFs();
    const results = writeDrafts([{ key: 'a', content: 'body', url: 'u' }], '/out', fs);
    expect(results).toEqual([{ key: 'a', status: 'written', url: 'u' }]);
    expect(fs.written.get('/out/a.md')).toBe('body');
  });

  it('never overwrites an existing draft', () => {
    const fs = fakeFs(['/out/a.md']);
    const results = writeDrafts([{ key: 'a', content: 'REGENERATED', url: 'u' }], '/out', fs);
    expect(results).toEqual([{ key: 'a', status: 'kept' }]);
    expect(fs.written.size).toBe(0);
  });

  it('writes the new ones while keeping the existing ones', () => {
    const fs = fakeFs(['/out/old.md']);
    const results = writeDrafts(
      [
        { key: 'old', content: 'X', url: 'u1' },
        { key: 'new', content: 'Y', url: 'u2' },
      ],
      '/out',
      fs,
    );
    expect(results.map((r) => r.status)).toEqual(['kept', 'written']);
    expect([...fs.written.keys()]).toEqual(['/out/new.md']);
  });
});

// The run report (#228). "kept" is the only place the reader is told an existing draft was not
// overwritten, so the wording of that line is the guard.
describe('formatResults', () => {
  it('names a kept draft as not overwritten, and excludes it from the new-draft count', () => {
    const lines = formatResults(
      [
        { key: 'my-commitment', status: 'kept' },
        { key: 'second-piece', status: 'written', url: 'https://tadeumendonca.io/blog/second-piece' },
      ],
      '.brand/distribution',
    );
    expect(lines[0]).toContain('kept');
    expect(lines[0]).toContain('not overwritten');
    expect(lines[1]).toContain('drafted');
    expect(lines[1]).toContain('https://tadeumendonca.io/blog/second-piece');
    expect(lines.at(-1)).toContain('1 new draft(s)');
  });

  it('reports zero when everything was kept, and still names the output directory', () => {
    const lines = formatResults([{ key: 'only', status: 'kept' }], '.brand/distribution');
    expect(lines.at(-1)).toContain('0 new draft(s)');
    expect(lines.at(-1)).toContain('.brand/distribution');
    expect(lines.at(-1)).toContain('nothing is published');
  });

  it('handles an empty run without inventing output', () => {
    const lines = formatResults([], '.brand/distribution');
    expect(lines.filter((l) => l.startsWith('kept'))).toEqual([]);
    expect(lines.filter((l) => l.startsWith('drafted'))).toEqual([]);
    expect(lines.at(-1)).toContain('0 new draft(s)');
  });
});
