// The destinations an article can be shared to — ONE list, rendered by both entry points (#314).
//
// Before this, the two share affordances on an article offered DIFFERENT SETS. The header button did
// the OS share sheet or a clipboard copy; the footer block did WhatsApp, X and LinkedIn deeplinks. Two
// placements with two reasons to exist is right and stays; two placements with two feature sets was the
// accident, and the reader met whichever one they happened to reach.
//
// So the set lives here and neither component owns it. `ShareModal` renders it as icon buttons, the
// footer's `ShareLinks` as inline text links — same destinations, different treatment, and a target
// added here appears in both without anyone remembering to add it twice.
//
// URLs are built from SITE_URL, never `window.location.origin`: the footer's anchors are PRERENDERED,
// so at build time the origin is `vite preview`'s and a shared link would carry localhost. The modal
// could read the live origin (it only runs on click) — it does not, because two sources for one URL is
// how the two affordances drifted in the first place.
//
// TWO KINDS OF TARGET SINCE #789, and that is the first crack in the one-list argument above, taken on the
// owner's ruling (*«Novo tipo»*, 2026-10-31, on #662) rather than discovered. A reader's share to their
// own Instagram Story is not a URL: it hands an IMAGE FILE to the phone's share sheet
// (`navigator.share({ files })`, Web Share Level 2), so it cannot be an `href` builder. The alternative
// was a second special case beside the clipboard control, outside this list; it was rejected because a
// destination outside the list is one the two entry points can drift on, which is #314's whole defect.
// So the list stays ONE list, and each entry says which kind it is. ADR-0005's *The share-target
// contract* records the decision.
import type { ComponentType } from 'react';
import { InstagramMark, LinkedinMark, WhatsappMark, XMark } from './BrandIcons';
import type { Locale } from '../i18n/config';
import type { MessageKey } from '../i18n/messages';
import { SITE_URL } from '../lib/site';
import { STORY_CARD_TYPE, storyCardFileName, storyCardPath } from '../lib/storyCard';
import { STORY_SOURCE, withShareUtm, type ShareSource } from '../lib/utm';

interface ShareTargetBase {
  key: ShareSource;
  /** The destination's own name, which is the same word in both locales (a brand, never copy). */
  label: string;
  /** Its OWN accessible-name key: pt-BR contracts the preposition with the platform's article. */
  nameKey: MessageKey;
  Icon: ComponentType<{ className?: string }>;
}

/** A destination reached by opening a URL: the network's own share composer, in a new tab. */
export interface LinkShareTarget extends ShareTargetBase {
  kind: 'href';
  href: (url: string, title: string) => string;
}

/** Which file a file-share target hands to the share sheet, for one article in one locale. */
export interface ShareFileSpec {
  /** Same-origin public path the file is fetched from. */
  path: string;
  /** The `File`'s name, as the receiving app sees it. */
  name: string;
  /** The `File`'s media type, and the type `navigator.canShare` is asked about. */
  type: string;
}

/**
 * A destination reached by handing a FILE to the OS share sheet (#789). It is offered only where the
 * browser says it can share a file of `file(...).type` (`navigator.canShare`), never on the prerendered
 * snapshot, and only on a page that names an article key: it shares an article's card, so a page with no
 * article has nothing to send. The share carries the file alone, no `text` and no `url`, because a URL
 * beside the image may make the receiving app take the link instead of the picture.
 */
export interface FileShareTarget extends ShareTargetBase {
  kind: 'file';
  file: (articleKey: string, locale: Locale) => ShareFileSpec;
}

export type ShareTarget = LinkShareTarget | FileShareTarget;

export const isLinkTarget = (target: ShareTarget): target is LinkShareTarget => target.kind === 'href';
export const isFileTarget = (target: ShareTarget): target is FileShareTarget => target.kind === 'file';

/**
 * The destinations, IN THE ORDER BOTH ENTRY POINTS RENDER THEM (#387): LinkedIn, X, WhatsApp, and since
 * #789 the Instagram Story file share LAST. Last because it is the only conditional entry: it is absent
 * on desktop browsers and on the prerendered snapshot, so placing it anywhere but the end would make the
 * three deeplinks move position depending on the reader's browser. Appended, the owner's order for the
 * three is untouched wherever it appears.
 *
 * THE ORDER IS PART OF THE SHARED CONTRACT, not a per-component choice. It was briefly not: the modal was
 * reordered first and read a derived `MODAL_TARGETS` so the footer would not move silently before the
 * owner had ruled on it. He then ruled — *"ajusta o rodapé também"* — and the derived list was collapsed
 * back into this one. Keeping a second ordering whose only reason was a divergence that no longer exists
 * is how #314's original drift starts over.
 *
 * THE CLIPBOARD CONTROL IS NOT IN THIS LIST and cannot be: it has no `href` builder and never leaves the
 * page. Both entry points render it FIRST, ahead of this list. That is the one ordering fact this file
 * cannot enforce for them, so it is stated here and asserted in both components' tests.
 *
 * WHY COPY-LINK LEADS, since the opposite is defensible and was argued: the footer's job is distribution,
 * and putting the three deeplinks first suits a reader deciding *where to send it* rather than *how to
 * save it*. That was overruled. Copy-link is the only option that never leaves the page, it is the one
 * the owner ranked first, and in the footer it was last while styled identically to the three deeplinks —
 * so it did not even read as a different KIND of thing. A stated priority contradicted on the surface a
 * reader reaches after finishing the article is worse than a defensible alternative order.
 */
export const SHARE_TARGETS: readonly ShareTarget[] = [
  // LinkedIn ignores any title parameter and reads the OG card from the URL itself — which is why the
  // per-locale OG tags are what actually decides how a shared article looks there.
  {
    kind: 'href',
    key: 'linkedin',
    label: 'LinkedIn',
    nameKey: 'share.onLinkedin',
    Icon: LinkedinMark,
    href: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}`,
  },
  {
    kind: 'href',
    key: 'x',
    label: 'X',
    nameKey: 'share.onX',
    Icon: XMark,
    href: (u, t) => `https://x.com/intent/tweet?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}`,
  },
  // WhatsApp takes ONE `text` parameter — no separate title field — so title and URL are joined with a
  // newline. Without it the two run together in the message box.
  {
    kind: 'href',
    key: 'whatsapp',
    label: 'WhatsApp',
    nameKey: 'share.onWhatsapp',
    Icon: WhatsappMark,
    href: (u, t) => `https://wa.me/?text=${encodeURIComponent(`${t}\n${u}`)}`,
  },
  // #789. The reader's own Instagram Story: the article's vertical card (#662), in the page's locale,
  // fetched through slice A's path helper and never a retyped path. The key IS slice A's `utm_source`
  // literal, so the `share_complete` target and the source printed in the card's QR are one spelling.
  // No outbound UTM: no URL of ours travels in this share; the QR inside the card carries the only link.
  {
    kind: 'file',
    key: STORY_SOURCE,
    label: 'Instagram',
    nameKey: 'share.onInstagramStory',
    Icon: InstagramMark,
    file: (articleKey, locale) => ({
      path: storyCardPath(articleKey, locale),
      name: storyCardFileName(articleKey, locale),
      type: STORY_CARD_TYPE,
    }),
  },
];

/**
 * The absolute, UTM-tagged article URL for one target.
 *
 * TAGGED BEFORE the href builder encodes it (#272). Appending after encoding puts a raw `&` inside
 * WhatsApp's single `text=` field, which WhatsApp reads as its own parameter and truncates the message
 * at — the link still opens and still looks right, so the test asserts on the DECODED inner URL.
 * Verified by mutation: the wrong order leaves every other assertion green.
 *
 * `path` is the LOCALE-PREFIXED article path (`/pt/blog/meu-compromisso`). The slug is per-locale
 * (ADR-0036, *Localized article slugs*), so a link built from the wrong edition's slug sends a pt reader an English article — the
 * caller resolves it, nothing here guesses.
 */
export const shareHref = (target: LinkShareTarget, path: string, title: string): string =>
  target.href(withShareUtm(`${SITE_URL}${path}`, target.key), title);

/** The copy-link destination — the FIRST option in both entry points now (#387), and the only one that
 *  never leaves the page. */
export const copyLinkUrl = (path: string): string => withShareUtm(`${SITE_URL}${path}`, 'copy-link');
