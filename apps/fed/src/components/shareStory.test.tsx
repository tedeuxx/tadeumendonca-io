// #789. The reader's share-to-Story: the file-share target kind, in BOTH entry points.
//
// Every case stubs the browser, because the property under test is that the control depends on the
// VISITOR's browser: `navigator.canShare`, `navigator.share` and the card fetch are the three things a
// phone has and jsdom does not. The stubs answer DIFFERENTLY per input (the fetch checks the path it is
// asked for, `canShare` can be told no), so an assertion here can see which input the code used.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { ShareButton } from './ShareButton';
import { ShareLinks } from './ShareLinks';
import { SHARE_TARGETS, isFileTarget, isLinkTarget } from './shareTargets';
import { renderWithLocale } from '../test-utils';
import { loadAnalytics, resetAnalyticsForTest, storeConsent } from '../lib/analytics';
import { resetShareFilesForTest } from '../hooks/useShareFiles';
import { storyCardPath, STORY_CARD_TYPE } from '../lib/storyCard';

const KEY = 'my-commitment';
const PT_PATH = '/pt/blog/meu-compromisso';
const PT_NAME = 'Compartilhar no Story do Instagram: Hello';
const EN_NAME = 'Share to an Instagram Story: Hello';

let pushed: unknown[][];
let share: ReturnType<typeof vi.fn>;
let canShare: ReturnType<typeof vi.fn>;
let fetchStub: ReturnType<typeof vi.fn>;

const shareEvents = () => pushed.filter((entry) => entry[1] === 'share_complete');

/** A fetch that serves a PNG only at the card paths, and the SPA shell (200, text/html) anywhere else,
 *  which is what `vite preview` and CloudFront both do for a missing file. */
function servingCards() {
  return vi.fn(async (input: string) => {
    if (input === storyCardPath(KEY, 'pt') || input === storyCardPath(KEY, 'en')) {
      return new Response(new Blob([new Uint8Array([137, 80, 78, 71])]), { status: 200, headers: { 'content-type': 'image/png' } });
    }
    return new Response('<!doctype html>', { status: 200, headers: { 'content-type': 'text/html' } });
  });
}

function phone({ canShareFiles = true }: { canShareFiles?: boolean } = {}) {
  share = vi.fn().mockResolvedValue(undefined);
  canShare = vi.fn((data: ShareData) => canShareFiles && Array.isArray(data.files) && data.files.length > 0);
  vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) }, share, canShare });
}

function recordGtag() {
  pushed = [];
  window.gtag = ((...args: unknown[]) => pushed.push(args)) as typeof window.gtag;
}

beforeEach(() => {
  window.localStorage.clear();
  delete window.gtag;
  delete window.dataLayer;
  delete window.__PRERENDER__;
  resetAnalyticsForTest();
  resetShareFilesForTest();
  vi.stubEnv('VITE_GA_MEASUREMENT_ID', 'G-TEST12345');
  storeConsent('granted');
  loadAnalytics();
  recordGtag();
  fetchStub = servingCards();
  vi.stubGlobal('fetch', fetchStub);
  phone();
});

afterEach(() => {
  delete window.__PRERENDER__;
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

/** `null` means "no article key", since `undefined` would take the default. */
const openModal = (key: string | null = KEY, locale: 'pt' | 'en' = 'pt') => {
  const articleKey = key ?? undefined;
  renderWithLocale(<ShareButton title="Hello" url={PT_PATH} slug="meu-compromisso" articleKey={articleKey} />, { locale });
  fireEvent.click(screen.getByRole('button', { name: locale === 'pt' ? 'Compartilhar' : 'Share' }));
  return screen.getByRole('dialog');
};

const footer = (key: string | null = KEY, locale: 'pt' | 'en' = 'pt') => {
  const articleKey = key ?? undefined;
  renderWithLocale(<ShareLinks title="Hello" path={PT_PATH} articleKey={articleKey} />, { locale });
  return screen.getByRole('navigation');
};

/** Let the mount effect's fetch and its state update settle, so an ABSENT control is absent for its
 *  reason and not merely because the fetch had not finished. */
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe('the target list (#789)', () => {
  it('has two kinds, and the file-share target is the Instagram source, last', () => {
    expect(SHARE_TARGETS.map((t) => t.kind)).toEqual(['href', 'href', 'href', 'file']);
    const story = SHARE_TARGETS.find(isFileTarget)!;
    expect(story.key).toBe('instagram');
  });

  it('builds the card spec from slice A\'s path helper, for the key and the locale', () => {
    const story = SHARE_TARGETS.find(isFileTarget)!;
    for (const locale of ['pt', 'en'] as const) {
      const spec = story.file(KEY, locale);
      expect(spec.path).toBe(storyCardPath(KEY, locale));
      expect(spec.name).toBe(`${KEY}.${locale}.png`);
      expect(spec.type).toBe('image/png');
    }
  });
});

describe.each([
  ['the modal', (key?: string | null, locale?: 'pt' | 'en') => openModal(key, locale)],
  ['the footer block', (key?: string | null, locale?: 'pt' | 'en') => footer(key, locale)],
])('the Instagram Story control in %s', (_, mount) => {
  it('is present where the browser can share the card, and fetches it through the path helper', async () => {
    const root = mount();
    expect(await within(root).findByRole('button', { name: PT_NAME })).toBeInTheDocument();
    expect(fetchStub).toHaveBeenCalledWith(storyCardPath(KEY, 'pt'));
  });

  it('fetches the card of the PAGE locale', async () => {
    const root = mount(KEY, 'en');
    expect(await within(root).findByRole('button', { name: EN_NAME })).toBeInTheDocument();
    expect(fetchStub).toHaveBeenCalledWith(storyCardPath(KEY, 'en'));
    expect(fetchStub).not.toHaveBeenCalledWith(storyCardPath(KEY, 'pt'));
  });

  it('is absent when the browser has no canShare', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn() }, share: vi.fn() });
    const root = mount();
    await settle();
    expect(within(root).queryByRole('button', { name: PT_NAME })).toBeNull();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('is absent when canShare says no to files', async () => {
    phone({ canShareFiles: false });
    const root = mount();
    await settle();
    expect(within(root).queryByRole('button', { name: PT_NAME })).toBeNull();
    // Asked about a file of the card's type, before anything is downloaded.
    expect(canShare).toHaveBeenCalled();
    expect((canShare.mock.calls[0][0] as ShareData).files![0].type).toBe(STORY_CARD_TYPE);
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('is absent on the prerender snapshot, even in a browser that could share', async () => {
    window.__PRERENDER__ = true;
    const root = mount();
    await settle();
    expect(within(root).queryByRole('button', { name: PT_NAME })).toBeNull();
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('is absent on a page with no article key', async () => {
    const root = mount(null);
    await settle();
    expect(within(root).queryByRole('button', { name: PT_NAME })).toBeNull();
  });

  it('is absent when the card is missing and the server answers with the SPA shell', async () => {
    const root = mount('no-such-article');
    await settle();
    expect(fetchStub).toHaveBeenCalledWith(storyCardPath('no-such-article', 'pt'));
    expect(within(root).queryByRole('button', { name: PT_NAME })).toBeNull();
  });

  it('is absent when the fetch fails outright', async () => {
    fetchStub.mockRejectedValueOnce(new TypeError('offline'));
    const root = mount();
    await settle();
    expect(within(root).queryByRole('button', { name: PT_NAME })).toBeNull();
  });

  it('shares ONE png file and nothing else, then emits share_complete target=instagram once', async () => {
    const root = mount();
    fireEvent.click(await within(root).findByRole('button', { name: PT_NAME }));
    expect(share).toHaveBeenCalledTimes(1);
    const data = share.mock.calls[0][0] as ShareData;
    expect(Object.keys(data)).toEqual(['files']);
    expect(data.files).toHaveLength(1);
    expect(data.files![0].name).toBe(`${KEY}.pt.png`);
    expect(data.files![0].type).toBe('image/png');
    await waitFor(() =>
      expect(shareEvents()).toEqual([['event', 'share_complete', { locale: 'pt', target: 'instagram' }]]),
    );
  });

  it('emits nothing when the reader dismisses the sheet (AbortError)', async () => {
    share.mockRejectedValueOnce(new DOMException('dismissed', 'AbortError'));
    const root = mount();
    fireEvent.click(await within(root).findByRole('button', { name: PT_NAME }));
    await settle();
    expect(share).toHaveBeenCalledTimes(1);
    expect(shareEvents()).toEqual([]);
  });

  it('emits nothing when the share fails for another reason', async () => {
    share.mockRejectedValueOnce(new DOMException('no activation', 'NotAllowedError'));
    const root = mount();
    fireEvent.click(await within(root).findByRole('button', { name: PT_NAME }));
    await settle();
    expect(shareEvents()).toEqual([]);
  });
});

describe('ordering and the modal lifecycle', () => {
  it('keeps the clipboard first, the three deeplinks in order, and Instagram last, in the modal', async () => {
    const dialog = openModal();
    await within(dialog).findByRole('button', { name: PT_NAME });
    const rows = within(dialog)
      .getAllByRole('listitem')
      .map((li) => li.textContent);
    expect(rows).toEqual(['Copiar link para a área de transferência', 'LinkedIn', 'X', 'WhatsApp', 'Instagram']);
  });

  it('keeps the same order in the footer', async () => {
    const nav = footer();
    await within(nav).findByRole('button', { name: PT_NAME });
    const controls = [...nav.querySelectorAll('a, button')].map((el) => el.textContent);
    expect(controls).toEqual(['Copiar link', 'LinkedIn', 'X', 'WhatsApp', 'Instagram']);
  });

  it('closes the modal once the sheet resolves', async () => {
    const dialog = openModal();
    fireEvent.click(await within(dialog).findByRole('button', { name: PT_NAME }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('leaves the modal open when the sheet is dismissed', async () => {
    share.mockRejectedValueOnce(new DOMException('dismissed', 'AbortError'));
    const dialog = openModal();
    fireEvent.click(await within(dialog).findByRole('button', { name: PT_NAME }));
    await settle();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('fetches the card once when both entry points mount on one page', async () => {
    renderWithLocale(
      <>
        <ShareLinks title="Hello" path={PT_PATH} articleKey={KEY} />
        <ShareButton title="Hello" url={PT_PATH} slug="meu-compromisso" articleKey={KEY} />
      </>,
      { locale: 'pt' },
    );
    await screen.findByRole('button', { name: PT_NAME });
    fireEvent.click(screen.getByRole('button', { name: 'Compartilhar' }));
    await within(screen.getByRole('dialog')).findByRole('button', { name: PT_NAME });
    expect(fetchStub).toHaveBeenCalledTimes(1);
  });

  it('is absent when canShare accepts the probe but refuses the real card', async () => {
    // A browser can approve an empty file of the type and still refuse the bytes (size or content
    // limits), so the real `File` is asked again before the control appears.
    canShare.mockImplementation((data: ShareData) => (data.files ?? []).every((f) => f.size === 0));
    renderWithLocale(<ShareLinks title="Hello" path={PT_PATH} articleKey={KEY} />, { locale: 'pt' });
    await settle();
    expect(fetchStub).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: PT_NAME })).toBeNull();
  });

  it('retries a failed card on a later mount instead of remembering the failure', async () => {
    fetchStub.mockRejectedValueOnce(new TypeError('offline'));
    const first = renderWithLocale(<ShareLinks title="Hello" path={PT_PATH} articleKey={KEY} />, { locale: 'pt' });
    await settle();
    expect(screen.queryByRole('button', { name: PT_NAME })).toBeNull();
    first.unmount();
    renderWithLocale(<ShareLinks title="Hello" path={PT_PATH} articleKey={KEY} />, { locale: 'pt' });
    expect(await screen.findByRole('button', { name: PT_NAME })).toBeInTheDocument();
    expect(fetchStub).toHaveBeenCalledTimes(2);
  });

  it('the link targets are untouched by the second kind', () => {
    expect(SHARE_TARGETS.filter(isLinkTarget).map((t) => t.key)).toEqual(['linkedin', 'x', 'whatsapp']);
  });
});
