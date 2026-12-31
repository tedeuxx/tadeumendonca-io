import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { screen, fireEvent } from '@testing-library/react';
import { LocaleSuggestion } from './LocaleSuggestion';
import { SUGGESTION_DISMISSED_KEY, storeChoice } from '../lib/localeSuggestion';
import { useLocale } from '../i18n';
import { STORAGE_KEY } from '../i18n/config';
import { renderWithLocale } from '../test-utils';

// The visitor's own language is the input that decides everything here, and jsdom's navigator is
// read-only — so it is stubbed per test rather than assumed.
//
// BOTH accessors are stubbed since #661, and stubbing only `language` would now be a silent no-op:
// `browserLocale` reads `navigator.languages` first and falls back to `navigator.language` only when
// the list is absent or empty. jsdom always supplies `languages: ['en-US']`, so a test that stubbed
// `language` alone would have kept resolving to English while reading as though it had set pt.
const withBrowserLanguage = (...languages: string[]) => {
  vi.spyOn(window.navigator, 'language', 'get').mockReturnValue(languages[0]);
  vi.spyOn(window.navigator, 'languages', 'get').mockReturnValue(languages);
};

beforeEach(() => {
  // A saved write forgets the choice a blocked one left in memory, so no test inherits another's.
  storeChoice('en');
  window.localStorage.clear();
  window.sessionStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

describe('LocaleSuggestion', () => {
  it('offers the visitor language when the URL pins the other one', () => {
    withBrowserLanguage('pt-BR');
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    expect(screen.getByRole('region', { name: 'Sugestão de idioma' })).toBeInTheDocument();
    expect(screen.getByText('Esta página abriu em inglês, não no idioma da sua preferência. Quer trocar?')).toBeInTheDocument();
  });

  // The copy is addressed to someone who may not read the page's language at all, so it is written in the
  // SUGGESTED one — and the region carries its own lang, or a screen reader uses the page's voice for it.
  it('renders the offer in the suggested language, with a matching lang attribute', () => {
    withBrowserLanguage('en-US');
    renderWithLocale(<LocaleSuggestion />, { locale: 'pt' });
    const region = screen.getByRole('region', { name: 'Language suggestion' });
    expect(region).toHaveAttribute('lang', 'en');
    expect(screen.getByRole('button', { name: 'Read in English' })).toBeInTheDocument();
    expect(
      screen.getByText('This page opened in Portuguese, not in your preferred language. Want to switch?'),
    ).toBeInTheDocument();
  });

  it('stays silent when the page is already in the visitor language', () => {
    withBrowserLanguage('pt-BR');
    renderWithLocale(<LocaleSuggestion />, { locale: 'pt' });
    expect(screen.queryByRole('region')).toBeNull();
  });

  // #661, AT THE SECOND CALL SITE. The offer and the detection answer the same question, so they have to
  // read the same signal or the site contradicts itself out loud: detection alone fixed would serve the
  // reader Portuguese and then offer them English on top of it.
  //
  // Both directions are asserted, in two tests, because each alone is satisfiable by a wrong fix: the
  // first passes if the offer were hard-wired to pt, the second if the widening had never happened.
  it('reads the WHOLE declared list: a non-first pt entry fires the offer on the English edition', () => {
    withBrowserLanguage('en-US', 'en', 'pt'); // the owner's own browser
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    expect(screen.getByRole('region', { name: 'Sugestão de idioma' })).toBeInTheDocument();
  });

  // The half that would have contradicted a detection-only fix: once detection serves them Portuguese,
  // the offer must agree and say nothing, rather than suggesting the English they were just moved off.
  it('reads the WHOLE declared list: the same reader is offered NOTHING on the pt edition', () => {
    withBrowserLanguage('en-US', 'en', 'pt');
    renderWithLocale(<LocaleSuggestion />, { locale: 'pt' });
    expect(screen.queryByRole('region')).toBeNull();
  });

  // #926: the page against the reader's preference — the saved choice, or else the browser. The first
  // three rows are the ones the Issue measured on the live site, each with nothing dismissed.
  it.each([
    { browser: 'pt-BR', saved: 'pt', link: 'en', region: 'Sugestão de idioma', accept: 'Ler em português' },
    { browser: 'en-US', saved: 'pt', link: 'en', region: 'Sugestão de idioma', accept: 'Ler em português' },
    { browser: 'pt-BR', saved: 'en', link: 'pt', region: 'Language suggestion', accept: 'Read in English' },
  ] as const)('shows the saved $saved on a /$link link in a $browser browser', (row) => {
    withBrowserLanguage(row.browser);
    window.localStorage.setItem(STORAGE_KEY, row.saved);
    renderWithLocale(<LocaleSuggestion />, { locale: row.link });
    expect(screen.getByRole('region', { name: row.region })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: row.accept })).toBeInTheDocument();
  });

  it.each([
    { browser: 'pt-BR', saved: 'en', link: 'en' },
    { browser: 'en-US', saved: 'pt', link: 'pt' },
  ] as const)('is silent on /$link matching the saved choice, in a $browser browser', (row) => {
    withBrowserLanguage(row.browser);
    window.localStorage.setItem(STORAGE_KEY, row.saved);
    renderWithLocale(<LocaleSuggestion />, { locale: row.link });
    expect(screen.queryByRole('region')).toBeNull();
  });

  it('stays silent when the offer was dismissed earlier in this tab', () => {
    withBrowserLanguage('pt-BR');
    window.sessionStorage.setItem(SUGGESTION_DISMISSED_KEY, '1');
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    expect(screen.queryByRole('region')).toBeNull();
  });

  // The fourth row: the retired permanent dismissal no longer silences anything.
  it('ignores the old permanent dismissal', () => {
    withBrowserLanguage('pt-BR');
    window.localStorage.setItem(STORAGE_KEY, 'pt');
    window.localStorage.setItem(SUGGESTION_DISMISSED_KEY, '1');
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    expect(screen.getByRole('region', { name: 'Sugestão de idioma' })).toBeInTheDocument();
  });

  // Blocked storage throws on the property itself, in the browsers that block it.
  it('shows and dismisses without throwing when storage is blocked', () => {
    withBrowserLanguage('pt-BR');
    const blocked = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blocked);
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(blocked);
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar em inglês' }));
    expect(screen.queryByRole('region')).toBeNull();
  });

  // #926: the toggle's choice cannot be saved here, and the notice must not contradict it.
  it.each([
    ['pt-BR', 'pt', 'en'],
    ['en-US', 'en', 'pt'],
  ] as const)('stays silent for a %s reader who switches from /%s to %s with storage blocked', (browser, from, to) => {
    withBrowserLanguage(browser);
    const blocked = () => {
      throw new DOMException('denied', 'SecurityError');
    };
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(blocked);
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(blocked);
    const Toggle = () => {
      const { locale, setLocale } = useLocale();
      return (
        <button type="button" onClick={() => setLocale(to)}>
          on {locale}
        </button>
      );
    };
    renderWithLocale(
      <>
        <Toggle />
        <LocaleSuggestion />
      </>,
      { locale: from },
    );
    expect(screen.queryByRole('region')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: `on ${from}` }));
    expect(screen.getByRole('button', { name: `on ${to}` })).toBeInTheDocument();
    expect(screen.queryByRole('region')).toBeNull();
  });

  // #323. "Continuar em inglês" is an affirmative statement of preference, not merely a way to close
  // the notice — so it must persist the locale the reader is choosing to STAY in, alongside the
  // dismissal. Writing only the dismissal meant a reader who answered had stated a language, the site
  // stored nothing, and it then silenced the one control that would have asked again: the next open at
  // the bare root fell through to navigator.language, in the other edition, permanently.
  //
  // THIS is the assertion that pins the handler, and the distinction matters. A lib-level test calling
  // storeChoice() and storeDismissal() in sequence proves only the composition the TEST wrote — remove
  // storeChoice from the component and it stays green. Only a click can falsify the wiring.
  it('a dismissal persists the locale the reader chose to stay in, and hides immediately', () => {
    withBrowserLanguage('pt-BR');
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Continuar em inglês' }));
    expect(screen.queryByRole('region')).toBeNull();
    expect(window.sessionStorage.getItem(SUGGESTION_DISMISSED_KEY)).toBe('1');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('en');
  });

  // #333, and it is the OTHER half of the rule above: the dismissal FILLS A GAP and never overwrites.
  //
  // The two controls are not the same kind of act. The toggle is a decision about the reader's own
  // preference — nothing prompted it. The dismissal answers a question the site asked about the page
  // they are on. So an incidental shared link must not be able to overwrite a deliberate setting.
  //
  // Pinned by a CLICK rather than by calling the store functions in sequence, per the issue: a lib-level
  // composition proves only what the test wrote and stays green if the handler stops honouring it.
  // The scenario has to be built precisely or it does not render at all, and the constraint is
  // informative: an en browser is required. With a pt-BR browser on /pt the visitor's language and the
  // path's agree, `localeToOffer` stays silent on its FIRST guard, and there is no offer to answer — so
  // the overwrite cannot arise ON THIS PATH for that reader.
  //
  // Scoped to the path deliberately. An earlier version of this sentence said it could not arise "for
  // that reader in the first place", which is false and was caught in review: a pt-BR reader with a
  // stored `pt` who opens a shared /en link DOES get the offer, and before the fix the dismissal would
  // have flipped their choice to `en`. The code handles that case; only the sentence was loose.
  it('a dismissal does NOT overwrite a locale the reader chose with the toggle', () => {
    withBrowserLanguage('en-US');
    // As if they had deliberately toggled to EN earlier, then followed a shared /pt link.
    window.localStorage.setItem(STORAGE_KEY, 'en');
    renderWithLocale(<LocaleSuggestion />, { locale: 'pt' });

    // The notice renders in the SUGGESTED language, so its dismiss button is the English one.
    fireEvent.click(screen.getByRole('button', { name: 'Continue in Portuguese' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('en');
    // The dismissal is still recorded — declining stays durable whichever way the choice went.
    expect(window.sessionStorage.getItem(SUGGESTION_DISMISSED_KEY)).toBe('1');
  });

  // A stored value that is not a locale is not a choice, so the gap is still empty and dismissing fills
  // it. Asserted because `isLocale` is what makes the distinction, and a truthiness check would read the
  // same and behave differently — leaving a reader permanently pinned by a corrupt value.
  it('treats a non-locale stored value as no choice at all', () => {
    withBrowserLanguage('pt-BR');
    window.localStorage.setItem(STORAGE_KEY, 'garbage');
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });

    fireEvent.click(screen.getByRole('button', { name: 'Continuar em inglês' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('en');
  });

  // Accepting persists through the SAME key the PT/EN toggle uses, so the choice overrides detection
  // from here on. It must NOT write the dismissal key: that key means "declined", and writing it on an
  // ACCEPT would permanently retire the feature for the reader who liked it — the next shared
  // wrong-language link would find them back where #172 started. Asserted as an absence, because the
  // first implementation did write it and every other test still passed.
  it('persists the chosen locale without marking the offer as declined', () => {
    withBrowserLanguage('pt-BR');
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    fireEvent.click(screen.getByRole('button', { name: 'Ler em português' }));
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('pt');
    expect(window.sessionStorage.getItem(SUGGESTION_DISMISSED_KEY)).toBeNull();
    expect(screen.queryByRole('region')).toBeNull();
  });

  // The consequence of the above, stated as its own journey: a reader who accepted once is still offered
  // the switch the next time a shared link drops them on the other edition.
  it('offers again when a later link pins the other locale', () => {
    withBrowserLanguage('pt-BR');
    window.localStorage.setItem(STORAGE_KEY, 'pt'); // as if they had accepted earlier
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    expect(screen.getByRole('region', { name: 'Sugestão de idioma' })).toBeInTheDocument();
  });

  it('is hidden in print', () => {
    withBrowserLanguage('pt-BR');
    renderWithLocale(<LocaleSuggestion />, { locale: 'en' });
    expect(screen.getByRole('region')).toHaveAttribute('data-print', 'hide');
  });
});
