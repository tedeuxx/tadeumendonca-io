// The citation gate for the decision library (#456).
//
// WHAT THIS EXISTS FOR. `adr-source.mjs` reads each record for what it says about ITSELF — number,
// title, status, amendment — and `architecture-links.test.ts` resolves the `docs/` links the two
// `/architecture` editions publish. Between those two there was nothing: **no check anywhere
// tokenized a citation from one record to another, or from application code to a record.** Measured
// before this file existed:
//
//   grep -rn -i "lychee\|markdown-link\|link-check" .github/workflows apps/fed/package.json   -> (nothing)
//
// So a record could be renamed or removed and 1,205 intra-library citations plus 373 citations from
// 116 files elsewhere in the repo would go on pointing at it, silently, with every gate green. That
// is the failure this module makes loud.
//
// WHY IT IS SPLIT the way it is: same split as `adr-source.mjs` / `gen-adrs.mjs` and
// `harness-source.mjs` / `check-harness-drift.mjs` — everything that DECIDES lives here, pure and
// unit-testable; the live assertion over the real tree is one call in `adr-citations.test.mjs`.
//
// THE FOLD ARM — `row 00N must not cite ADR-00N` — IS LIVE since the first fold slice of #456 (the
// pilot that absorbed record 0034 into 0024). A record citing itself is what a cross-record citation
// BECOMES once its target is folded into it, and every dangling-link check is blind to it because the
// target still resolves. Until the first fold there was nothing for it to catch, so it was computed and
// reported only; with a fold in the tree it fails, on any self-citation outside the pre-fold baseline
// (`PRE_FOLD_SELF_CITATIONS`), which is excused by exact count and reported, never dropped.
import { execFileSync } from 'node:child_process';
import { accessSync, constants, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { recordFiles } from './adr-source.mjs';

/**
 * The two citation spellings, and why BOTH are matched.
 *
 * The sister job in `tadeumendonca-skills` found citation defects that one spelling missed and the
 * other caught, which is the whole argument for not picking one: `ADR-0036` is how prose names a
 * decision, `](./0036-per-locale-urls-prerender-hreflang.md)` is how a record links its neighbour, and
 * they fail differently. A number citation survives a RENAME (the number is still right) and dies on
 * a REMOVAL. A path citation dies on both — it carries the filename, so a record renamed without its
 * citations updated is a 404 that the number form cannot see.
 */
const TOKEN_RE = /ADR-(\d{4})/g;

/**
 * `](./NNNN-….md)` — the intra-library form, relative because both files sit in `docs/adr/`.
 *
 * The character class is DELIBERATELY wider than this library's own kebab-case convention, and that
 * width was earned by a mutation rather than reasoned in: the first planted path-form citation used
 * `./0009-self-hosted-fonts-RENAMED.md` and the suite stayed GREEN, because `[a-z0-9-]` does not
 * match an uppercase letter and the regex therefore found no citation at all. **A gate that cannot
 * see a citation cannot fail on it**, so the match side is liberal and the resolve side is strict:
 * anything shaped like a record filename is a claim to be checked, and only a real file satisfies it.
 * The record set itself is still `adr-source.mjs`'s strict `^(\d{4})-[a-z0-9-]+\.md$`, so a
 * mis-cased citation now fails loudly instead of being silently skipped.
 */
const RELATIVE_PATH_RE = /\]\(\.\/(\d{4}-[A-Za-z0-9._-]+\.md)/g;

/**
 * `docs/adr/NNNN-….md` anywhere — the form used from OUTSIDE the library, and deliberately not
 * anchored to markdown-link syntax. It appears inside a markdown link in `architecture.{en,pt}.md`,
 * inside a `](./docs/adr/…)` link in a root brief, and as a bare string literal in TypeScript. Keying
 * on `](` would have covered the first two and missed the third.
 */
const DOCS_PATH_RE = /docs\/adr\/(\d{4}-[A-Za-z0-9._-]+\.md)/g;

/**
 * A citation that names ANOTHER repository's library, which this repo cannot resolve and must not
 * claim to.
 *
 * `-io` cites the `tadeumendonca-skills` methodology library by the same `ADR-NNNN` spelling —
 * "per methodology ADR-0004", "skills ADR-0002", "the plugin's own ADR-0002". Today those numbers
 * happen to collide with real local records, so they resolve by accident and nothing fires. **After
 * any fold they will not**, and a gate that reddens on a correct cross-repo citation is a gate
 * someone deletes.
 *
 * Read from the text BEFORE the token, within one clause (`[^.!?\n]`) and a short window, rather
 * than from the whole line: a wide window turns any paragraph that mentions the plugin into a blind
 * spot, and a blind spot in a gate is worse than a false positive in one. The consulted lead text is
 * kept on every citation so `crossRepo` can be REPORTED rather than silently dropped — see
 * `auditFiles`.
 *
 * This is consulted ONLY for a token that already failed to resolve locally, so widening it can never
 * suppress a citation that was going to pass; it can only suppress a failure, which is why the
 * suppressed set is printed rather than discarded.
 */
const CROSS_REPO_RE = /\b(?:methodology|skills|plugin'?s?|dev-loop)\b[^.!?\n]{0,40}$/i;

/** How much text before a token `CROSS_REPO_RE` may look at. */
const LEAD_WINDOW = 80;

/**
 * A citation inside a `~~struck~~` span is HISTORY, not a live claim.
 *
 * This repo's convention is supersede-never-rewrite: a reversed statement is struck and left in
 * place, because the reader who took a decision from the old text deserves to find out it changed
 * rather than to find it silently gone. The library does this constantly. The
 * first live run of this gate reddened on
 * `0043-harness-inventory-derived-from-plugin-repo.md:1287`, a struck link whose own struck text
 * says *"that record was never written"* — i.e. the gate was arguing with the repo's convention and
 * the convention was right. A gate that fires on correct authoring gets switched off, so the
 * convention is encoded rather than fought.
 *
 * Sequential pairing of `~~` delimiters, which is what a markdown renderer does, and the span may
 * cross lines — the ADR-0043 case spans four. Struck citations are REPORTED, not discarded: a
 * strikethrough is the one place a dead citation is allowed to live, and a silent allowance is how a
 * gate stops covering what it claims to.
 */
export function struckRanges(text, quoted = quotedRanges(text)) {
  // `~~` inside a code span is not a delimiter, and skipping this cost a real miss rather than a
  // theoretical one: `0043-…md` writes the literal mermaid fence `` `~~~` `` in prose at offset
  // 91329, and pairing that as an opening delimiter swallowed an 8,573-character span — including
  // the struck ADR-0044 pointer 8,000 characters later, which the gate then reported as a defect.
  // One stray delimiter mis-classifies everything after it, which is why this filter is not optional.
  const marks = [...text.matchAll(/~~/g)]
    .map((m) => m.index)
    .filter((i) => !within(quoted, i + 1));
  const ranges = [];
  for (let i = 0; i + 1 < marks.length; i += 2) ranges.push([marks[i], marks[i + 1] + 2]);
  return ranges;
}

/**
 * A path inside a CODE SPAN is a quoted string, not a link — and this library quotes dead paths
 * constantly, on purpose.
 *
 * `0043-harness-inventory-derived-from-plugin-repo.md` spends an entire amendment documenting that
 * `./0044-committed-permission-floor-local-overlay-ephemeral.md` **never existed**, quoting the
 * filename in backticks so a reader can see exactly what the struck pointer said. That is the
 * supersede-never-rewrite convention working as intended, and the first live run of this gate called
 * it a defect. It is not one: a code span renders as literal text, so a reader cannot click it and it
 * cannot 404.
 *
 * *The cost, named rather than hidden:* a genuinely broken path a writer INTENDED as a pointer, but
 * wrote in backticks, is not fatal here. That is why quoted citations are returned as their own list
 * and printed by the caller instead of being dropped — the gate reports every citation it declined
 * to fail on, so the excuse is auditable rather than invisible. The alternative (failing on quoted
 * paths) would redden this library on its own convention, and a gate that fires on correct authoring
 * is a gate someone turns off.
 *
 * Fenced blocks first, then inline spans: a fence contains backticks, so scanning inline spans over
 * un-fenced text keeps the two from interleaving.
 */
export function quotedRanges(text) {
  const fenced = [...text.matchAll(/^ {0,3}(`{3,}|~{3,})[\s\S]*?^ {0,3}\1/gm)].map((m) => [
    m.index,
    m.index + m[0].length,
  ]);
  const inFence = (i) => fenced.some(([a, b]) => i >= a && i < b);
  const inline = [...text.matchAll(/(`+)[^\n]*?\1/g)]
    .filter((m) => !inFence(m.index))
    .map((m) => [m.index, m.index + m[0].length]);
  return [...fenced, ...inline];
}

const within = (ranges, index) => ranges.some(([open, close]) => index > open && index < close);

/**
 * The instrument's own files, excluded from the scan.
 *
 * They hold deliberately-dangling citations as FIXTURES — that is what makes the unit tests below
 * able to fail — so scanning them would make the gate red on its own test data. Stated as an explicit
 * two-entry set rather than a pattern: a pattern would quietly grow, and this exclusion is the one
 * place a real dangling citation could hide. A rename of either file does not widen the hole, it
 * closes it loudly — the renamed file is scanned, its fixtures do not resolve, and the gate goes red.
 */
export const SELF_EXCLUDED = [
  'apps/fed/scripts/adr-citations.mjs',
  'apps/fed/scripts/adr-citations.test.mjs',
];

/**
 * Files whose text belongs to the WORKSTATION METHOD (`tedeuxx/mhw`), not to this repository (#855).
 *
 * The project content lane ships here as method text: its sources under `.mhw/method/`, and the copies
 * the installer renders from them into each harness's own directory. That text cites the METHOD's
 * decision library (its ADR-0061, 0058, 0049, …), which shares this library's `ADR-NNNN` spelling and
 * not its records. Resolving it against `docs/adr/` is a category error: 86 citations failed the first
 * time the lane landed, and none of them was a defect in this repository.
 *
 * WHY A RULE ON THE TEXT AND NOT A DIRECTORY GLOB. The rendered copies sit in `.claude/`, `.agents/`,
 * `.codex/` and `.kiro/` beside files that ARE this repository's own — its `.claude/settings.json`,
 * its `.claude/skills/backend/` and `cloud-infrastructure/` — and a glob over those directories would
 * stop the gate reading them too. So a file is method-owned when it lives under `.mhw/method/`, or when
 * its HEAD carries the installer's render stamp naming a `.mhw/method/` source. The stamp is what the
 * installer writes on every copy it renders (`do not edit, re-run the installer`), so it identifies
 * exactly the rendered set and nothing hand-written.
 *
 * Read from the first lines only: a stamp quoted in the body of some other document is not a render
 * stamp, and must not excuse that document. The set this rule selects is REPORTED (`methodOwnedFiles`)
 * and pinned as exact contents in the test, so a file joining it has to be looked at by a person.
 */
export const METHOD_SOURCE_DIR = '.mhw/method/';
const METHOD_STAMP_RE =
  /managed-by: personal-multi-harness-workstation-configuration; source: \.mhw\/method\//;
const STAMP_HEAD_LINES = 10;

export function isMethodOwned(file, text) {
  if (file.startsWith(METHOD_SOURCE_DIR)) return true;
  return METHOD_STAMP_RE.test(text.split('\n', STAMP_HEAD_LINES).join('\n'));
}

/** Extensions with no text to scan. Kept as a denylist, so a new text extension is scanned by default. */
const BINARY_RE = /\.(?:png|jpe?g|gif|ico|webp|avif|woff2?|ttf|otf|eot|pdf|mp4|webm|zip)$/i;

/**
 * Where `git` may live, as absolute literals — the whole list, and nothing outside it.
 *
 * Ordered by how likely each is to be the RIGHT git rather than merely a git: `/usr/bin/git` is the
 * ubuntu runner's and macOS's Command Line Tools shim, and it is the one CI actually uses.
 */
export const GIT_CANDIDATES = [
  '/usr/bin/git', // ubuntu CI runners; macOS Command Line Tools shim
  '/opt/homebrew/bin/git', // Homebrew on Apple Silicon — the developer machine
  '/usr/local/bin/git', // Homebrew on Intel macOS, and hand-built installs
  '/bin/git', // minimal container images that merge /bin and /usr/bin the other way
  'C:\\Program Files\\Git\\cmd\\git.exe', // Git for Windows, default install
];

/**
 * `git`, as an absolute path — never resolved through `PATH` (`javascript:S4036`).
 *
 * WHY NOT A SINGLE HARDCODED PATH. `/usr/bin/git` is right on the ubuntu runner and wrong on the
 * machine this script is actually developed on, where Homebrew puts it in `/opt/homebrew/bin`. A
 * one-path fix would have satisfied the rule by breaking the local run, which is the shape of fix
 * this repo rejects: a control that reads stronger and works worse.
 *
 * WHY NOT `which git`. It is the same defect one level down — `which` is itself resolved through
 * `PATH`, and it then ANSWERS with whatever `PATH` says. It would have moved the vulnerability, not
 * closed it, and Sonar would have been right to keep flagging it.
 *
 * WHY NOT AN ENV-VAR OVERRIDE (`GIT_BIN`) WITH A SAFE DEFAULT. An environment variable is exactly
 * the attacker-controlled channel `PATH` already was; accepting one would reintroduce the vector
 * under a new name, and — concretely, in this repo — would hand Sonar's taint engine a
 * process-environment source flowing into a subprocess, which is the `jssecurity:S8689` shape that
 * `harness-source.mjs` and `check-harness-drift.mjs` already had to argue with twice.
 *
 * WHAT IT COSTS, stated rather than assumed away: a `git` installed somewhere not on this list — a
 * pyenv-style shim dir, a nix profile, an unusual CI image — now FAILS instead of being found. That
 * is deliberate. The failure is loud, names every path it tried, and is fixed by adding a line here
 * (in review, in git) rather than by whatever happened to be first on `PATH`. There is no fallback
 * to `PATH` on the miss path, because a fallback would mean the resolution never actually gated
 * anything and only Sonar's opinion had changed.
 *
 * Not cached: this runs once per audit over at most five `access` calls, and a module-level cache
 * would leak one test's candidate list into the next.
 */
export function gitBinary(candidates = GIT_CANDIDATES) {
  for (const candidate of candidates) {
    try {
      accessSync(candidate, constants.X_OK);
      return candidate;
    } catch {
      // not this one — keep looking
    }
  }
  throw new Error(
    `adr-citations: no executable git found at any known absolute path. Tried: ${candidates.join(
      ', ',
    )}. Add the correct absolute path to GIT_CANDIDATES in ${basename(import.meta.filename)} — this ` +
      'gate deliberately does not fall back to PATH resolution.',
  );
}

/**
 * The files to scan, from `git ls-files` rather than a directory walk.
 *
 * The walk was the first version and it was wrong: `node_modules/`, `dist/` and `coverage/` all exist
 * on a developer's disk and none of them is this repo's own text. A skip-list would have to be
 * maintained against every future build output, and the day it misses one the gate starts reporting
 * citations nobody wrote. `git ls-files` IS the definition of "this repository's own files", it needs
 * no maintenance, and it is identical in CI and locally.
 *
 * The `git` it runs is resolved by `gitBinary()` above — an absolute path, never `PATH`.
 */
export function trackedTextFiles(repoRoot) {
  const out = execFileSync(gitBinary(), ['-C', repoRoot, 'ls-files', '-z'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return out
    .split('\0')
    .filter(Boolean)
    .filter((p) => !BINARY_RE.test(p))
    .filter((p) => !SELF_EXCLUDED.includes(p));
}

const lineOf = (text, index) => text.slice(0, index).split('\n').length;

/**
 * Every citation in one file's text, in both spellings.
 *
 * `kind` is what the citation NAMES — a number or a filename — and it is what decides how the
 * citation resolves, so it is carried rather than re-derived at the resolution site.
 */
export function scanText(text, file) {
  const found = [];

  // BOTH excuses are MARKDOWN RENDERING conventions, so they are only consulted for markdown, and
  // this restriction closes a hole in the gate that a measurement found rather than a reading.
  // `~~` and `` ` `` are ordinary characters in JSON, TypeScript and HCL — `struckRanges` pairs them
  // sequentially, so an artifact that merely CONTAINS tildes manufactures a span out of nothing.
  // Measured at this head: `src/content/generated/diagrams.json` produced a single bogus "struck"
  // range **211,935 characters** wide, covering essentially the whole file. Any dangling citation
  // inside it would have been silently excused — a false negative in the one direction a gate must
  // never fail. A backtick in a `.ts` file is a template literal, not a code span, and a path inside
  // one is still a real string worth resolving.
  const isMarkdown = /\.md$/i.test(file);
  // Computed once and threaded into `struckRanges`, which otherwise recomputes it as a default
  // argument — this runs over every tracked file in the repo, so scanning each one's code spans twice
  // is the difference between one pass and two over the whole tree.
  const quoted = isMarkdown ? quotedRanges(text) : [];
  const struck = isMarkdown ? struckRanges(text, quoted) : [];
  let lines; // split once per file, and only for a file that cites something
  const push = (kind, match, target) => {
    lines ??= text.split('\n');
    const line = lineOf(text, match.index);
    found.push({
      kind,
      file,
      target,
      line,
      // The whole source line, so an excuse can name the sentence it was written for (see
      // `PRE_FOLD_SELF_CITATIONS`) instead of a line number that any edit above it moves.
      lineText: lines[line - 1],
      lead: text.slice(Math.max(0, match.index - LEAD_WINDOW), match.index),
      struck: within(struck, match.index),
      quoted: within(quoted, match.index),
    });
  };

  for (const m of text.matchAll(TOKEN_RE)) push('token', m, m[1]);
  for (const m of text.matchAll(RELATIVE_PATH_RE)) push('path', m, m[1]);
  for (const m of text.matchAll(DOCS_PATH_RE)) push('path', m, m[1]);
  return found;
}

/** Whether one citation names a record that exists — by number for a token, by filename for a path. */
export function resolves(citation, { numbers, filenames }) {
  return citation.kind === 'token' ? numbers.has(citation.target) : filenames.has(citation.target);
}

/** The record set a citation is resolved against, derived from the directory rather than declared. */
export function libraryIndex(adrDir) {
  const files = recordFiles(adrDir).map((f) => basename(f));
  return { numbers: new Set(files.map((f) => f.slice(0, 4))), filenames: new Set(files) };
}

/**
 * The seam the fold arm hangs on — a record citing ITSELF.
 *
 * Absorption turns a citation between two records into a citation inside one, and that is invisible
 * to every dangling-link check ever written, because the target still exists. It is the defect class
 * the sister job manufactured and then had to go back for. Every self-citation is returned here; which
 * of them are fatal is `manufacturedSelfCitations()`'s call, below.
 */
export function selfCitations(citations) {
  return citations.filter((c) => {
    const source = /^docs\/adr\/(\d{4})-/.exec(c.file);
    if (!source) return false;
    const target = c.kind === 'token' ? c.target : c.target.slice(0, 4);
    return source[1] === target;
  });
}

/**
 * The self-citations that predate any fold, written as authored prose ("The floor ADR-0021 named",
 * inside 0021) rather than produced by absorption. There were three; 0012's, 0021's and 0035's left
 * with their records. They are EXCUSED, not exempt from the arm: each entry excuses exactly one
 * occurrence, keyed by file and cited number WITHOUT the line number (the same reason the excused-list
 * pins drop it — an edit above the line must not fail a gate about something else). A second self-citation in the same file is not covered by its entry, and an
 * entry whose occurrence has gone is reported as stale so the excuse cannot outlive its subject.
 *
 * Each entry also carries `line`, a VERBATIM fragment of the sentence it was written for, and only an
 * occurrence whose source line contains that fragment is excused (#456 S2, advisory A5 of S1's gate).
 * Keyed on file and number alone, the excuse was consumed in scan order: a fold that planted a
 * self-citation ABOVE an excused one had the new occurrence excused and the old one reported. The arm
 * still went red, but it named the wrong line. Text-keyed, the planted occurrence is the one reported,
 * and rewording the excused sentence turns the entry stale, so the excuse cannot follow a sentence that
 * changed meaning. The one case left: a second self-citation planted on the excused line itself.
 *
 * Expected to SHRINK as the fold slices run: the slice that moves one of these records removes its entry
 * in the same merge request. The sixth slice of #456 absorbed 0012 into 0002 and removed its entry (the
 * excused sentence was not carried into 0002); the seventh absorbed 0021 into 0003 and removed its entry
 * (that sentence was not carried into 0003 either); the eighth absorbed 0035 into 0008 and removed
 * its entry (the sentence was not carried into 0008), which leaves the list empty.
 */
export const PRE_FOLD_SELF_CITATIONS = [];

export const lineFree = (c) => describeCitation(c).replace(/:\d+ cites /, ' cites ');

/**
 * The fatal half of the fold arm: every self-citation the baseline does not account for, plus every
 * baseline entry that no longer has an occurrence to excuse.
 *
 * Matching consumes the baseline as a multiset, so the excuse is exactly as wide as what was there
 * before the first fold — a fold that drops a second self-citation into a record that already carried
 * one is caught, not absorbed by the existing entry.
 */
export function manufacturedSelfCitations(selfCites, baseline = PRE_FOLD_SELF_CITATIONS) {
  const remaining = [...baseline];
  const manufactured = [];
  const excused = [];
  for (const c of selfCites) {
    const at = remaining.findIndex(
      (e) => e.citation === lineFree(c) && (c.lineText ?? '').includes(e.line),
    );
    if (at === -1) manufactured.push(c);
    else {
      remaining.splice(at, 1);
      excused.push(c);
    }
  }
  return { manufactured, excused, staleExcuses: remaining };
}

/**
 * The gate itself: every citation in the repo, and the ones that name nothing.
 *
 * Returns rather than throws, so the caller decides what is fatal — the unit tests need to inspect
 * `crossRepo` and `selfCitations` without the call having already exited.
 */
export function auditFiles(repoRoot, files, adrDir) {
  const index = libraryIndex(adrDir);

  const methodOwnedFiles = [];
  const citations = files.flatMap((rel) => {
    let text;
    try {
      text = readFileSync(join(repoRoot, rel), 'utf8');
    } catch {
      return []; // a tracked path that is not readable text — nothing to cite from
    }
    const methodOwned = isMethodOwned(rel, text);
    if (methodOwned) methodOwnedFiles.push(rel);
    return scanText(text, rel).map((c) => ({ ...c, methodOwned }));
  });

  // Order matters and is the argument, not an implementation detail: a citation is only ever EXCUSED
  // after it has failed to resolve, and each excuse is returned as its own list. Nothing is dropped
  // on the floor — `dangling` is what is left once every excuse has been named, so widening an
  // excuse moves citations between reported lists rather than out of the report.
  //
  // Method-owned text is checked FIRST and exclusively: its citations name another library entirely,
  // so the markdown excuses below (struck, quoted, cross-repo) say nothing about them.
  const unresolved = citations.filter((c) => !resolves(c, index));
  const local = unresolved.filter((c) => !c.methodOwned);
  const isCrossRepo = (c) => c.kind === 'token' && CROSS_REPO_RE.test(c.lead);
  const excused = (c) => isCrossRepo(c) || c.struck || c.quoted;

  return {
    citations,
    // What is left once every excuse has been named. This is the only fatal list.
    dangling: local.filter((c) => !excused(c)),
    // Out of this library's scope (#855): reported, never resolved against `docs/adr/`.
    methodOwned: unresolved.filter((c) => c.methodOwned),
    methodOwnedFiles,
    crossRepo: local.filter(isCrossRepo),
    struck: local.filter((c) => c.struck && !isCrossRepo(c)),
    quoted: local.filter((c) => c.quoted && !c.struck && !isCrossRepo(c)),
    selfCitations: selfCitations(citations),
    selfCitationArm: manufacturedSelfCitations(selfCitations(citations)),
  };
}

/** The whole repo, in one call — what both the test and any future runner want. */
export function auditRepo(repoRoot, adrDir) {
  return auditFiles(repoRoot, trackedTextFiles(repoRoot), adrDir);
}

/** One citation, rendered for a failure message that a person can act on without opening the module. */
export const describeCitation = (c) =>
  `${c.file}:${c.line} cites ${c.kind === 'token' ? `ADR-${c.target}` : c.target}`;
