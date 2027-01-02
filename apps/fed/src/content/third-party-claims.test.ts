// WHAT THE SITE SAYS ABOUT THIRD PARTIES (#935).
//
// Three published sentences said more than the site does: /architecture called analytics the only third
// party at runtime, the consent bar said nothing third-party runs before Accept, and /analytics said
// nothing reaches Google before it. The YouTube player loads on a click, whatever the consent state, and
// YouTube is Google's. This holds the WORDS; e2e/consent.spec.ts holds the behaviour they describe. It
// refuses the old claims as they were worded and does not catch a paraphrase of them.
import { describe, it, expect } from 'vitest';
import architectureEn from './architecture.en.md?raw';
import architecturePt from './architecture.pt.md?raw';
import analyticsEn from './analytics.en.md?raw';
import analyticsPt from './analytics.pt.md?raw';
import { translate } from '../i18n/messages';

describe('what the site says about third parties (#935)', () => {
  it.each([
    {
      locale: 'en',
      page: architectureEn,
      retired: /the only third party/i,
      claim:
        'There are two third parties at runtime: YouTube, only once you click a video, and analytics, only once you accept it.',
      hint: 'at an address that names no language, unless you have already chosen a language',
    },
    {
      locale: 'pt',
      page: architecturePt,
      retired: /único terceiro/i,
      claim:
        'São dois os terceiros em tempo de execução: o YouTube, só quando você clica num vídeo, e a analytics, só se você aceitar.',
      hint: 'num endereço que não nomeia idioma, a menos que você já tenha escolhido um idioma',
    },
  ])('/architecture ($locale) names both, with what starts each, and the hint rule', (c) => {
    expect(c.page).toContain(c.claim);
    expect(c.page).toContain(c.hint);
    expect(c.page).not.toMatch(c.retired);
  });

  it.each([
    {
      locale: 'en',
      page: analyticsEn,
      retired: [/reaches Google(?! Analytics)/, /Google sets no cookie/],
      claims: [
        'Nothing reaches Google Analytics until you accept it.',
        'so Google Analytics sets no cookie and receives no request.',
      ],
    },
    {
      locale: 'pt',
      page: analyticsPt,
      retired: [/chega ao Google(?! Analytics)/, /o Google não grava cookie/],
      claims: [
        'Nada chega ao Google Analytics antes de você aceitar.',
        'então o Google Analytics não grava cookie nem recebe requisição.',
      ],
    },
  ])('/analytics ($locale) holds back Google Analytics, not Google', ({ page, retired, claims }) => {
    for (const claim of claims) expect(page).toContain(claim);
    for (const old of retired) expect(page).not.toMatch(old);
  });

  it.each([
    { locale: 'en', retired: /nothing third-party/i, clause: 'YouTube videos, only on a click.' },
    { locale: 'pt', retired: /nada de terceiros/i, clause: 'vídeo do YouTube, só no clique.' },
  ] as const)('the consent bar ($locale) says what loads YouTube', ({ locale, retired, clause }) => {
    const message = translate(locale, 'consent.message');
    expect(message).toContain(clause);
    expect(message).not.toMatch(retired);
  });
});
