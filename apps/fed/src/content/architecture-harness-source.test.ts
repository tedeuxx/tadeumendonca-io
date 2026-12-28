// Which harness this site says it is built with (#884, ADR-0043's 2026-12-27 amendment).
//
// WHY THIS EXISTS. For two months /architecture described a plugin that was switched off here, and later
// archived. Nothing went red: every check on that page compares the drawing with the plugin's tree, and the
// tree had not changed. What had changed was which repository the harness comes from, a fact no tree holds. The
// owner decided that the site shows only phw as published, so this file pins that on every surface that names
// the harness: both editions of the page, the /portfolio card and the repository cards.
//
// WHAT THIS CANNOT DO. It is a check on NAMES and on two pinned sentences. It cannot tell whether what the page
// says about phw is true: the inventory is compared by `scripts/architecture-diagrams.test.mjs` and by the
// `harness-drift` job, and the rest is held by review.
import { describe, it, expect } from 'vitest';
import architectureEn from './architecture.en.md?raw';
import architecturePt from './architecture.pt.md?raw';
import { repoCards } from '../data/repoCards';
import { catalog } from '../data/catalog';

const PHW = 'https://github.com/tedeuxx/phw';
const LOCALES = ['en', 'pt'] as const;
const BODY = { en: architectureEn, pt: architecturePt };

// The names the harness had before: the archived plugin, phw's former name, and the former name's installer.
const FORMER = [/tadeumendonca-skills/, /tedeuxx\/mhw/, /\bmhw\b/];

describe('the page describes phw and no earlier harness (#884)', () => {
  it.each(LOCALES)('the %s edition names no earlier harness', (locale) => {
    expect(BODY[locale].length, `${locale}: the edition is empty`).toBeGreaterThan(1000);
    for (const former of FORMER) expect(BODY[locale]).not.toMatch(former);
  });

  it.each(LOCALES)('the %s edition says where the method comes from before its first drawing of it', (locale) => {
    const pillar = BODY[locale].split(/^(?=## )/m).find((s) => /^## (?:Pillar|Pilar) 2 /.test(s));
    expect(pillar, `${locale}: there is no second pillar`).toBeDefined();
    const source = pillar!.indexOf(`[phw](${PHW})`);
    expect(source, `${locale}: the pillar never links phw`).toBeGreaterThanOrEqual(0);
    expect(source).toBeLessThan(pillar!.indexOf('```mermaid'));
  });

  // The two limits that keep "a hook refuses" from reading as more than it is. ADR-0043 requires both beside
  // the inventory; pinned whole, per edition, because a keyword would pass on a sentence saying the opposite.
  it.each([
    ['en', "because phw's hooks do not check which agent is asking", 'without Node.js `guard` falls back to a reduced list, and `push` and `prompt` check nothing'],
    ['pt', 'porque os hooks do phw não verificam qual agente está pedindo', 'sem o Node.js o `guard` cai para uma lista reduzida, e o `push` e o `prompt` não verificam nada'],
  ] as const)('the %s edition states the limits of the hooks', (locale, whoMerges, reduced) => {
    expect(BODY[locale]).toContain(whoMerges);
    expect(BODY[locale]).toContain(reduced);
  });
});

describe('the cards point at phw and at no earlier harness (#884)', () => {
  it('has one portfolio card and one repository card for phw', () => {
    expect(catalog.filter((p) => p.repoUrl === PHW)).toHaveLength(1);
    expect(repoCards.filter((r) => r.repoUrl === PHW)).toHaveLength(1);
  });

  it('carries no card that names an earlier harness', () => {
    const cards = [...catalog, ...repoCards].map((c) => JSON.stringify(c));
    expect(cards.length).toBeGreaterThan(2);
    for (const former of FORMER) expect(cards.filter((c) => former.test(c))).toEqual([]);
  });
});
