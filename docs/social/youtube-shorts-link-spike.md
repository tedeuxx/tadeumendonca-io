# Spike: can a YouTube Short carry a clickable link to an article

Refs #815. Status: final. The owner ruled on 2026-11-20 that his own unlisted test upload is the source
for every row. The official help pages below are context, not the source.

## Context: what YouTube's own help pages say (read 2026-12-05)

| Placement | Help-page statement | Points to |
|---|---|---|
| (a) Short description | URLs "placed in Shorts comments & Shorts descriptions" are listed as non-clickable, "to reduce spam and scam attempts". No surface is exempted. | text only |
| (b) Pinned comment | Same row as (a): a pinned comment is a Shorts comment. | text only |
| (c) Related video link | Clickable, "below your channel handle". The creator selects "a Related Video from your channel", which must be public or unlisted. Needs advanced feature access. | a YouTube video on the same channel, never an external URL |
| (d) External-link features | The only clickable external link on a Short in the table is the brand deal link, which a brand partner must report to YouTube through YouTube Creator Partnerships. It points to "the brand's site or a specific product page". | a brand partner's site; not available for the owner's own article |

Sources, all read 2026-12-05:

- Sharing links with your audiences: https://support.google.com/youtube/answer/13748639
- Add a related video to your YouTube Shorts: https://support.google.com/youtube/answer/14075157
- Brand Partnerships: External Links on Shorts: https://support.google.com/youtube/answer/17081657
- External links policy: https://support.google.com/youtube/answer/9054257

## Observed on the test upload (2026-12-05)

One unlisted test Short was uploaded through YouTube Studio, in the owner's own browser session, by the
orchestrating agent at his request. This
note does not publish its URL. The description and a top-level comment each carry the plain article
URL.

How each surface was read:

- **Desktop web:** clickability was read from the rendered page, by checking whether the URL text sits
  inside an anchor element. Both the watch view and the Shorts player were checked for the description;
  the comment was checked in the watch view only, because the Shorts player's comments panel was not
  opened.
- **Mobile app:** the owner looked on his own phone, in the YouTube app: «não ficou clicavel»
  (translated: it did not become clickable), for both the description and the comment.
- **Mobile web:** not measured. `m.youtube.com` redirects a desktop browser to the desktop site.

Channel feature eligibility on the day: the channel has not completed YouTube's one-time "advanced
features" verification, an identity step (phone) that an agent does not perform. Pinning a comment and adding a
related video both need it. The Studio upload flow offered no external-link feature for this channel.

| Placement | Mobile app | Mobile web | Desktop web | What a viewer must do | Source |
|---|---|---|---|---|---|
| (a) Description | not clickable | not measured | text, no anchor | copy the URL text by hand | observed on the test upload, 2026-12-05 |
| (b) Comment, unpinned | not clickable | not measured | text, no anchor | copy the URL text by hand | observed on the test upload, 2026-12-05 |
| (b) Pinned comment | not observed | not observed | not observed | not observed | blocked by the channel's advanced-features verification, 2026-12-05 |
| (c) Related video | not observed | not observed | not observed | not observed | blocked by the channel's advanced-features verification, 2026-12-05 |
| (d) External-link feature | not offered | not offered | not offered | not applicable | observed in the Studio upload flow, 2026-12-05 |

The two blocked rows were not unblocked, and the reasons this does not change the finding are the
help-page rows above, not an observation:

- (b) pinned: a pinned comment is still a Shorts comment, and the help page lists Shorts comments as
  non-clickable.
- (c) related video: it can point only to a YouTube video on the same channel, never to an external
  URL, so it can never open the article.

If the owner later completes the verification and a pinned comment proves clickable in the mobile app,
this finding reopens.

Test upload final state: kept unlisted as of 2026-12-05; the owner decides whether to remove it.

## Rule for the closing line

"Traffic" only if at least one placement opens the article from the mobile app, where Shorts are
watched. A link that works on desktop only, or that reaches only another YouTube video, does not count.

## Finding

No placement opened the article from the mobile app on the test upload, and the two placements left
unobserved cannot open it according to YouTube's own help pages.

*YouTube serves audience only*
