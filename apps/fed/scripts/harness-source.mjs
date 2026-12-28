// The pure half of the harness-inventory pipeline (#318, ADR-0043): read the dev-loop plugin's tree,
// turn it into components, and decide whether the committed manifest still matches them.
//
// Split from gen-harness.mjs for the same reason adr-source.mjs is split from gen-adrs.mjs: the
// generator writes a file, which is a side effect; everything that DECIDES what the inventory contains
// is logic and lives here, where it is testable against fixtures.
//
// WHY THIS EXISTS AT ALL, and it is not the usual "generated beats hand-typed" argument. The inventory's
// source of truth is `tedeuxx/phw`, a DIFFERENT repository — the only generated artifact on this site
// whose source is not in this repo. ADR-0043 records the whole trade. The short version is the
// motivating evidence: the specification for the first slice claimed 19 personas and 3 hooks, copied in
// good faith from a README diagram, and the tree said 6 and 4. A hand-typed table with a date on it
// would have recorded the date the wrong numbers were copied.
//
// THE SOURCE CHANGED ON 2026-12-27 (#884). Until then it was `tedeuxx/tadeumendonca-skills`, a plugin at
// the root of its repository, now archived. It is phw today, whose published plugin is one directory of a
// larger repository: `plugins/phw`. So this module takes the CHECKOUT and reads two places in it: the
// version at the root, everything else under PLUGIN_TREE.
//
// WHAT THIS MODULE READS AND WHAT IT DOES NOT. It reads IDENTITY — names, files, events, matchers,
// counts. It does not read the `description` frontmatter, and the manifest carries no gloss: the short
// label a diagram node shows is authored in the markdown fence, in each locale, and is NOT checked. That
// is the same honest limit ADR-0008 (*Diagrams compiled from Mermaid at build time*) states about its
// own guard — "The source is the guarantee, not the SVG": a check proves the source, never that an
// artifact describes it correctly.
import { readFileSync, readdirSync, existsSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * The directory that CONTAINS this repository — the one root a plugin tree may live under.
 *
 * Derived from this module's own location, never from an argument, so it cannot be widened by the same
 * input it is there to constrain. `realpathSync` because the comparison below is a string prefix and a
 * symlinked checkout (`/tmp` → `/private/tmp` on macOS is the everyday case) would otherwise fail a
 * containment it actually satisfies.
 */
export const WORKSPACE_ROOT = realpathSync(
  resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..'),
);

/** The repository the inventory is read from, as it is written in messages and matched in links. */
export const PLUGIN_REPO = 'tedeuxx/phw';

/** Where that repository keeps the plugin it publishes. A path inside the checkout, `/` on every OS. */
export const PLUGIN_TREE = 'plugins/phw';

/**
 * Resolve an operator-supplied plugin path AND validate it, in that order, in ONE place.
 *
 * This is the only door to every `fs` call below, and it is a door rather than a helper deliberately.
 * The validation already existed — `pluginPresent` — but it sat in the CALLERS, after their own
 * `resolve()`, which made it a check the fs calls did not have to pass through. SonarCloud read exactly
 * that shape and raised `jssecurity:S8707` three times (a path canonicalized from CLI-controlled data
 * reaching `readdirSync`/`statSync`/`readFileSync` unvalidated), and it was right about the structure
 * even though the input is a build script's own argument with no untrusted caller.
 *
 * So the fix is placement, not ceremony: the containment test now dominates the sinks instead of sitting
 * beside them. It also buys the thing this repo wants for its own sake — a wrong `PHW_REPO` fails by
 * NAME, at the entry point, instead of as an `ENOENT` three frames down inside a collector.
 *
 * WHAT CONTAINMENT MEANS HERE, since it is the part that could be over-tightened without noticing: the
 * plugin tree is either checked out INSIDE this repo (`.phw-checkout`, which is what the CI job does)
 * or sits BESIDE it (the workspace layout the two repos are developed in). Both are strictly under
 * `WORKSPACE_ROOT`, so one prefix covers them. A path anywhere else is refused rather than read.
 *
 * THE ONE PLACE THIS CONTRADICTS A HARNESS RULE, written down because the next person pays the same
 * round otherwise: the session scratchpad a harness hands an agent for throwaway files is NOT under
 * `WORKSPACE_ROOT`, so "check the drift against a detached worktree" is unsatisfiable from there — this
 * guard refuses the path before any read. Put the throwaway worktree beside this repo or inside it; that
 * is a location change, not a widening of this check, and widening it is the wrong fix.
 */
export function resolvePluginDir(raw) {
  const resolved = resolve(String(raw ?? ''));
  // Canonicalise where the path exists, so a symlink cannot point outside the root through a name that
  // textually sits inside it. Where it does not exist, the resolved form is all there is — and a
  // non-existent path is the caller's `pluginPresent` decision (skip or fail), not this one's.
  const canonical = existsSync(resolved) ? realpathSync(resolved) : resolved;
  if (!canonical.startsWith(WORKSPACE_ROOT + sep)) {
    throw new Error(
      `refusing to read a plugin tree outside the workspace: "${canonical}" is not under ${WORKSPACE_ROOT}. ` +
        `Check ${PLUGIN_REPO} out beside this repo, or inside it, and pass that path.`,
    );
  }
  return canonical;
}

/**
 * The ENFORCEMENT CLASS, against a closed set, exactly as `parseStatus` treats an ADR status.
 *
 * This is the one field on the manifest that is a CLAIM rather than an observation, and it is the claim
 * the diagram exists to make: a hook that refuses a tool call before it runs and a persona somebody has
 * to remember to dispatch are not the same kind of thing. Drawing them alike would assert a mechanism
 * that does not exist, on the one page whose credibility rests on declining to do that.
 *
 * - `denies`   — refuses before the act. The `PreToolUse` and `UserPromptSubmit` hooks.
 * - `advises`  — the JUDGEMENT it produces is enforced by nothing. EVERY persona, without exception —
 *                said without a count, so the sentence survives the next roster change.
 *
 *                Say precisely what that covers for `quality-assurance`, because two versions of this
 *                comment got it wrong. phw's `guard` hook refuses the commands of a deny list and does
 *                not know which agent is asking, so WHO may merge is a written rule, not a mechanism.
 *                And nothing anywhere checks whether the review was performed, or performed well.
 * - `documents`— neither denies nor advises; it removes a re-decision or reports state. The skill
 *                library, the commands a person types, and the `SessionStart` and `SubagentStart` hooks,
 *                which add context and cannot refuse anything.
 *
 * NOTE what is NOT in here: the CI gates. ADR-0043 classes them `denies` and they genuinely do refuse a
 * merge — but they live in THIS repo's `.github/workflows/`, not in the plugin, so they are not derived
 * and a manifest row for them would be an authored claim wearing a derived artifact's clothes. They are
 * already drawn, as `Mechanical gates`, in the flow diagram this one complements.
 */
const ENFORCEMENT = ['denies', 'advises', 'documents'];

/**
 * The class of a component, from its kind — and for a hook, from its EVENT.
 *
 * Keyed on the event and not on "hook", deliberately. "Hooks deny" is false for most of them:
 * `SessionStart` runs once at session start and has no tool call to refuse. Collapsing them into one
 * class would publish the stronger claim about scripts that cannot make it, which is the same defect
 * in miniature as drawing personas like hooks.
 *
 * A closed map that THROWS. A kind or an event this does not know is either a typo or a change to the
 * practice; both are things a person should hear about, and neither should quietly become a diagram node.
 */
const ENFORCEMENT_BY_SHAPE = {
  'hook:PreToolUse': 'denies',
  // `UserPromptSubmit` — phw's `prompt` check. Read in the script, not inferred from the event:
  // `src/hooks/pattern-check.js prompt` ends with exit 2 when the prompt holds a credential, and the
  // turn does not start.
  'hook:UserPromptSubmit': 'denies',
  'hook:SessionStart': 'documents',
  // `SubagentStart` prints the same working rules into a subagent's context. The event is listed "Can
  // Block: No" upstream, so `denies` would assert a mechanism it does not have.
  'hook:SubagentStart': 'documents',
  // `Stop` AND `SubagentStop` ARE ABSENT ON PURPOSE. Both events CAN block, so their class is a claim
  // about a script and not about the event. The rows that were here described two scripts of the retired
  // plugin; phw registers neither event, and the day it does, the throw below sends someone to read that
  // script instead of inheriting an answer about another one (#884).
  persona: 'advises',
  'skill-library': 'documents',
  command: 'documents',
};

/**
 * THE THROW IS KEPT, AND THE MESSAGE IS WHAT CHANGES (#294 follow-up).
 *
 * The coupling is real and worth naming plainly: phw cannot adopt a new hook event without
 * turning this repo red, and the red lands on whichever PR here runs next — an author who did not
 * cause it. The obvious relief is a default class with a warning. It is refused, for one reason that
 * outranks the convenience:
 *
 * `enforcement` is the one field on this manifest that is a CLAIM rather than an observation, and it
 * is published — `/architecture` draws it. A default would have to guess, and the guess is wrong in
 * the direction that matters: `Stop` is an event whose scripts CAN block, and a
 * `PermissionDecision`-shaped event added later would be `denies`. Defaulting them to `documents`
 * publishes a weaker mechanism than the harness has; defaulting to `denies` publishes a stronger one
 * than it has. Both are the exact defect this map's own header says it exists to prevent — asserting a
 * mechanism that does not exist, on the page whose credibility rests on declining to do that — and a
 * warning in a CI log is not read by the person reading the page. A loud red is recoverable in one
 * edit; a quiet mis-description ships and is believed.
 *
 * So the fix is to make the red CHEAP rather than to make it soft: the message now carries the file,
 * the constant, the closed set of classes, and the rule for choosing between them — everything the
 * next person needs, without having to find this module first.
 */
export function enforcementFor(kind, event) {
  const key = kind === 'hook' ? `hook:${event}` : kind;
  const cls = ENFORCEMENT_BY_SHAPE[key];
  if (!cls) {
    throw new Error(
      `unrecognised harness component shape: "${key}"\n\n` +
        'The plugin ships a component this repo has no enforcement class for. That is expected when\n' +
        `\`${PLUGIN_REPO}\` adopts a new hook event or component kind — the map is closed on\n` +
        'purpose, so a new shape is announced rather than silently defaulted onto a published diagram.\n\n' +
        `FIX: add a "${key}" row to ENFORCEMENT_BY_SHAPE in apps/fed/scripts/harness-source.mjs, then\n` +
        `run \`npm --prefix apps/fed run gen-harness\` and commit the regenerated manifest.\n\n` +
        `CHOOSING THE CLASS — classify by WHAT THE SCRIPT DOES, never by the event's name:\n` +
        '  denies    — it refuses the act before it happens (blocks a tool call, or blocks the turn).\n' +
        '  advises   — it produces a judgement that nothing enforces.\n' +
        '  documents — it removes a re-decision or reports state; it refuses nothing.\n' +
        'Read the script end to end first. An event that CAN block does not mean this script does: check\n' +
        'for a `decision` field and for `exit 2` before writing `denies`.',
    );
  }
  return cls;
}

/**
 * Validate an enforcement value read back from the COMMITTED manifest.
 *
 * `enforcementFor` guards the generator; this guards the file. The manifest is committed, so a hand-edit
 * or a bad merge can put anything in that field, and the page would then draw a class nothing defines —
 * the same hole `adrRecords` closes by re-sorting an artifact its generator already sorted.
 */
export function assertEnforcement(value) {
  if (!ENFORCEMENT.includes(value)) {
    throw new Error(
      `unrecognised harness enforcement class: "${String(value).slice(0, 40)}" — expected one of ${ENFORCEMENT.join(', ')}`,
    );
  }
  return value;
}

/**
 * phw's RELEASED version, from the `package.json` at the root of its repository (#345, #884).
 *
 * This is the one value in this module that is not an inventory fact: it is published on `/portfolio`'s
 * `phw` card as a tag, linked to that release's notes. It lives HERE, beside the inventory readers,
 * because it is the same act — reading the sibling tree — and because the pure/shell split this file
 * exists for applies to it unchanged: the read and the validation are logic, the write is a side effect
 * and stays in gen-harness.mjs.
 *
 * It takes the CHECKOUT, not the plugin tree: `plugins/phw` carries no version of its own.
 *
 * NO `v` PREFIX, asserted rather than tolerated. `pluginReleaseUrl` in src/lib/version.ts builds
 * `/releases/tag/v${version}`, so a stored `v13.2.0` would produce `/releases/tag/vv13.2.0` — a link that
 * 404s for a reader while every string involved looks plausible in a diff. The generator is the only
 * thing that writes the artifact, so this is where the shape is decided, and `check-harness-drift.mjs`
 * re-validates what was written for the same reason `assertEnforcement` re-validates the manifest: a
 * committed file can be hand-edited.
 */
export function readPluginVersion(repoDir) {
  const file = join(repoDir, 'package.json');
  if (!existsSync(file)) {
    throw new Error(
      `no package.json at ${file} — ${PLUGIN_REPO} carries its version in the one at its root, so either ` +
        'the path is not a checkout of it or that repo changed shape.',
    );
  }
  // RETURN THE VALIDATOR'S RETURN, never the binding it was handed. `assertPluginVersion(v); return v`
  // reads as equivalent and is not: the anchored regex then sits BESIDE the dataflow path rather than on
  // it, so raw file content still reaches every consumer. Sonar's taint engine said so before a human
  // did — two CRITICAL `jssecurity:S8689`, tracing `readFileSync` here to the `console` calls in
  // `gen-harness.mjs` and `check-harness-drift.mjs`. The validation was real and the value was not the
  // validated one, which is the same defect shape as an assertion that cannot fail.
  return assertPluginVersion(JSON.parse(readFileSync(file, 'utf8')).version, file);
}

/**
 * Validate a plugin version string, wherever it came from — the sibling tree or the committed artifact.
 *
 * Separate from the read so the drift check can apply it to a value it did NOT read from disk, which is
 * the case that matters: with the deploy-time override present, a malformed committed default is never
 * evaluated in production and would surface only in a fork's build.
 */
export function assertPluginVersion(value, source = 'the plugin version') {
  // REBUILT FROM THE CAPTURE GROUPS, not returned as given, and that is the whole point of this shape.
  //
  // The first version tested with `.test()` and returned `value`. Correct-looking, and it left two
  // defects. Sonar's taint engine refused it twice (`jssecurity:S8689`) and the reason it gives is the
  // real one rather than a scanner quirk: a throw-guard is not a sanitizer, because `RegExp.test`
  // returns a boolean that is discarded and the function hands back the binding it was given. Taint
  // clears on TRANSFORMATION, never on testing — the value that reaches the caller is byte-identical to
  // the one that came off disk, so nothing downstream can tell they are different.
  //
  // The second defect is independent of any scanner and nobody had spotted it: the test ran against
  // `String(value ?? '')` while the RETURN was `value` — the original. A non-string that stringifies to
  // a valid version passed the check and left this function still a non-string.
  //
  // Reconstructing from the groups fixes both at once. What comes back is provably three numeric runs
  // joined by dots, built here, and provably a string.
  const groups = /^(\d+)\.(\d+)\.(\d+)$/.exec(String(value ?? ''));
  if (!groups) {
    throw new Error(
      `unusable plugin version "${String(value).slice(0, 40)}" from ${source} — expected bare X.Y.Z ` +
        'with no `v` prefix (the `v` is added by the URL builder).',
    );
  }
  const [, major, minor, patch] = groups;
  return `${major}.${minor}.${patch}`;
}

/** Is there a plugin tree at this path? The caller decides whether that is a skip or a failure. */
export function pluginPresent(pluginDir) {
  return existsSync(join(pluginDir, 'agents')) && existsSync(join(pluginDir, 'hooks', 'hooks.json'));
}

const mdIn = (dir) => readdirSync(dir).filter((f) => f.endsWith('.md')).sort();

/**
 * The skills a brief preloads, from its `skills:` list, in the order it lists them.
 *
 * A STRING and not an array: `diffAgainstManifest` compares fields with `!==`, and two arrays with the
 * same items are never `===`. `none` is written out for a brief that preloads nothing, so an empty cell
 * cannot be mistaken for one nobody read.
 */
function preloadsOf(text) {
  const list = /^skills:[ \t]*\n((?:[ \t]+-[ \t]*\S+[ \t]*\n)+)/m.exec(text)?.[1] ?? '';
  return [...list.matchAll(/-[ \t]*(\S+)/g)].map((m) => m[1]).join(' · ') || 'none';
}

/**
 * The personas, from `agents/*.md` frontmatter.
 *
 * `preloads` is on the row since #884: the persona table on /architecture prints it, and until the plugin
 * and the installed method became one source no job here could read it.
 *
 * The `name:` field is read from the document and compared against the FILENAME, and they must agree —
 * the same assertion `parseRecord` makes about an ADR's heading versus its file. Claude Code dispatches
 * by the frontmatter name while a reader finds the persona by its path; those two can disagree, and this
 * is the only place positioned to notice.
 */
export function collectPersonas(pluginDir) {
  const dir = join(pluginDir, 'agents');
  return mdIn(dir).map((f) => {
    const text = readFileSync(join(dir, f), 'utf8');
    const declared = /^name:\s*(\S+)\s*$/m.exec(text)?.[1];
    if (!declared) throw new Error(`agents/${f}: no \`name:\` in the frontmatter`);
    const fromFile = basename(f, '.md');
    if (declared !== fromFile) {
      throw new Error(`agents/${f}: frontmatter says "${declared}", filename says "${fromFile}"`);
    }
    return {
      kind: 'persona',
      id: declared,
      file: `agents/${f}`,
      preloads: preloadsOf(text),
      enforcement: enforcementFor('persona'),
    };
  });
}

/** One file of the plugin, then at most one argument. See *What names a hook* below. */
const HOOK_COMMAND = /\$\{CLAUDE_PLUGIN_ROOT\}"?\/([^"\s]+)"?(?:[ \t]+([\w-]+))?$/;

/**
 * The hooks, from `hooks/hooks.json` — the WIRING file, not the scripts directory.
 *
 * The COUNT is deliberately not written here. Naming it in prose is what drifted last time and it would
 * drift again on the next hook; the number belongs in the derived manifest, which is regenerated, and
 * nowhere else. `check-harness-drift` is the thing that keeps it honest.
 *
 * Counting a scripts directory would inventory files; counting the wiring inventories what is actually
 * registered, which is the thing the diagram claims. The drift that motivated this is dated in ADR-0043:
 * a README drew three hooks while `hooks.json` registered four.
 *
 * WHAT NAMES A HOOK (#884). phw registers one runner several times, `run.sh guard`, `run.sh push`, and
 * prints a JSON file with `cat` for the others. So the id is the runner's ARGUMENT where there is one and
 * the file's name where there is none. Naming them all `run.sh` would be true of the file and would hide
 * the one fact a reader wants, which check is registered. A command this cannot read that way throws:
 * an id guessed from an unknown shape would be drawn on a public page.
 *
 * `matcher` is carried because it is half of what a `PreToolUse` hook IS — a guard re-pointed from `Bash`
 * to something else is present on both sides with a different field, which is exactly the `changed` case
 * a set comparison cannot see.
 */
export function collectHooks(pluginDir) {
  const wiring = JSON.parse(readFileSync(join(pluginDir, 'hooks', 'hooks.json'), 'utf8'));
  const out = [];
  for (const [event, groups] of Object.entries(wiring.hooks ?? {})) {
    for (const group of groups) {
      for (const hook of group.hooks ?? []) {
        const read = HOOK_COMMAND.exec(String(hook.command).trim());
        if (!read) {
          throw new Error(
            `hooks/hooks.json registers a command on ${event} that this reader cannot name: ` +
              `"${String(hook.command).slice(0, 80)}". Expected one file of the plugin and at most one argument.`,
          );
        }
        const [, file, check] = read;
        out.push({
          kind: 'hook',
          id: check ?? basename(file),
          file,
          event,
          // `null` rather than absent: an event with no matcher (SessionStart) and an event whose
          // matcher was DELETED must not serialise identically, or the deletion is invisible to `changed`.
          matcher: group.matcher ?? null,
          enforcement: enforcementFor('hook', event),
        });
      }
    }
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * The skill library's directory, or a throw that names what is there instead.
 *
 * Absent and not-a-directory are refused in ONE place, so no reader downstream can answer "no skills"
 * for a tree that lost them: zero agrees with every comparison.
 */
function skillsDirOf(pluginDir) {
  const dir = join(pluginDir, 'skills');
  if (!existsSync(dir)) {
    throw new Error(`no skills/ directory at ${pluginDir} — the skill library is what the inventory counts.`);
  }
  if (!statSync(dir).isDirectory()) {
    throw new Error(
      `${dir} exists and is not a directory. The skill library is a directory of skill directories, ` +
        'and guessing what a file by that name meant is how a wrong count ships.',
    );
  }
  return dir;
}

// ── WHAT MAKES A SKILL LOADABLE: DECLARATION, NOT DEPTH (measured on the retired plugin) ───────────────────
//
// The retired plugin once shipped its library two levels deep, `skills/<family>/<name>/SKILL.md`, and
// declared it in `plugin.json`. phw ships one level and declares nothing. The rule below reads both, and
// it stays because it is Claude Code's own registration rule and not either plugin's shape.
//
// THE OBVIOUS FIX IS THE WRONG ONE, and the measurement is what says so. Teaching the walker a second
// level — or teaching it to walk to any depth — encodes DEPTH as the thing that decides whether Claude
// Code can load a skill. It is not. Measured 2026-08-10, treatment against control, one variable, with
// two byte-identical trees differing only in `.claude-plugin/plugin.json`:
//
//   · `skills/fam/nested/SKILL.md`, plugin.json carrying a `skills` array naming it → RESOLVED.
//   · `skills/fam/nested/SKILL.md`, no `skills` array, same tree            → SKILL-NOT-AVAILABLE.
//   · `skills/flatctl/SKILL.md`,    no `skills` array, same tree            → RESOLVED.
//
// So the rule is: with a `skills` array, whatever it DECLARES is loadable, at any depth. Without one,
// only the top level of `skills/` auto-registers. A depth-walking collector would count a nested skill
// that no array declares — publishing a capability the plugin does not have, which is the precise error
// ADR-0043 exists to prevent, arrived at from the opposite direction.
//
// THEREFORE THE DECLARED ARRAY IS THE SOURCE where it exists. It is a manifest the plugin publishes
// about itself, and it answers the question this module is actually asking — what can be loaded — which
// the tree can only ever approximate. The walk survives as the FALLBACK, for a plugin with no array,
// where it is not an approximation but exactly the registration rule.
//
// BOTH DIRECTIONS ARE CHECKED when an array is present, for the same reason `diffAgainstManifest`
// compares three ways rather than two: a declared path with no `SKILL.md` is a broken declaration, and a
// skill in the tree that the array does not name is authored-but-unregistered. Counting the second
// silently would under-report the library; ignoring the first would over-report it. Both are refused,
// and every offender is named in one throw rather than the first one found.

/** The plugin's own manifest. `null` where it is absent — that is the fallback path, not an error. */
function pluginManifestOf(pluginDir) {
  const file = join(pluginDir, '.claude-plugin', 'plugin.json');
  if (!existsSync(file)) return null;
  let parsed;
  try {
    parsed = JSON.parse(readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(
      `.claude-plugin/plugin.json is not valid JSON (${err.message}). It is the plugin's own manifest ` +
        'and the inventory is derived from it, so a tree that cannot be parsed is refused rather than ' +
        'quietly falling back to walking the directory, which would report a different number.',
    );
  }
  return parsed;
}

/**
 * The IDENTITY of a declared path — what the filesystem resolves it to, where that is knowable.
 *
 * THE BUG THIS EXISTS TO CLOSE, measured rather than reasoned: the dedupe below compared the declared
 * STRING while `verifyDeclaredSkills` resolves a PATH, so two spellings of one directory satisfied both
 * cross-checks and published a count of 2 for a tree holding 1. Three spellings were measured doing it —
 * `skills//<name>`, `skills/<fam>/./<name>` and, on a case-insensitive filesystem, `skills/VPC` beside
 * `skills/vpc`. None is exotic; a hand-edited manifest produces the first two by accident.
 *
 * So the two directions are made to compare the same object. Segment normalisation collapses the empty
 * and `.` segments — that part is platform-independent and is done on the string. CASE is not, and must
 * not be: `skills/VPC` and `skills/vpc` are two different directories on Linux and one on macOS, so
 * lower-casing here would invent a collision on the platform where none exists. The filesystem's own
 * answer is the only correct arbiter, which is what `realpathSync` asks it.
 *
 * WHAT THAT LEAVES, said plainly rather than implied away: the case variant is refused on BOTH platforms
 * but with DIFFERENT sentences — macOS resolves it to the same real path and reports it as declared
 * twice; Linux cannot resolve it at all and `verifyDeclaredSkills` reports it as declared and missing.
 * Two messages, one verdict, and the verdict is the property that matters: no platform reports a green
 * count of 2. A single shared sentence would need a case-insensitive comparison, which is the thing that
 * would be wrong on Linux.
 *
 * A path that does not resolve gets its normalised string as its key. That is deliberate: non-existence
 * is `verifyDeclaredSkills`'s finding and its message is the better one, so this must not pre-empt it —
 * it only has to keep two unresolvable spellings from colliding into one.
 */
function declaredIdentity(pluginDir, segments) {
  const norm = segments.join('/');
  const exact = exactPathOf(pluginDir, segments);
  if (exact === null) return { key: norm, real: null };
  try {
    const real = realpathSync(exact);
    return { key: real, real };
  } catch {
    return { key: exact, real: null };
  }
}

/**
 * Walk a declared path segment by segment, matching each name against its parent's DIRECTORY LISTING —
 * `null` where any segment is not spelled exactly that way.
 *
 * THE LISTING, NOT `existsSync`, and not `realpathSync` either. This is the third site in this module
 * where that distinction decides the answer, and the first two only guarded the `SKILL.md` filename:
 * macOS resolves names case-insensitively and Linux does not, so `skills/…/VPC` beside `skills/…/vpc`
 * EXISTS on a laptop and does not in CI. Measured on this slice, and it is the reason this helper exists
 * rather than a `realpathSync` call: **macOS `realpath` does not canonicalise case** — handed the `VPC`
 * spelling it returns `VPC`, so a resolved-path identity saw two different paths and passed the pair
 * straight through to a count of 2. An exact listing comparison answers the same on both platforms, so
 * the case variant is refused with ONE sentence everywhere: declared, and not in the tree.
 */
function exactPathOf(pluginDir, segments) {
  let cur = pluginDir;
  for (const segment of segments) {
    let entries;
    try {
      entries = readdirSync(cur);
    } catch {
      return null;
    }
    if (!entries.includes(segment)) return null;
    cur = join(cur, segment);
  }
  return cur;
}

/**
 * Is a resolved declared path actually inside the plugin's own `skills/` tree?
 *
 * `resolvePluginDir` canonicalises the plugin ROOT and argues the containment case at length; nothing
 * applied the same argument one level in, so a `skills/<name>` symlink pointing anywhere on the disk was
 * followed and counted. Measured: a symlink out of the tree holding a `SKILL.md` was counted as a skill.
 * The effect is a wrong count rather than a read of anything secret — this module only ever asks whether
 * a directory listing contains `SKILL.md` — but it is the same containment claim, unenforced.
 *
 * Compared as a real path against a real path, with the separator appended so a sibling directory whose
 * name merely STARTS with `skills` cannot pass as a child of it.
 */
function withinSkillsTree(pluginDir, real) {
  const dir = skillsDirOf(pluginDir);
  if (dir === null) return true;
  const root = realpathSync(dir);
  return real === root || real.startsWith(root + sep);
}

/**
 * The skill paths a plugin DECLARES, normalised — or `null` where it declares none.
 *
 * `null` and `[]` are different answers and the caller treats them differently: no array at all means
 * "fall back to the registration rule for an undeclared tree", while an array that is present and empty
 * is a plugin claiming to publish no skills, which is a real and failing state rather than a fallback.
 *
 * The entries in the live tree are `./skills/<family>/<name>` — DIRECTORY paths with a `./` prefix, not
 * paths to `SKILL.md`. Asserted here rather than assumed, because a reader who expects the file form
 * writes a check that never matches and a count that is silently zero.
 */
export function declaredSkillPaths(pluginDir) {
  const manifest = pluginManifestOf(pluginDir);
  if (manifest === null || manifest.skills === undefined) return null;
  if (!Array.isArray(manifest.skills)) {
    throw new TypeError(
      `.claude-plugin/plugin.json has a \`skills\` field that is not an array (got ${typeof manifest.skills}). ` +
        'Claude Code reads it as a list of skill directories; anything else is a malformed manifest.',
    );
  }

  const seen = new Set();
  const bad = [];
  const paths = [];
  for (const raw of manifest.skills) {
    const outcome = classifyDeclaredSkillPath(pluginDir, raw, seen);
    if (outcome.bad !== undefined) {
      bad.push(outcome.bad);
    } else {
      paths.push(outcome.path);
    }
  }

  if (bad.length > 0) {
    throw new Error(
      `.claude-plugin/plugin.json declares ${bad.length} unusable skill path(s):\n  ${bad.join('\n  ')}`,
    );
  }
  return paths.sort((a, b) => a.localeCompare(b));
}

/**
 * Strip a leading `./` and any trailing `/`s without a regex — `/\/+$/` reads as trivial but a
 * quantifier anchored only at the end is exactly the shape static analysis flags for super-linear
 * backtracking risk, and there was no reason to keep it once a manual scan reads just as plainly.
 */
function stripPathAdornments(raw) {
  let cleaned = raw.trim();
  if (cleaned.startsWith('./')) cleaned = cleaned.slice(2);
  let end = cleaned.length;
  while (end > 0 && cleaned[end - 1] === '/') end -= 1;
  return cleaned.slice(0, end);
}

/**
 * Classify ONE entry of `plugin.json`'s `skills` array — pulled out of `declaredSkillPaths` so this
 * branch-heavy per-entry logic counts against its own Cognitive Complexity budget instead of stacking
 * onto the loop that calls it once per manifest entry.
 */
function classifyDeclaredSkillPath(pluginDir, raw, seen) {
  if (typeof raw !== 'string' || raw.trim() === '') {
    return { bad: `${JSON.stringify(raw)} is not a non-empty string` };
  }
  // `./skills/x/y` and `skills/x/y` are the same declaration and must not count twice — and so are
  // `skills//x/y` and `skills/x/./y`, which is why the empty and `.` segments are DROPPED rather than
  // merely tolerated. The normalised form is what both directions compare, including the
  // `declared.includes(...)` test in `verifyDeclaredSkills`: leaving `skills//x` in the list there
  // meant the tree's `skills/x` matched a different entry and the undeclared check stayed quiet.
  const cleaned = stripPathAdornments(raw);
  const segments = cleaned.split('/').filter((s) => s !== '' && s !== '.');
  const norm = segments.join('/');
  if (cleaned.startsWith('/') || segments.includes('..')) {
    return { bad: `${raw} escapes the plugin tree` };
  }
  if (segments[0] !== 'skills' || segments.length < 2) {
    // Refused rather than widened. The component this emits claims `file: "skills"`, and a declared
    // skill living somewhere else would make that claim false while the count still looked right.
    // Widening the inventory to cover it is a shape decision for the ADR library, not something to
    // settle by loosening a condition in a derivation script.
    return { bad: `${raw} is not under skills/ — the inventory publishes this library as \`skills\`` };
  }
  const { key, real } = declaredIdentity(pluginDir, segments);
  if (real !== null && !withinSkillsTree(pluginDir, real)) {
    return { bad: `${raw} resolves to ${real}, outside the plugin's skills/ tree` };
  }
  if (seen.has(key)) {
    return { bad: `${raw} is declared more than once — it resolves to the same directory as another entry` };
  }
  seen.add(key);
  return { path: norm };
}

/**
 * Every directory under `skills/` that HOLDS a `SKILL.md`, at any depth, as `skills/…` paths.
 *
 * Used only to cross-check the declared array — never as the count itself, which is the whole argument
 * above. It does NOT descend into a directory that already has a `SKILL.md`: a skill's own supporting
 * files are the capability the directory form buys (`skills/vpc/reference/…`), and treating them as
 * candidate skills is the mistake the flat reader was explicitly written to avoid.
 *
 * `readdirSync(...).includes('SKILL.md')` and NOT `existsSync(join(dir, 'SKILL.md'))`, at this depth as
 * at the last one. macOS resolves names case-insensitively and Linux does not, so the `existsSync`
 * spelling answers TRUE on the author's laptop and FALSE in the `harness-drift` job for a tree shipping
 * `skill.md` — the same tree, two verdicts, and the green one is the one the author sees.
 */
export function skillDirsInTree(dir, prefix = 'skills') {
  const out = [];
  for (const entry of readdirSync(dir).filter((e) => !e.startsWith('.')).sort()) {
    const full = join(dir, entry);
    if (!statSync(full).isDirectory()) continue;
    if (readdirSync(full).includes('SKILL.md')) {
      out.push(`${prefix}/${entry}`);
    } else {
      out.push(...skillDirsInTree(full, `${prefix}/${entry}`));
    }
  }
  return out;
}

/**
 * The skills a plugin with NO `skills` array registers: the top level of `skills/`, and nothing below it.
 *
 * THE REFUSAL MESSAGE IS THE MEASURED CLAIM, not the old one. It used to say the offenders were entries
 * "Claude Code cannot load as a skill", which is FALSE of the shape that actually arrived — the plugin's
 * five family directories load perfectly well, because its manifest declares every skill inside them.
 * A refusal whose stated reason is untrue teaches the next reader the wrong rule, and the wrong rule
 * here is exactly the one that would send them off to write a depth-walking collector.
 *
 * So it now says the thing that is true AND checkable in this branch: there is no `skills` array, and
 * without one only the top level registers. The fix it names is the fix that works — declare them.
 */
function autoRegisteredSkills(dir) {
  const names = [];
  const wrong = [];
  for (const entry of readdirSync(dir).filter((e) => !e.startsWith('.')).sort()) {
    if (!statSync(join(dir, entry)).isDirectory()) {
      wrong.push(`skills/${entry} is a file — a skill is a directory holding SKILL.md`);
      // `readdirSync(...).includes('SKILL.md')` and NOT `existsSync(join(..., 'SKILL.md'))`, which is
      // the spelling that reads identically and is not. macOS is case-insensitive by default and Linux
      // is not, so a plugin shipping `skill.md` would resolve here on a laptop and fail in the CI job —
      // the same tree, two verdicts, and the one that is green is the one an author sees. An exact
      // string comparison against the directory listing answers the same question on both.
    } else if (!readdirSync(join(dir, entry)).includes('SKILL.md')) {
      wrong.push(`skills/${entry}/ has no SKILL.md`);
    } else {
      names.push(entry);
    }
  }

  if (wrong.length > 0) {
    throw new Error(
      `.claude-plugin/plugin.json declares no \`skills\` array, and without one Claude Code registers ` +
        `only skills/<name>/SKILL.md — the top level and no deeper. ${wrong.length} entr(ies) are not ` +
        `at that shape, so this plugin does not register them:\n  ${wrong.join('\n  ')}\n` +
        'Either move them to the top level, or declare them in the `skills` array, which makes a skill ' +
        'loadable at any depth (measured: a nested skill resolved when the array named it and did not ' +
        'when the array was absent, in two otherwise byte-identical trees).',
    );
  }
  return names;
}

/**
 * The skills a plugin DECLARES, verified against the tree in BOTH directions.
 *
 * Returns the declared paths, which are the inventory. The two refusals are different defects and are
 * reported as different sentences rather than pooled into one count: a declaration with nothing behind
 * it is a manifest that over-claims, and a skill the manifest does not name is one the plugin wrote and
 * cannot load. A reader has to know which they have, because the fixes are opposite.
 */
function verifyDeclaredSkills(dir, declared) {
  const broken = [];
  for (const path of declared) {
    // `path` is `skills/<…>`; `dir` already IS `<plugin>/skills`, so drop the leading segment.
    const segments = path.split('/').slice(1);
    const full = join(dir, ...segments);
    // RESOLVED THROUGH THE LISTING rather than with `existsSync`, which is the same case trap this
    // function already guards one level down for `SKILL.md` and did not guard for the directory path
    // itself. `existsSync` answers TRUE on macOS for a declared `VPC` over a tree holding `vpc` and
    // FALSE in CI — the same manifest, two verdicts, and the green one is the author's. Now both say
    // the same thing.
    if (exactPathOf(dir, segments) === null) {
      broken.push(`${path} is declared and does not exist in the tree`);
    } else if (!statSync(full).isDirectory()) {
      broken.push(`${path} is declared and is a file — a skill is a directory holding SKILL.md`);
    } else if (!readdirSync(full).includes('SKILL.md')) {
      // Same exact-listing comparison as above, and for the same reason, one level deeper.
      broken.push(`${path} is declared and holds no SKILL.md`);
    }
  }
  if (broken.length > 0) {
    throw new Error(
      `.claude-plugin/plugin.json declares ${broken.length} skill(s) that the tree does not back:\n  ` +
        `${broken.join('\n  ')}\n` +
        'A declared path with no SKILL.md behind it is a manifest that over-claims — Claude Code would ' +
        'register nothing for it, while the inventory /architecture publishes counted it.',
    );
  }

  const undeclared = skillDirsInTree(dir).filter((p) => !declared.includes(p));
  if (undeclared.length > 0) {
    throw new Error(
      `skills/ holds ${undeclared.length} skill(s) that .claude-plugin/plugin.json does not declare:\n  ` +
        `${undeclared.join('\n  ')}\n` +
        'Once a plugin declares a `skills` array, that array is what Claude Code registers, so a skill ' +
        'the array omits is authored and NOT loadable. Counting it would publish a capability the ' +
        'plugin does not have; skipping it silently would let the library shrink with no signal.',
    );
  }
  return declared;
}

/**
 * Every skill this plugin can load, as plugin-relative paths — the one list both readers below share.
 *
 * Where the plugin declares a `skills` array, it is what the array DECLARES, cross-checked against the
 * tree in both directions. Where it declares none, it is the top level of `skills/`, which is exactly
 * what Claude Code auto-registers. An existing library that holds nothing throws, for the vacuous-pass
 * reason this module keeps paying for: zero satisfies every downstream comparison perfectly.
 */
function loadableSkills(pluginDir) {
  const declared = declaredSkillPaths(pluginDir);
  const dir = skillsDirOf(pluginDir);
  const paths =
    declared === null ? autoRegisteredSkills(dir).map((name) => `skills/${name}`) : verifyDeclaredSkills(dir, declared);
  if (paths.length === 0) {
    throw new Error(
      'skills/ exists and holds no skill at all. A zero count agrees with every comparison downstream, ' +
        'so an empty library would publish an inventory of nothing under a green build.',
    );
  }
  return paths;
}

/**
 * The skill library, as ONE component with a count — not one row per skill.
 *
 * THE GRANULARITY IS THE DECISION HERE. One count moves when the library's SIZE moves; one id per skill
 * would move whenever anybody renames one, and ADR-0043's accepted cost is that a merge over there
 * reddens the next PR HERE, from an author who did not cause it. What that costs, said plainly: a skill
 * RENAMED with the count unchanged is invisible to the drift check, unless a person types it, because
 * those are named one by one in `collectCommands`.
 *
 * THE COUNT INCLUDES THE COMMANDS. In phw a command IS a skill, so the two rows overlap by construction
 * and the page has to say so rather than let a reader add them up.
 */
export function collectSkills(pluginDir) {
  return [
    {
      kind: 'skill-library',
      id: 'skills',
      file: 'skills',
      skills: loadableSkills(pluginDir).length,
      enforcement: enforcementFor('skill-library'),
    },
  ];
}

/** The frontmatter block of a SKILL.md, or a throw: no block means Claude Code reads no fields from it. */
function frontmatterOf(pluginDir, path) {
  const text = readFileSync(join(pluginDir, ...path.split('/'), 'SKILL.md'), 'utf8');
  const block = /^---\n([\s\S]*?)\n---\n/.exec(text)?.[1];
  if (block === undefined) throw new Error(`${path}/SKILL.md: no frontmatter block`);
  return block;
}

/**
 * The commands a person types: the skills that do not opt out of it (#884).
 *
 * phw ships no `commands/` directory. Its commands are skills, and Claude Code lets a person type any
 * skill unless its frontmatter says `user-invocable: false`, so that line is what separates the two. A
 * `commands/` directory is still a shape Claude Code loads, so one that appears is refused rather than
 * left out of the inventory without a word.
 */
export function collectCommands(pluginDir) {
  if (existsSync(join(pluginDir, 'commands'))) {
    throw new Error(
      `${pluginDir} has a commands/ directory. ${PLUGIN_REPO} ships its commands as skills, and this reader ` +
        'counts only those, so the inventory would leave these out. Teach collectCommands to read them.',
    );
  }
  return loadableSkills(pluginDir)
    .filter((path) => !/^user-invocable:\s*false\s*$/m.test(frontmatterOf(pluginDir, path)))
    .map((path) => ({
      kind: 'command',
      id: basename(path),
      file: path,
      enforcement: enforcementFor('command'),
    }));
}

/** Fixed rather than alphabetical: the manifest is reviewed as a diff, and kind-grouped reads. */
const KIND_ORDER = ['hook', 'persona', 'skill-library', 'command'];

export function collectComponents(pluginDir) {
  const all = [
    ...collectHooks(pluginDir),
    ...collectPersonas(pluginDir),
    ...collectSkills(pluginDir),
    ...collectCommands(pluginDir),
  ];
  return all.sort(
    (a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.id.localeCompare(b.id),
  );
}

/** A component's identity across the two sides of the comparison, WITHOUT the registration. `id` alone
 *  collides: nothing stops a persona and a command from sharing a name.
 *
 *  This is the coarser of the two identities and it is deliberately NOT exported. It has exactly one job
 *  — pairing an orphaned row with a missing one in the re-point pass below — and a caller reaching for it
 *  to compare components would reintroduce the collision the key beneath it exists to remove. */
const componentIdentity = (c) => `${c.kind}:${c.id}`;

/**
 * THE KEY IDENTIFIES A REGISTRATION, NOT A FILE — and for a hook the event is part of that identity.
 *
 * THE DEFECT THIS CLOSES (#611), stated first because its SHAPE is worth more than the fix. `preflight.sh`
 * is registered TWICE in the plugin's `hooks.json`, on two events, with a different enforcement class on
 * each. Under the previous `kind:id` key both registrations collapsed onto one `hook:preflight.sh`,
 * `new Map(...)` below silently kept the LAST, and the FIRST then compared different from it on every run:
 * `~ hook preflight.sh changed shape`, forever, and IMMUNE TO REGENERATION — `gen-harness` writes both
 * rows faithfully and the reader collapses them again. Measured by regenerating and re-running, which
 * reproduced it unchanged.
 *
 * IT SURVIVED EIGHT DAYS BEHIND AN UNRELATED THROW, and none of the four key assertions in this module's
 * suite could have caught it, because every one of them keyed a script registered exactly ONCE. A fifth
 * assertion lands with this change and reddens on the collision itself rather than on its symptom.
 *
 * WHAT THIS TRADES, said plainly because it is a real loss and not a free win. Under `kind:id` a hook
 * RE-POINTED from one event to another surfaced as `~ changed` — one row, present on both sides, one field
 * moved. Under this key it is a different key on each side, so the raw comparison sees a row that vanished
 * and an unrelated row that arrived. Those semantics did not go away; they MOVED INTO THE REPORT, where
 * the pass at the end of `diffAgainstManifest` pairs an orphaned row with a missing one sharing a
 * `componentIdentity` and reports the pair as ONE `re-pointed` finding.
 *
 * WHY THE PAIRING BELONGS IN THE REPORT AND NOT IN THE KEY, which is the whole of the decision. A key can
 * carry one of the two properties and not both: include the event and two registrations are distinct
 * (correct) while a re-point is two rows (lossy); omit it and a re-point is one row (legible) while two
 * registrations are one row (wrong, and SILENTLY wrong). Only one of those two failures is recoverable
 * downstream — a re-point can be RECONSTRUCTED from the orphaned and missing sets, because both rows are
 * still sitting there waiting to be paired. A collision can be reconstructed from nothing: the second
 * registration was never in the map to begin with.
 *
 * THE RESIDUAL, NAMED RATHER THAN LEFT TO BE REDISCOVERED. This key represents one registration per
 * SCRIPT AND EVENT, so a script registered TWICE ON ONE EVENT — two matcher groups on `PreToolUse`, say
 * — collides exactly as `preflight.sh` did, one level down and just as silently. Measured against the
 * plugin tree at the time of writing: no script is registered twice on the same event, so this is a
 * shape the harness does not currently have. It is deliberately not pre-empted, because the fix is to
 * put `matcher` in the key, and that would make a hook whose matcher merely CHANGED into a vanished row
 * plus an arrival — trading a real, live comparison for a hypothetical one. If that shape ever ships,
 * the pairing pass below is where it belongs too: `componentIdentity` plus the event, paired on matcher.
 */
export const componentKey = (c) => (c.event ? `${componentIdentity(c)}:${c.event}` : componentIdentity(c));

/**
 * Compare the plugin tree against the committed manifest, THREE ways.
 *
 * Not negotiable, and the reason is in adr-source.mjs's equivalent: a set comparison alone misses the
 * likeliest drift. Here that is a persona RENAMED or a hook RE-POINTED to a different event — present on
 * both sides, different in a field. Both gatekeepers independently found the equivalent field omission
 * on the ADR index, so it is not hypothetical.
 *
 * The field comparison is a UNION OF KEYS rather than a hand-written list, and that is the direct lesson
 * from that finding: the ADR version called itself "field by field" while skipping `file`, the one field
 * a reader clicks. A list of fields is a place to forget one; a union cannot omit a field that exists on
 * either side, including one added later by someone who never reads this comment.
 */
export function diffAgainstManifest(components, manifest) {
  const committed = new Map(manifest.map((c) => [componentKey(c), c]));
  const live = new Set(components.map(componentKey));

  // The union of keys, returned as a LIST rather than as a boolean, because the report names what moved.
  // `~ changed shape (event, matcher, file or command count)` used to enumerate the fields it MIGHT have
  // been, in prose, which is the shape that goes stale the moment a field is added — the same defect this
  // union exists to prevent, one layer up in the message.
  const movedFieldsBetween = (a, b) => {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    // Explicit comparator, matching `og-cards.mjs` and `pluginLinkReport` below: a bare `.sort()`
    // coerces to string and orders by UTF-16 code unit, which is correct for these lowercase field
    // names and is still flagged CRITICAL (javascript:S2871) because the element type is not inferred
    // through the Set. Stating the comparison rather than suppressing the rule — the intent is
    // alphabetical and now says so.
    return [...keys].filter((k) => a[k] !== b[k]).sort((x, y) => x.localeCompare(y));
  };

  const missing = components.filter((c) => !committed.has(componentKey(c)));
  const orphaned = manifest.filter((c) => !live.has(componentKey(c)));
  const changed = components.filter((c) => {
    const c2 = committed.get(componentKey(c));
    return c2 && movedFieldsBetween(c, c2).length > 0;
  });
  const movedFields = new Map(
    changed.map((c) => [componentKey(c), movedFieldsBetween(c, committed.get(componentKey(c)))]),
  );

  // ── THE RE-POINT PASS (#611) ──────────────────────────────────────────────────────────────────
  //
  // This is where the semantics the key gave up are re-established. `componentKey` carries the event, so a
  // hook moved from one event to another is a row that vanished plus a row that arrived; a reader handed
  // those two lines has to notice they name the same script and infer the move themselves. That inference
  // is exactly what a report is for.
  //
  // The pairing is by `componentIdentity` — kind and id, without the event — and it is deliberately
  // CONSERVATIVE: exactly one gone and exactly one arrived, or nothing is paired at all.
  //
  // WHY IT REFUSES THE AMBIGUOUS CASE RATHER THAN PICKING. A script registered on two events and
  // re-pointed on both leaves two gone and two arrived, and NOTHING in either row says which arrival
  // belongs to which departure — `event` is the only field that moved and it is the field being paired on.
  // Any pairing there is a coin flip, and a coin flip printed as a finding is worse than the two raw rows:
  // it reads as a measurement. So the rows stay in `missing` and `orphaned` exactly as they were, and
  // `ambiguous` records that a pairing was DECLINED, so the report can say so out loud rather than leaving
  // the reader to wonder why one script got a re-point line and another did not.
  const byIdentity = (rows) => {
    const m = new Map();
    for (const c of rows) {
      const k = componentIdentity(c);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(c);
    }
    return m;
  };
  const arrivedBy = byIdentity(missing);
  const goneBy = byIdentity(orphaned);

  const repointed = [];
  const ambiguous = [];
  const paired = new Set();
  for (const [identity, arrived] of arrivedBy) {
    const gone = goneBy.get(identity);
    if (!gone) continue;
    if (arrived.length !== 1 || gone.length !== 1) {
      ambiguous.push({ kind: arrived[0].kind, id: arrived[0].id, gone: gone.length, arrived: arrived.length });
      continue;
    }
    repointed.push({
      kind: arrived[0].kind,
      id: arrived[0].id,
      from: gone[0].event ?? null,
      to: arrived[0].event ?? null,
      // Everything else that moved with it — derived, never listed. A hook that changes event usually
      // changes `matcher` and `enforcement` too, and those are the fields a reader of /architecture cares
      // about most, since `enforcement` is the published claim.
      alsoMoved: movedFieldsBetween(arrived[0], gone[0]).filter((f) => f !== 'event'),
    });
    paired.add(identity);
  }

  return {
    // A paired row is reported ONCE, as the re-point. Leaving it in `missing`/`orphaned` as well would
    // print the same fact three times and make a two-hook re-point look like a six-component drift.
    missing: missing.filter((c) => !paired.has(componentIdentity(c))),
    orphaned: orphaned.filter((c) => !paired.has(componentIdentity(c))),
    changed,
    movedFields,
    repointed,
    ambiguous,
  };
}

/**
 * The failure message, and it is aimed at ATTRIBUTION rather than at timing.
 *
 * ADR-0043's accepted cost: this check is asymmetric. A plugin PR that retires a persona is green over
 * there and knows nothing about this page; the red surfaces at the next `app` run HERE, which will
 * usually be an unrelated PR landing on an author who did not cause it. Nothing in this repo can trigger
 * on an event in another one. So the least this can do is tell that author it is not their change and
 * hand them the one command that fixes it.
 */
export function driftReport(diff) {
  const lines = [];
  // THE REGISTRATION, NOT JUST THE SCRIPT (#611). A hook is identified by its event now, and a report
  // that drops it prints two identical lines for a script registered twice — measured against the live
  // plugin tree, where `preflight.sh` produced exactly that: two `+ hook preflight.sh` lines with
  // nothing to tell them apart, which reads as the report double-printing rather than as two real
  // registrations. The re-point and ambiguity lines below carry no `event` field and are unaffected:
  // they name their endpoints themselves.
  const name = (c) => (c.event ? `${c.kind} ${c.id} (${c.event})` : `${c.kind} ${c.id}`);
  for (const c of diff.missing) lines.push(`  + ${name(c)} exists in the plugin and is NOT in the manifest`);
  for (const c of diff.orphaned) lines.push(`  - ${name(c)} is in the manifest and NO LONGER in the plugin`);
  // The re-point, as ONE finding rather than as the vanished/arrived pair it decomposes into. See the
  // pairing pass in `diffAgainstManifest` for why this lives here and not in `componentKey`.
  for (const r of diff.repointed ?? []) {
    const also = r.alsoMoved.length > 0 ? ` (${r.alsoMoved.join(', ')} moved with it)` : '';
    lines.push(`  > ${name(r)} was RE-POINTED from ${r.from} to ${r.to}${also}`);
  }
  // DEGRADE LOUDLY. The rows are already printed above, untouched; this says why they were not collapsed
  // into a re-point, so a reader does not read the inconsistency as a bug in the report.
  for (const a of diff.ambiguous ?? []) {
    lines.push(
      `  ? ${name(a)} has ${a.gone} registration(s) gone and ${a.arrived} arrived — there is no unique`,
      '    pairing between them, so they are reported above as-is rather than guessed at as re-points.',
    );
  }
  // Naming the fields that moved, derived from the union of keys rather than from a prose list. The line
  // this replaces said `changed shape (event, matcher, file or command count)` on every component of every
  // kind, which told a reader the categories of thing that can move and never which one did.
  for (const c of diff.changed) {
    const moved = diff.movedFields?.get(componentKey(c)) ?? [];
    const what = moved.length > 0 ? moved.join(', ') : 'an unreported field';
    lines.push(`  ~ ${name(c)} changed shape: ${what}`);
  }
  if (lines.length === 0) return '';
  return [
    `The /architecture harness inventory no longer matches ${PLUGIN_REPO}:`,
    ...lines,
    '',
    'This is almost certainly NOT your change — the plugin is a separate repository and a merge there',
    'cannot turn this repo red until the next run here. To fix it:',
    '  npm --prefix apps/fed run gen-harness',
    'then update the components diagram in apps/fed/src/content/architecture.{en,pt}.md, both editions.',
  ].join('\n');
}

// ---------------------------------------------------------------------------------------------
// CROSS-REPO LINKS ON /architecture.
//
// The page links into phw by hard-coded GitHub URL — the agents directory, `hooks.json`, the runner, the
// decision library. Those are exactly the claims a reader is invited to check, and
// `architecture-links.test.ts` cannot see them: it resolves
// paths in THIS repository, offline, and skips every cross-repo URL by design.
//
// So the guard rides here, where a tokenless checkout of the plugin has already been paid for by the
// drift check: the expensive part is the checkout,
// and a second reader of that tree costs nothing.
//
// WHAT IT CANNOT DO, said plainly rather than left to look stronger: it resolves paths against a checkout
// of `main`, so it proves the path EXISTS — not that a `#anchor` on such a URL resolves, and not that the
// file still says what the page claims. The same limit ADR-0043 already records for the inventory.

/** Every phw blob/tree URL in a markdown body, as paths relative to that repository's ROOT. */
export function pluginLinkTargets(markdown) {
  const re = /https:\/\/github\.com\/tedeuxx\/phw\/(?:blob|tree)\/main\/([^)\s#]+)/g;
  return [...markdown.matchAll(re)].map((m) => m[1]);
}

/**
 * Compare those paths against a plugin checkout. Empty string means every one resolves.
 *
 * `exists` is injected rather than imported, so the deciding half stays testable without a second
 * repository on disk — the same split `collectComponents` and its fixtures already use.
 *
 * ZERO TARGETS IS A FAILURE, not a pass. An empty list satisfies "nothing missing" perfectly, and that
 * vacuous shape is the one this repo keeps paying for; it means either the page stopped pointing at the
 * plugin or the regex stopped matching, and both are worth a red build.
 */
export function pluginLinkReport(targets, exists) {
  if (targets.length === 0) {
    return [
      `/architecture cites no files in ${PLUGIN_REPO} at all.`,
      'Either the page stopped pointing at the plugin, or the URL pattern stopped matching.',
      'This check would now pass on anything, which is why it fails instead.',
    ].join('\n');
  }
  // `localeCompare`, not a bare `.sort()`. Default sort coerces to string and orders by UTF-16 code
  // unit, which is a latent defect on any other input and merely arbitrary on paths — SonarCloud flags
  // it CRITICAL (javascript:S2871) either way, and it turned the quality gate red the moment this line
  // landed.
  const missing = [...new Set(targets)].filter((p) => !exists(p)).sort((a, b) => a.localeCompare(b));
  if (missing.length === 0) return '';
  return [
    `/architecture links to paths that do not exist in ${PLUGIN_REPO}:`,
    ...missing.map((p) => `  - ${p}`),
    '',
    'This is almost certainly NOT your change — the target lives in a separate repository.',
    'Fix the link in apps/fed/src/content/architecture.{pt,en}.md, in BOTH editions: the link-parity',
    'test compares the two, so a one-sided fix trades this failure for that one.',
  ].join('\n');
}
