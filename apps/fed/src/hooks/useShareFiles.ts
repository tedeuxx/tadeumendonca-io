// The files the file-share targets hand to the OS share sheet (#789), prepared BEFORE the click.
//
// WHY BEFORE THE CLICK. `navigator.share` must run inside the click's transient user activation, and
// on some browsers an awaited network fetch between the click and the call consumes it, so the sheet is
// refused with `NotAllowedError`. That is a premise from the platform's documentation, to be verified on
// a device (#789, criterion 5): the code is shaped so it does not matter, because the fetch happens on
// mount and the click only calls `share` with a `File` already in hand. The same rule
// `useCopyToClipboard` carries for WebKit's clipboard, in its own words.
//
// WHY ABSENT, NEVER DISABLED. Web Share with files exists on phones and not on desktop browsers, and an
// option rendered and broken is worse than one that is not there. So a target appears only when all of
// these hold, and the hook returns no file otherwise:
//   1. this is not the prerender (`isPrerender()`): the snapshot is of a hydrated page in a desktop
//      Chromium, so a post-mount check alone would decide for every visitor what one build browser can
//      do; whether it renders must depend on the VISITOR's browser, which the snapshot cannot know;
//   2. the page names an article key: the file is an article's card;
//   3. `navigator.canShare({ files: [<a File of the card's type>] })` is true;
//   4. the fetch returned the card as the right media type. The content type is checked, not only the
//      status, because neither `vite preview` nor CloudFront returns 404 for a missing file: both answer
//      200 with the SPA shell, which would otherwise become a "PNG" holding HTML;
//   5. `canShare` is true again for the real `File`.
//
// ONE FETCH PER CARD PER PAGE LOAD. Both entry points mount this hook on an article (the footer always,
// the modal when opened), and a module-level cache makes them share one request. A failed load is
// dropped from the cache, so a later mount can try again.
//
// WHAT IT COSTS: a reader on a capable phone requests the card on every article visit, whether or not
// they share. The card is published `no-cache` (#943), so the full body, 30,512 to 194,555 bytes
// (2027-01-01, from `ls -l apps/fed/public/story/*.png`), comes down the first time, when the card changed,
// or when the browser no longer holds it; otherwise the answer is a 304 with no body. The upper sizes are
// the cards with an illustration (#933), written as palette PNGs to weigh less (#944). That is the price of
// keeping the activation; the alternative order (fetch on click) is the one the issue rules out.
import { useEffect, useState } from 'react';
import type { Locale } from '../i18n/config';
import { isPrerender } from '../lib/localeSuggestion';
import { SHARE_TARGETS, isFileTarget, type ShareFileSpec } from '../components/shareTargets';
import type { ShareSource } from '../lib/utm';

type FileShareNavigator = Navigator & {
  canShare?: (data: ShareData) => boolean;
  share?: (data: ShareData) => Promise<void>;
};

const nav = (): FileShareNavigator | undefined => (typeof navigator === 'undefined' ? undefined : navigator);

/** Whether this browser says it can share these files. Any throw counts as "no". */
function canShareFiles(files: File[]): boolean {
  const n = nav();
  if (typeof n?.canShare !== 'function' || typeof n.share !== 'function') return false;
  try {
    return n.canShare({ files });
  } catch {
    return false;
  }
}

/** Whether a file of this media type could be shared at all — asked before anything is downloaded. */
export function canShareFileType(spec: Pick<ShareFileSpec, 'name' | 'type'>): boolean {
  if (isPrerender()) return false;
  if (typeof File === 'undefined') return false;
  return canShareFiles([new File([], spec.name, { type: spec.type })]);
}

const cache = new Map<string, Promise<File | null>>();

/** Fetch one file and wrap it as a `File`, or resolve null on any failure. Shared across mounts. */
export function loadShareFile(spec: ShareFileSpec): Promise<File | null> {
  const hit = cache.get(spec.path);
  if (hit) return hit;
  const load = fetch(spec.path)
    .then(async (res) => {
      const type = res.headers.get('content-type') ?? '';
      if (!res.ok || !type.startsWith(spec.type)) return null;
      return new File([await res.blob()], spec.name, { type: spec.type });
    })
    .catch(() => null)
    .then((file) => {
      if (!file) cache.delete(spec.path);
      return file;
    });
  cache.set(spec.path, load);
  return load;
}

/** Test seam: forget every prepared file. */
export function resetShareFilesForTest(): void {
  cache.clear();
}

/**
 * The prepared `File` for each file-share target that is available here, keyed by target. Empty on the
 * prerender, with no article key, where the browser cannot share files, and until the fetch resolves.
 */
export function useShareFiles(articleKey: string | undefined, locale: Locale): ReadonlyMap<ShareSource, File> {
  const [files, setFiles] = useState<ReadonlyMap<ShareSource, File>>(() => new Map());

  useEffect(() => {
    setFiles(new Map());
    if (!articleKey) return undefined;
    let live = true;
    for (const target of SHARE_TARGETS.filter(isFileTarget)) {
      const spec = target.file(articleKey, locale);
      if (!canShareFileType(spec)) continue;
      void loadShareFile(spec).then((file) => {
        if (!live || !file || !canShareFiles([file])) return;
        setFiles((prev) => new Map(prev).set(target.key, file));
      });
    }
    return () => {
      live = false;
    };
  }, [articleKey, locale]);

  return files;
}

/** What one file share ended as. Only `shared` is counted: a dismissed sheet is not a share. */
export type FileShareOutcome = 'shared' | 'cancelled' | 'failed';

/**
 * Hand one prepared file to the OS share sheet. MUST be called synchronously from the click handler, so
 * the call runs inside the click's activation; nothing is awaited before `share`.
 *
 * FILES ONLY: no `text`, no `url`, no `title`. A URL beside the image may make the receiving app take the
 * link instead of the picture (a premise to verify on a device, #789 criterion 5); the QR inside the card
 * carries the only link.
 *
 * `AbortError` is the reader dismissing the sheet, and it is `cancelled`. Anything else (a refused
 * activation, a browser that lied in `canShare`) is `failed`. Neither is reported to analytics.
 */
export async function shareFile(file: File): Promise<FileShareOutcome> {
  try {
    const n = nav();
    if (typeof n?.share !== 'function') return 'failed';
    await n.share({ files: [file] });
    return 'shared';
  } catch (error) {
    return (error as { name?: unknown } | null)?.name === 'AbortError' ? 'cancelled' : 'failed';
  }
}
