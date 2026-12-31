// Distribution draft kit (#178, #818; ADR-0005's *Distribution to LinkedIn and X*).
//
// ADR-0005 (*Distribution to LinkedIn and X*) gives each authored channel its own job since its
// 2026-12-28 amendment (#605): LinkedIn, X, Instagram and YouTube. A piece is published when the LinkedIn
// post and the X thread are out. It deliberately REJECTED automating the fan-out (credentials to hold, a
// class of unattended public writes). So this posts nothing and holds no secret. It attacks the cost the
// ADR actually named — the per-publication drafting work in a weekends-only cadence — by scaffolding each
// post's STRUCTURE, language and LINKS from the article and the route list.
//
// WHAT IT DOES NOT WRITE IS THE PROSE (#818, owner ruling 2026-11-20: "the kit scaffolds structure,
// per-platform language order and links only; the teaser prose stays with the content-writer lane").
// Every teaser and description is a marked slot. A generator that put words in his mouth at the point
// where its output looks authoritative is the failure mode this file is written against.
//
// The shape it emits:
//
//   | post                 | language                    | shape                          | link                           |
//   | LinkedIn             | Portuguese, English below   | the digest, both blocks marked | neutral, tagged linkedin       |
//   | X                    | English only                | opinion, 3-5 posts, link last  | neutral, tagged x              |
//   | Instagram Story      | `pt` or `en`, his pick      | his Story card and the link    | that edition, tagged instagram |
//   | YouTube, per Short   | the Short's language        | a description (optional)       | that edition, tagged youtube   |
//
// The load-bearing part is still the URL, not the prose. Every address is resolved by LOOKUP in
// `scripts/routes.mjs` (the module the prerender and the sitemap consume) and the generator REFUSES to
// emit one the prerender never snapshotted: a share URL for an un-snapshotted page answers 200 with the
// home page's card, and a scraper pins that permanently (ADR-0005). What lookup buys over construction is
// the case construction cannot catch: a slug with NO prerendered route at all (unpublished, renamed,
// typo'd).
//
// EVERY LINK IS CAMPAIGN-TAGGED, through `src/lib/utm.ts` and never by literal. LinkedIn and X carry
// `utm_source=linkedin|x`, `utm_medium=social`, `utm_campaign=author-post` (owner ruling on #819,
// 2026-11-20, "Tag both"); the Shorts carry `utm_source=youtube` with the same medium and campaign
// (#817), and the owner's own Story carries `utm_source=instagram` with them (#904). Until #818 this
// generator held no UTM logic and every author post was tagged by hand.
//
// Output goes to the gitignored `.brand/distribution/` (owner decision): pre-publication copy in a public
// repo would let anyone read tomorrow's post today. Existing files are never overwritten — the prose is
// hand-voiced after generation, and regenerating over it would destroy it.
import { load } from 'js-yaml';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { localizedArticleRouteFor, localizedRoutes, neutralArticleRoutes, SITE_URL } from './routes.mjs';
import { AUTHOR_CAMPAIGN, STORY_SOURCE, withShareUtm, YOUTUBE_SOURCE } from '../src/lib/utm.ts';

const fedRoot = resolve(import.meta.dirname, '..');
const contentDir = join(fedRoot, 'src', 'content', 'blog');
// `.brand/` is gitignored at the REPO root, two levels up from apps/fed.
export const outputDir = resolve(fedRoot, '..', '..', '.brand', 'distribution');

/** Split a markdown file into its parsed frontmatter and its body. */
export function parseArticle(raw) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(raw);
  if (!m) return { frontmatter: {}, body: raw };
  return { frontmatter: load(m[1]) ?? {}, body: m[2] ?? '' };
}

/**
 * The NEUTRAL URL to share for an article, resolved by LOOKUP rather than construction.
 *
 * `routes` is the output of `neutralArticleRoutes()` — the unprefixed share addresses (#660, ADR-0036,
 * *A neutral, self-canonical share URL per article*). LinkedIn and X posts carry this address (ADR-0005's
 * 2026-12-05 amendment: "text posts carry the neutral share URL").
 *
 * A PT slug is refused: the neutral set is keyed on the CURRENT ENGLISH SLUG, so a Portuguese slug is
 * simply not a member of it. A HELD article has no neutral route by construction, so it is refused too.
 */
export function shareUrlFor(routes, enSlug) {
  const route = `/blog/${enSlug}`;
  const match = routes.find((r) => r.route === route);
  if (!match) {
    throw new Error(
      `no prerendered neutral route for slug "${enSlug}" — refusing to emit a share URL that the ` +
        `prerender never snapshotted (it would pin a generic OG card, ADR-0005)`,
    );
  }
  return `${SITE_URL}${match.url}`;
}

/**
 * The URL of ONE edition (`/pt/blog/<pt-slug>` or `/en/blog/<en-slug>`), the address a YouTube Short's
 * description carries in its own language (ADR-0005's 2026-12-05 amendment: "the Shorts carry the
 * per-language URLs"), and the address of the owner's Story in each language (#926).
 *
 * `localized` is the output of `localizedRoutes()`, and `path` comes from `localizedArticleRouteFor()`.
 * The path is derived there and CHECKED here, the same refusal discipline as `shareUrlFor()`: a path
 * that is not a prerendered route of that locale is refused rather than emitted.
 */
export function editionUrlFor(localized, locale, path) {
  const match = localized.find((r) => r.locale === locale && r.url === path);
  if (!match) {
    throw new Error(
      `no prerendered ${locale} route "${path}" — refusing to emit a link that the ` +
        `prerender never snapshotted (ADR-0005)`,
    );
  }
  return `${SITE_URL}${match.url}`;
}

/**
 * The author's campaign tags on a link (ADR-0005, *Campaign tagging of shared links*). The campaign is
 * always `author-post`: every link this kit emits is one the author posts himself, never a reader's
 * share. The strings come from `utm.ts`, the single place they exist.
 */
export function authorLink(url, source) {
  return withShareUtm(url, source, AUTHOR_CAMPAIGN);
}

/**
 * Frontmatter `tag` → the hashtag line. Kept small on purpose; the owner adds their own.
 *
 * `track` is deliberately EXCLUDED even though it is right there in the frontmatter: it is an internal
 * pt-BR taxonomy used for on-site filtering (e.g. `engenharia`), not a subject a reader follows. Deriving
 * from it emitted `#engenharia` — a taxonomy key dressed as a hashtag reads as machine-generated, which
 * is the exact impression ADR-0005 (*Distribution to LinkedIn and X*) says to avoid.
 */
export function hashtagsFor(frontmatter) {
  const tags = [frontmatter.tag]
    .filter(Boolean)
    .map((t) => '#' + String(t).replace(/[^a-zA-Z0-9]+/g, ''));
  return [...LAUNCH_HASHTAGS, ...tags].join(' ');
}

/**
 * The owner's stated launch set (#178, 2026-07-26): a small, consistent set attaching every post to the
 * right subject graphs, evolving per topic but kept coherent. Deliberately a SCAFFOLD default.
 * Hashtags go on LinkedIn only; X carries none (ADR-0005, *Distribution to LinkedIn and X*).
 */
export const LAUNCH_HASHTAGS = ['#AIEngineering', '#BuildInPublic', '#AgenticDevelopment'];

/**
 * THE LANGUAGE ORDER of the LinkedIn post, the one bilingual text post — the one place it is decided
 * (#818; ADR-0005's 2026-12-05 amendment). LinkedIn opens in Portuguese (owner ruling on #816,
 * "Portuguese wins; #562 loses ready"). X is English only since 2026-12-28 (#605), so it has no order.
 *
 * The 2026-09-21 order (English first on LinkedIn, #562) is reversed by that ruling, not by this file.
 */
export const LANGUAGE_ORDER = {
  linkedin: ['pt', 'en'],
};

/**
 * The Portuguese signpost: the first line of a post that opens in ENGLISH, pointing at the Portuguese
 * block below. No post of the current shapes does (X is English only since 2026-12-28); the ruled string
 * stays for a reversal of the LinkedIn order (`published-voice` rule 19 is written by role).
 *
 * Exact string, ruled by the owner on 2026-09-21 after reading the line that shipped:
 * *«"🇧🇷 Versão em português na segunda metade." essa frase ficou ruim»* · *«o padrao deveria ser algo
 * mais soft e elegante do que metade»* · *«"🇧🇷 Versão em português abaixo." funciona»*. The standard is
 * the SOFT pointer — `abaixo`, never a mechanical position — and «Versão» was put to him and kept.
 *
 * IT IS THE LOAD-BEARING HALF OF A BILINGUAL POST, not a courtesy: opening in one language WITHOUT a
 * pointer to the other drops the second language's reader silently.
 */
export const PT_SIGNPOST = '🇧🇷 Versão em português abaixo.';

/**
 * The English signpost: the first line of a post that opens in PORTUGUESE (LinkedIn since 2026-12-05),
 * pointing at the English block below, in English (#818 intake, product-lead: a Portuguese-first post
 * under the old «Versão em português abaixo» line would tell the reader the opposite of what follows —
 * a false first line in a published post).
 *
 * THE FLAG IS 🇺🇸, BY RULING: the owner chose 🇺🇸 on 2026-09-19, against both 🇬🇧 and no flag
 * (`published-voice` rule 19, point 4; confirmed in #562's thread). While English led, the pin was
 * dormant, because no line pointed at English. It binds as soon as a block points at English, which is
 * this post.
 *
 * The WORDING is the builder's mirror of the ruled Portuguese string, the same soft pointer ("below",
 * never a position). The owner has not ruled on the English words themselves; the slot is his to edit.
 */
export const EN_SIGNPOST = '🇺🇸 English version below.';

/** The signpost for a post whose SECOND block is in `locale`, written in that language. */
export const SIGNPOST_TO = { pt: PT_SIGNPOST, en: EN_SIGNPOST };

/** The separator between the two language blocks — the exact string the live posts carry. */
export const LANGUAGE_SEPARATOR = '— — —';

/**
 * The one-line marker directly above the TRAILING block, per language (`published-voice` rule 19: the
 * block's flag, one line that does not explain itself). The words are the builder's: the Portuguese one
 * is what two records in `docs/social/` carry, the English one mirrors it. The owner has ruled neither.
 */
export const BLOCK_MARKER = { pt: '🇧🇷 Português', en: '🇺🇸 English' };

/**
 * The digest slot of the LinkedIn post, per language (ADR-0005's 2026-12-28 amendment: the digest, with
 * the turn held back). Slots, never words: the prose is the content-writer lane's.
 */
export const DIGEST_SLOT = {
  pt: '[digest em português — escreva na sua voz. NÃO traduza o bloco em inglês.]',
  en: '[English digest — write it in your voice. Do NOT translate the Portuguese block.]',
};

/**
 * The slots of the X thread, one per post, in order. The owner ruled 3 to 5 posts with the whole
 * opinion, the article's turn held back for the link in the last one (2026-12-30, #904;
 * `published-voice`, *X is English only*): posts 3 and 4 are optional. No length per post is ruled.
 */
export const THREAD_SLOTS = [
  '[post 1 — write it in your voice, in English]',
  '[post 2 — write it in your voice, in English]',
  '[post 3, optional — write it in your voice, in English]',
  '[post 4, optional — write it in your voice, in English]',
  '[last post — write it in your voice, in English]',
];

/** What the drafter reads above the thread; it is not part of any post. */
export const THREAD_GUIDANCE =
  "> 3 to 5 posts: your whole opinion, the article's turn held back for the link, which is in the last post. Delete an optional slot you do not use.";

/** The description slot of a YouTube Short, per language. */
export const DESCRIPTION_SLOT = {
  pt: '[descrição do Short em português — escreva na sua voz]',
  en: "[the Short's description in English — write it in your voice]",
};

const LANGUAGE_NAME = { pt: 'Portuguese', en: 'English' };

/**
 * One bilingual text post: signpost to the second language, the first block, the separator, the second
 * language's marker directly above its block, then the link (and the hashtags, when the platform carries
 * them) at the FOOT of the whole post.
 *
 * THE LINK AND THE HASHTAGS SIT AT THE FOOT, below both blocks — owner ruling, 2026-09-21: *«o que os
 * seus posts publicados fazem, incluindo os que você editou à mão»*. #562's body put them at the end of
 * the first block on the fold argument; that argument is real and it lost to the owner's own live posts.
 * Recorded so nobody re-derives the fold argument and flips this back.
 */
export function bilingualPost({ order, url, hashtags }) {
  const [first, second] = order;
  const lines = [
    SIGNPOST_TO[second],
    '',
    DIGEST_SLOT[first],
    '',
    LANGUAGE_SEPARATOR,
    '',
    BLOCK_MARKER[second],
    DIGEST_SLOT[second],
    '',
    url,
  ];
  if (hashtags) lines.push('', hashtags);
  return lines.join('\n');
}

/** The LinkedIn post: Portuguese first, the tagged neutral link and the hashtags at the foot. */
export function linkedInPost({ frontmatter, url }) {
  return bilingualPost({ order: LANGUAGE_ORDER.linkedin, url, hashtags: hashtagsFor(frontmatter) });
}

/** The X thread: English only, the tagged neutral link in the last post, no signpost and no hashtags. */
export function xThread({ url }) {
  return `${THREAD_SLOTS.join('\n\n')}\n${url}`;
}

/**
 * One YouTube Short's description, in that Short's language, with that edition's tagged URL.
 *
 * YouTube serves the AUDIENCE objective only (ADR-0005's 2026-12-05 amendment, from the #815 spike): no
 * placement opened the article from the mobile app, so the URL is text a viewer copies by hand. The
 * description therefore makes no promise to click — no "link below" line — it only carries the address.
 */
export function youTubeDescription({ locale, url }) {
  return [DESCRIPTION_SLOT[locale], '', url].join('\n');
}

/**
 * The whole kit for one article. `urls` carries the TAGGED links: `linkedin`, `x`,
 * `instagram.pt` / `instagram.en` and `youtube.pt` / `youtube.en`.
 *
 * This emits a SCAFFOLD, not posts. ADR-0005 (*Distribution to LinkedIn and X*) rejects syndicated
 * identical copy because "automation-shaped presence undercuts the 'written by a peer' claim" — that
 * obligation is the owner's to meet in the voicing, which is why every text is a marked slot.
 */
export function renderDraft({ key, frontmatter, urls }) {
  const [liFirst, liSecond] = LANGUAGE_ORDER.linkedin;
  return `# Distribution kit — ${frontmatter.title ?? key}

Generated from the article and the prerendered route list. **Voice every slot before posting** — this
is a scaffold, not copy. ADR-0005 (*Distribution to LinkedIn and X*, amended 2026-12-28): a piece is
published when the LinkedIn post and the X thread are out. The Story is noted, and a Short never holds
a piece back. Nothing here is posted.

Every link below is resolved from the prerendered route list and campaign-tagged through utm.ts
(\`utm_campaign=${AUTHOR_CAMPAIGN}\`) — do not retype it. LinkedIn and X carry the neutral address;
your Story and each Short carry the edition of their own language.

---

## LinkedIn — bilingual: ${LANGUAGE_NAME[liFirst]} first, ${LANGUAGE_NAME[liSecond]} below

${linkedInPost({ frontmatter, url: urls.linkedin })}

---

## X — opinion thread, English only

${THREAD_GUIDANCE}

${xThread({ url: urls.x })}

---

## Instagram — your Story

Its language, \`pt\` or \`en\`, is your pick: the card's QR and the link open the article in that
language. To render your card, with your own QR, into \`.brand/distribution/\`:
\`npm --prefix apps/fed run gen-owner-story -- ${key} <pt|en>\`

Portuguese

${urls.instagram.pt}

English

${urls.instagram.en}

---

## YouTube — Portuguese Short, description (optional)

Video: the Portuguese Short.

${youTubeDescription({ locale: 'pt', url: urls.youtube.pt })}

---

## YouTube — English Short, description (optional)

Video: the English Short.

${youTubeDescription({ locale: 'en', url: urls.youtube.en })}
`;
}

/**
 * Every link of one article's kit, tagged. Each address is resolved by lookup and refused if the
 * prerender never snapshotted it.
 *
 * `editions` injects the per-language lookup so this stays testable without the content directory:
 * `localized` is `localizedRoutes()` and `routeFor(key, locale)` is `localizedArticleRouteFor`.
 */
export function kitUrls({ key, enSlug, routes, editions }) {
  const neutral = shareUrlFor(routes, enSlug);
  const edition = (locale) => editionUrlFor(editions.localized, locale, editions.routeFor(key, locale));
  return {
    neutral,
    linkedin: authorLink(neutral, 'linkedin'),
    x: authorLink(neutral, 'x'),
    instagram: {
      pt: authorLink(edition('pt'), STORY_SOURCE),
      en: authorLink(edition('en'), STORY_SOURCE),
    },
    youtube: {
      pt: authorLink(edition('pt'), YOUTUBE_SOURCE),
      en: authorLink(edition('en'), YOUTUBE_SOURCE),
    },
  };
}

/**
 * Build every article's kit. Pure — takes the file list, the route lists and a reader, touches no disk.
 *
 * Reads only the English edition's file (ADR-0024); the Portuguese edition's address comes from
 * `routes.mjs`, which already derived it, rather than from re-parsing the `.pt.md`.
 *
 * A HELD article (`draft: true`, #510) is skipped. Two independent reasons, and the second is why the
 * skip is a `continue` rather than a filter somewhere upstream:
 *  - a distribution kit is copy for the networks, and an article that is deliberately out of the index
 *    has nothing to distribute yet;
 *  - `shareUrlFor` REFUSES a slug with no prerendered neutral route, and a held article has none by
 *    construction. Without this line the generator would throw on every held draft.
 */
export function buildDrafts(files, routes, readFile, editions) {
  const byKey = new Map();
  for (const file of files) {
    const m = /^(.+)\.(pt|en)\.md$/.exec(file);
    if (!m) continue;
    const [, key, locale] = m;
    if (locale !== 'en') continue; // the English edition's frontmatter is read (ADR-0024)
    const { frontmatter } = parseArticle(readFile(file));
    if (frontmatter.draft === true) continue;
    const enSlug = frontmatter.slug || key;
    const urls = kitUrls({ key, enSlug, routes, editions });
    byKey.set(key, {
      key,
      url: urls.neutral,
      urls,
      content: renderDraft({ key, frontmatter, urls }),
    });
  }
  return [...byKey.values()];
}

/**
 * Write the drafts that do not exist yet, and report what happened per draft.
 *
 * NEVER overwrites: by the time a draft file exists it has been hand-voiced, and re-deriving would
 * destroy that work. A new article is a new file; a re-run is a no-op. `fs` is injected so this
 * guarantee is testable without touching the disk.
 */
export function writeDrafts(drafts, dir, fs) {
  const results = [];
  for (const draft of drafts) {
    const target = `${dir}/${draft.key}.md`;
    if (fs.exists(target)) {
      results.push({ key: draft.key, status: 'kept' });
      continue;
    }
    fs.write(target, draft.content);
    results.push({ key: draft.key, status: 'written', url: draft.url });
  }
  return results;
}

/**
 * The run report, as data. Extracted from `main()` so it is testable without a filesystem (#228) — and
 * because it carries the generator's one safety property: **an existing draft is never overwritten**, and
 * "kept" is the only place the reader is told that happened.
 */
export function formatResults(results, outputDir) {
  const lines = results.map((r) =>
    r.status === 'kept'
      ? `kept    ${r.key}.md (already exists — not overwritten)`
      : `drafted ${r.key}.md → ${r.url}`,
  );
  const written = results.filter((r) => r.status === 'written').length;
  lines.push('', `${written} new draft(s) in ${outputDir} (gitignored — nothing is published).`);
  return lines;
}

function main() {
  const files = readdirSync(contentDir).filter((f) => f.endsWith('.md'));
  const drafts = buildDrafts(files, neutralArticleRoutes(), (f) => readFileSync(join(contentDir, f), 'utf8'), {
    localized: localizedRoutes(),
    routeFor: localizedArticleRouteFor,
  });

  mkdirSync(outputDir, { recursive: true });
  const results = writeDrafts(drafts, outputDir, {
    exists: (p) => existsSync(p),
    write: (p, content) => writeFileSync(p, content, 'utf8'),
  });

  for (const line of formatResults(results, outputDir)) console.log(line);
}

// Only run as a CLI, so the unit tests can import the pure pieces.
if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) main();
