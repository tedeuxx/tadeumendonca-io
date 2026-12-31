import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  localeToOffer,
  readSuggestionState,
  storeChoice,
  storeDismissal,
  SUGGESTION_DISMISSED_KEY,
} from './localeSuggestion';
import { detectLocale, STORAGE_KEY } from '../i18n/config';

// `browserLocale`'s own cases MOVED to `i18n/config.test.ts` with the function itself (#661). It had a
// duplicate of the detection rule here, which is what let the offer and the detection disagree; there is
// one implementation now, and its tests live beside it rather than in two places for the same reason.

describe('localeToOffer', () => {
  const base = { pathLocale: 'en', visitorLocale: 'pt', storedChoice: null, dismissed: false } as const;

  it('offers the browser language when nothing is saved and the URL pins the other one', () => {
    expect(localeToOffer({ ...base })).toBe('pt');
    expect(localeToOffer({ ...base, pathLocale: 'pt', visitorLocale: 'en' })).toBe('en');
  });

  it('stays silent when nothing is saved and the page matches the browser', () => {
    expect(localeToOffer({ ...base, visitorLocale: 'en' })).toBeNull();
  });

  it('stays silent once dismissed — the offer must not nag on every page', () => {
    expect(localeToOffer({ ...base, dismissed: true })).toBeNull();
  });

  // Whatever the browser says: the saved choice is the preference, and the page matches it.
  it('stays silent when the page matches the saved choice, whatever the browser says', () => {
    expect(localeToOffer({ ...base, storedChoice: 'en', visitorLocale: 'pt' })).toBeNull();
    expect(localeToOffer({ ...base, pathLocale: 'pt', storedChoice: 'pt', visitorLocale: 'en' })).toBeNull();
  });

  // #926: a link set the saved choice aside, and the browser agreeing with the page does not hide it.
  it('offers the SAVED choice when the page does not match it, even if the page matches the browser', () => {
    expect(localeToOffer({ ...base, storedChoice: 'pt', visitorLocale: 'en' })).toBe('pt');
    expect(localeToOffer({ ...base, pathLocale: 'pt', storedChoice: 'en', visitorLocale: 'pt' })).toBe('en');
  });

  it('ignores a stored value that is not a locale', () => {
    expect(localeToOffer({ ...base, storedChoice: 'garbage' })).toBe('pt');
    expect(localeToOffer({ ...base, storedChoice: 'garbage', visitorLocale: 'en' })).toBeNull();
  });
});

describe('suggestion storage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });
  afterEach(() => vi.restoreAllMocks());

  it('records the dismissal for the tab only, and reads the saved choice', () => {
    window.localStorage.setItem(STORAGE_KEY, 'pt');
    expect(readSuggestionState()).toEqual({ storedChoice: 'pt', dismissed: false });
    storeDismissal();
    expect(window.sessionStorage.getItem(SUGGESTION_DISMISSED_KEY)).toBe('1');
    expect(window.localStorage.getItem(SUGGESTION_DISMISSED_KEY)).toBeNull();
    expect(readSuggestionState().dismissed).toBe(true);
  });

  it('ignores the retired permanent dismissal in localStorage', () => {
    window.localStorage.setItem(SUGGESTION_DISMISSED_KEY, '1');
    expect(readSuggestionState().dismissed).toBe(false);
  });

  // Private mode and blocked cookies make storage THROW rather than return null. A notice about language
  // must not be able to break the page it is offered on. Spied on the two instances themselves, not on
  // `Storage.prototype`, which the test setup's in-memory storage does not inherit from.
  it('survives storage being unavailable, in both directions', () => {
    const deny = () => {
      throw new Error('denied');
    };
    for (const store of [window.localStorage, window.sessionStorage]) {
      vi.spyOn(store, 'getItem').mockImplementation(deny);
      vi.spyOn(store, 'setItem').mockImplementation(deny);
    }
    expect(readSuggestionState()).toEqual({ storedChoice: null, dismissed: false });
    expect(() => storeDismissal()).not.toThrow();
    expect(() => storeChoice('pt')).not.toThrow();
  });

  // #926: a choice storage refused still counts while the page lives, over whatever was saved before.
  it('keeps a choice it could not save, until a later one is saved', () => {
    window.localStorage.setItem('locale', 'pt');
    const set = vi.spyOn(window.localStorage, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    storeChoice('en');
    expect(readSuggestionState().storedChoice).toBe('en');
    set.mockRestore();

    storeChoice('pt');
    expect(readSuggestionState().storedChoice).toBe('pt');
    // With storage working, the saved value alone is read: another tab's choice is seen.
    window.localStorage.setItem('locale', 'en');
    expect(readSuggestionState().storedChoice).toBe('en');
  });

  it('keeps the saved choice when only sessionStorage is blocked', () => {
    window.localStorage.setItem(STORAGE_KEY, 'pt');
    vi.spyOn(window.sessionStorage, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(readSuggestionState()).toEqual({ storedChoice: 'pt', dismissed: false });
  });

  it('persists a choice without recording a dismissal', () => {
    storeChoice('pt');
    expect(window.localStorage.getItem(STORAGE_KEY)).toBe('pt');
    expect(window.sessionStorage.getItem(SUGGESTION_DISMISSED_KEY)).toBeNull();
  });
});

// #323. Every test above exercises ONE function against fixed inputs, which is precisely why the defect
// survived: both functions were individually correct and the bug lived in the seam between them. These
// cross it — what the dismiss handler writes, read back through the resolver a later session runs.
//
// WHAT THESE DO NOT PROVE, stated because the first version of this block claimed otherwise. They call
// the store functions directly, so they verify that persisting a choice SURVIVES into `detectLocale` —
// not that the component's handler calls it. Remove `storeChoice` from the handler and every test here
// stays green. The wiring is pinned by a CLICK, in `components/LocaleSuggestion.test.tsx`; these pin
// the consequence. Both are needed and neither substitutes for the other.
describe('the seam: answering the offer, then re-resolving in a later session', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  // The reported case. OS is English, the reader is on /pt and answers "Continue in Portuguese" —
  // an affirmative statement of preference. Before the fix this wrote only the dismissal key, so the
  // next open at the bare root fell through to navigator.language and served English forever, while
  // the offer that would have caught it had been permanently silenced.
  it('a dismissal that MEANS "stay in this language" survives into the next session', () => {
    // What the handler does, in the order it does it.
    storeChoice('pt');
    storeDismissal();

    // A later session opening the bare root: no locale in the path, an English browser.
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('en-US');
    expect(detectLocale('/')).toBe('pt');
    vi.restoreAllMocks();
  });

  // After dismissing, a later shared /en link in the same visit must not re-ask.
  //
  // THE INPUTS ARE CHOSEN SO THE DISMISSAL IS THE ONLY THING THAT CAN SUPPRESS: the saved choice is the
  // other locale, so without the dismissal there IS an offer, which the last line proves.
  it('does not re-offer after a dismissal, on a link pinning the other locale', () => {
    storeChoice('pt');
    storeDismissal();
    const { storedChoice, dismissed } = readSuggestionState();

    expect(localeToOffer({ pathLocale: 'en', visitorLocale: 'pt', storedChoice, dismissed })).toBeNull();
    expect(localeToOffer({ pathLocale: 'en', visitorLocale: 'pt', storedChoice, dismissed: false })).toBe('pt');
  });

  // And the feature itself must survive: a reader who never answered is still offered. A fix that
  // suppressed globally would pass both assertions above and break the thing #172 built.
  it('still offers a reader who has never answered', () => {
    const { storedChoice, dismissed } = readSuggestionState();
    expect(localeToOffer({ pathLocale: 'pt', visitorLocale: 'en', storedChoice, dismissed })).toBe('en');
  });
});
