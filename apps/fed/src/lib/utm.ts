// Campaign tagging for the article share affordances (#272).
//
// These three values are effectively IMMUTABLE once a link is shared. A tagged URL lives on in someone
// else's chat history and timeline, so a later rename does not migrate anything — it splits the series
// in two, silently. That is why the campaign names a MECHANISM ("a reader sent this") rather than a
// moment or an article: a value that never needs renaming cannot be renamed wrongly. ADR-0005 (*Campaign tagging of shared links*) carries
// the reasoning; this module is the single place the strings exist.

/** GA4's default channel grouping puts a session in *Organic Social* when the medium matches its social
 *  regex. `social` matches; `social-share` and `share` do NOT — they fall to *Unassigned*. This matters
 *  more than it looks: `x` is not in GA4's built-in source-category list (it still knows `twitter`), so
 *  the medium is the only thing keeping X in the same bucket as WhatsApp and LinkedIn. Do not "improve"
 *  this string. */
export const SHARE_MEDIUM = 'social';

/** The campaign is the ONLY slot that separates a link a READER sent from a link the AUTHOR posted, and
 *  that separation is the whole measurement. `author-post` is the site author's own distribution kit
 *  (ADR-0005, *Distribution to LinkedIn and X*): since #818 `scripts/gen-distribution.mjs` tags every
 *  link it scaffolds with it (LinkedIn, X and both YouTube Shorts, the owner's ruling on #819), so the
 *  separation now holds by construction rather than by the drafts happening to emit a clean URL. Since
 *  #820 the short video's closing QR (`scripts/video.mjs`) carries it too, with the platform's own source
 *  (LinkedIn, X or YouTube), never `reader-share`. Since #904 the owner's own Instagram Story carries it
 *  with `utm_source=instagram`: the kit's Story link and the QR on the card rendered for him.
 *
 *  `author-`, not `owner-`: `reader` is a role toward the CONTENT, and its matched counterpart is the
 *  person who wrote it. `owner` is a role toward the PROPERTY, and a recipient glancing at the URL under
 *  a personal essay would read a proprietor rather than an author — the one register the positioning
 *  keeps off every surface. Chosen now because the value is still reserved: the day it is first used it
 *  joins the immutable set with everything else here. */
export const SHARE_CAMPAIGN = 'reader-share';
export const AUTHOR_CAMPAIGN = 'author-post';

/** The campaign on the QR printed on the committed vertical Story card (#662; the 2026-11-21 amendment
 *  to ADR-0005's *Campaign tagging of shared links*). It names the ARTIFACT: the card a reader sends to
 *  their own Instagram Story (#789). So it measures arrivals from that card apart from the link shares
 *  (`reader-share`), whose lifetime and mechanism differ. The author's own Story is not counted here: it
 *  carries `AUTHOR_CAMPAIGN`, on a card rendered apart and never committed (#904). A printed QR outlives
 *  every Story and cannot be re-tagged, so this string is immutable from the first card generated with
 *  it. A frame reusing the card's layout elsewhere (#820) passes its own QR payload, never this one. */
export const STORY_CAMPAIGN = 'story-card';

/**
 * Where a share came FROM, as GA4 will read it.
 *
 * `share-sheet` NO LONGER HAS AN EMITTER (#314). `ShareButton` used to invoke the Web Share API,
 * falling back to a clipboard copy; it now opens a modal rendering the same target list the footer
 * block renders, and the OS sheet — being an OS surface the footer cannot offer — could not survive
 * that unification. The value stays defined rather than removed: it is stamped on links already shared,
 * and ADR-0005 (*Campaign tagging of shared links*) treats a campaign literal as immutable once out, so deleting it would orphan rows that
 * still arrive.
 *
 * The REASON it was tagged is kept, in the past tense, because it is still true of those rows and it is
 * the argument a future emitter would have to answer: the sheet does not tell the page where the reader
 * sent the link, so guessing a platform would have been a fabricated dimension — but leaving it
 * untagged was worse, since the sheet was the PHONE affordance and phone is where WhatsApp sharing
 * happens, so an untagged sheet would have biased the count against the channel the pt-BR audience uses
 * most (#272).
 *
 * `copy-link` exists because the same rule turned on this module's first version. `ShareButton` then
 * built ONE url and branched — the Web Share API when it existed, the clipboard when it did not — and
 * tagging before the branch stamped `share-sheet` on a desktop copy-paste: a value naming a mechanism
 * the code had just established did not happen. The branch is gone; `copy-link` is now the modal's
 * copy option and the footer's, and it is still the truthful name for what happened.
 */
export type ShareSource = 'whatsapp' | 'x' | 'linkedin' | 'share-sheet' | 'copy-link' | 'instagram';

/**
 * The source stamped on the Story card's QR (#662), and on the author's own Story (#904). `instagram`, not `instagram-story`: the network is
 * the source and the artifact is already the campaign (`STORY_CAMPAIGN`), the split the 2026-10-16
 * amendment in ADR-0005's *Campaign tagging of shared links* applies to profiles. Exported as a
 * constant so the build-time generator, which cannot type-check its own literal, takes the spelling
 * from here rather than retyping it.
 *
 * #789 (the reader's share-to-Story) is the first EMITTER of this value as a `share_complete` target:
 * the key of the file-share target in `shareTargets.ts` IS this constant. #662 only prints it into the
 * QR. What the event means on this target (the OS sheet resolved, not a posted Story) and the GA
 * dimension's registration are recorded in ADR-0005's *The GA4 event schema is immutable once it
 * collects*, as amended by #789.
 */
export const STORY_SOURCE: ShareSource = 'instagram';

/**
 * Sources only the AUTHOR posts to (#817; ADR-0005, *Campaign tagging of shared links*, amended 2026-11-21).
 *
 * `youtube` is a distribution channel, not a reader-share destination: a YouTube Short's description
 * carries the author's per-language link, and no reader can share an article TO YouTube. So it lives
 * outside `ShareSource` on purpose. `ShareSource` also types `ShareCompleteTarget`, the GA `target` of
 * the reader's `share_complete` event, and adding `youtube` there would admit a value that can never be
 * emitted. The medium stays `social` (the whole point of `SHARE_MEDIUM`) and the campaign is the
 * existing `author-post`; no new medium and no new campaign.
 */
export const YOUTUBE_SOURCE = 'youtube';
export type AuthorSource = typeof YOUTUBE_SOURCE;

/**
 * Append the campaign parameters to an absolute article URL.
 *
 * Returns the RAW url — callers that embed it in another URL's query string must encode it themselves,
 * and must do so AFTER this call. Encoding first and appending after produces a raw `&` inside
 * WhatsApp's single `text=` field, which WhatsApp reads as its own parameter and silently truncates the
 * message at that point. The link still opens, still looks right in a test that greps for a substring,
 * and delivers half a message.
 *
 * An author-side source REQUIRES `AUTHOR_CAMPAIGN`, by type. The default campaign is `reader-share`,
 * and `youtube` + `reader-share` would claim a reader shared to a place readers cannot share to.
 */
export function withShareUtm(url: string, source: ShareSource, campaign?: string): string;
export function withShareUtm(url: string, source: AuthorSource, campaign: typeof AUTHOR_CAMPAIGN): string;
export function withShareUtm(
  url: string,
  source: ShareSource | AuthorSource,
  campaign: string = SHARE_CAMPAIGN,
): string {
  const u = new URL(url);
  u.searchParams.set('utm_source', source);
  u.searchParams.set('utm_medium', SHARE_MEDIUM);
  u.searchParams.set('utm_campaign', campaign);
  return u.toString();
}
