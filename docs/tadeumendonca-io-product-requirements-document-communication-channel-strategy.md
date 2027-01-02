# tadeumendonca-io — product requirements document: communication and channel strategy

- **Status:** agreed in interview, 2026-11-20; revised 2026-12-28 (#605: sections 1 and 3 to 6, and what they
  made false elsewhere); open decisions listed at the end
- **Subject:** `communication-channel-strategy`
- **Revises:** [ADR-0005, *Distribution to LinkedIn and X*](./adr/0005-og-coverage-every-public-url.md#distribution-to-linkedin-and-x) (which channels, and the post
  format; formerly record 0038); keeps [ADR-0036, *A neutral, self-canonical share URL per article*](./adr/0036-per-locale-urls-prerender-hreflang.md#a-neutral-self-canonical-share-url-per-article) for text posts
- **Next step:** `prd-to-issues`, when the owner asks for it

## Why

The site publishes one bilingual piece at a time and distributes it by hand to LinkedIn and X
(ADR-0005, *Distribution to LinkedIn and X*). The first measured period shows where that breaks. The figures come from
[`docs/funnel-review/sprint-07.md`](./funnel-review/sprint-07.md), consenting sessions only, about one
day of exposure:

- The LinkedIn post reached 126 members (200 impressions) and produced **1** link visit.
- The English edition got **0** measured readers. All 12 reading-progress events were Portuguese.
- Instagram and WhatsApp each brought 3 of 18 sessions, as many as LinkedIn. Neither is in ADR-0005, *Distribution to LinkedIn and X*.
  X brought 1.

The owner chose to rebuild the strategy from zero rather than tune the post format alone.

## Target behaviour

### 1. Three audiences

Owner ruling, 2026-12-28:

- people in the IT industry;
- the general workforce;
- people who use AI in their personal life.

~~Every channel, format and language rule serves IT-industry peers with 10+ years of career, and a choice
that serves another audience better and this one worse is the wrong choice.~~ *(Struck 2026-12-28.)* The
2026-11-20 quote, translated, was: *"I need to define one target audience first, for the whole initiative:
my peers in the IT industry, with more than ten years of career."*

The editorial line, same day: a site piece delivers the how, close and personal. *«eu preciso aproximar e
tornar algo mais pessoal com as pessoas»* · *«criar conteúdos que as pessoas achem prazeroso e
interessante a experiência ao consumir»* · *«eu quando consumo esse tipo de conteúdo técnico pra mim eh
prazeroso quando aprendo algo que não sei e vejo que é viável fazer»*

### 2. Two objectives, held together

> Owner: *"1 and 3"*: reading on the site **and** audience on the networks.

- **Reading on the site**: visits and reading depth, measured per piece and per language.
- **Audience on the networks**: native reach and engagement on each platform.

The post format (section 5) is how the two coexist: the native post earns attention, the article earns
the read.

### 3. Channels

Owner ruling, 2026-12-28: four channels, each with its own job.

| Channel | Job | Authored by the owner |
| --- | --- | --- |
| LinkedIn | reactions first, the article link second | yes |
| X | opinion threads, in English only, with the article link at the end | yes |
| Instagram | his personal account, one Story per article, with the link | yes |
| YouTube | Shorts first, one audience per video, illustrated, in his own recorded voice | yes |
| WhatsApp | reached only through the reader's own share from the site | no |
| LinkedIn newsletter | not in the portfolio (rejected with the "every channel" option) | no |

- LinkedIn: *«eu acho que no linkedin otimizar para reações eh mais importante, o link para artigo vira
  segundo objetivo»*
- X: *«o x acho que só faz sentido publicações em inglês. o formato que mais faz sentido são threads de
  opinião.»* · *«a thread pode ser finalizada com um link para o artigo do site»*
- Instagram: *«eu pensei em um story com link/qr code apenas»*
- YouTube: *«pro youtube o shorts eh meu primeiro formato alvo»* · *«sim, os short videos precisam já
  começar com minha voz»* · *«para esse formato, provavelmente cada vídeo fica em uma persona»*

**Ruled:** a Short never holds a piece back, so no post waits for a video. **A default he may change:** a
piece is published when the LinkedIn post and the X thread are out; the Story is noted and a Short does
not count.

~~The channels are LinkedIn, X and YouTube; Instagram is reached only through the reader's share; a
publication is incomplete until it exists on all three in the same batch.~~ *(Struck 2026-12-28. The
2026-11-20 choice was «LinkedIn + X + YouTube».)*

### 4. Language

**X is in English only** (2026-12-28). ~~**The languages of LinkedIn posts, Shorts and Stories are open**;
the text in force below stands until he rules.~~ *(Struck 2027-01-01,
[#954](https://github.com/tedeuxx/tadeumendonca-io/issues/954): all three are in both languages. LinkedIn is
one post, Portuguese first and English below; Shorts and Stories have one version per language.)*

| Channel | Language | Link |
| --- | --- | --- |
| LinkedIn | ~~open. In force here:~~ *(2027-01-01, #954)* one bilingual post, Portuguese first, English below | neutral |
| X | English | neutral, at the end of the thread |
| Instagram | ~~open.~~ *(2027-01-01, #954)* One version per language. The Story card is in the shared link's language. It carries the title; an article with approved teasers also carries its illustration, two teasers and a call to scan, with a small QR in the corner ([#933](https://github.com/tedeuxx/tadeumendonca-io/issues/933)) | that language's address, as link and QR |
| YouTube | ~~open. In force:~~ *(2027-01-01, #954)* one render per language | per language, as text |

The LinkedIn order is his ruling of 2026-11-20, *«Portuguese wins»*
([on #816](https://github.com/tedeuxx/tadeumendonca-io/issues/816#issuecomment-7050424802)), and
`published-voice` rule 19 follows it.

- **The LinkedIn post carries the neutral share URI** (`/blog/<en-slug>`, ADR-0036, *A neutral,
  self-canonical share URL per article*), and so does the X thread. The site resolves the language by its
  rule: path, then stored choice, then the edge hint (#669, #788), then the browser, then English.
- **The per-language URIs** (`/pt/…`, `/en/…`) serve the specialised cases: the per-language YouTube
  Shorts, and the Instagram Story, whose link and QR name the language of its card (2026-12-31,
  [#926](https://github.com/tedeuxx/tadeumendonca-io/issues/926): a link that names a language opens in
  it, whatever the reader's stored choice or browser say).

~~Text is one bilingual post per platform, X included, opening in English.~~ *(Struck 2026-12-28 for X.)*
The 2026-11-20 quotes, translated: *"Portuguese and English on every platform, organised as single posts
in text; video would have to be regionalised content."* · *"It varies per platform, while the web app has
regionalised links for each supported language."* · *"We have the non-regionalised URI, with a
default-language rule, and the specialised ones."*

### 5. Post format

- **LinkedIn:** the article post is the digest of `published-voice` (format `F1`, the turn held back),
  with the article link. Reactions first, the link second.
- **X:** an opinion thread in English, ending in the article link (`F1`). Which digest rules bind a thread
  is stated in `published-voice`, with what is still open.
- **Instagram:** a Story with the link or its QR code.
- **No post waits for a video.** Whether a video goes with a LinkedIn post or a thread when one exists is
  not ruled.

~~Each LinkedIn and X post is a short video, a teaser text and the article link, replacing the digest.~~
*(Struck 2026-12-28.)* The 2026-11-20 quote, translated: *"Capturing traffic in LinkedIn and X posts has
to catch attention with short videos, text with a teaser, and a link to the article."*

### 6. Video: illustrated Shorts in the owner's recorded voice

- YouTube Shorts are the first video format. Each is **for one audience** and **illustrated**.
- **The narration is his own recorded voice** (2026-12-28). ~~Narration is synthetic speech in a clone of
  his voice.~~ *(Struck 2026-12-28.)*
- A repository script renders the video from the article, as decided on 2026-11-20 (*generated by the
  repository*). What leaves the repository is the rendered output, not the copy drafts, which stay private
  as ADR-0005, *Distribution to LinkedIn and X* requires.
- The code does not do this yet: ADR-0005's 2026-12-28 amendment says what lags.

```mermaid
flowchart LR
  A[Article] --> G[Video generator]
  R[His recorded narration] --> G
  G --> YT[YouTube Short for one audience]
  YT --> S[Site: per-language URI]
```

### 7. Cadence

> Owner chose: *one piece per sprint.*

One piece every 14 days: the article in both locales, published when the LinkedIn post and the X thread
are out *(a default he may change)*, with its Instagram Story noted. ~~One complete piece is the article, two video renders, and the
LinkedIn, X and YouTube posts.~~ *(Struck 2026-12-28.)* It lines up with the funnel-review rite.

### 8. Measurement

> Owner chose: *a three-sprint baseline before any target.*

- The funnel review measures, per channel and per language: reach, then visit, then reading depth.
- **No numeric target is set until three pieces have shipped** under this strategy. The target is then
  set from that baseline.
- Each post records the address it carried, so a post can be matched to its sessions (the change
  sprint-07's finding 1 asked for).

## Risks the owner accepted

- ~~**The voice clone puts a sample of the owner's voice with a third party**, costs money per use, and
  needs a credential in whichever place the generator runs. A video speaks words he did not say aloud.~~
  *(Struck 2026-12-28: the Shorts use his recorded voice. The clone's code and secret are still there.)*
- **Posts carry a link.** *(«Teaser» struck 2026-12-28.)* Platforms may rank link posts lower, which works against the audience
  objective. The three-sprint baseline is where this shows.
- **Unverified premise:** YouTube Shorts may not allow a clickable link in the description. If so,
  YouTube serves the audience objective only, not traffic to the site. Verify before building.
- **Cost per piece is an article and four channels, one of them a video pipeline** (2026-12-28), on a
  weekends-only schedule.

## Open decisions

Each is written as open, not guessed.

1. ~~**Voice service and spending ceiling.**~~ *(Closed by ADR-0005 on 2026-12-05 for a cloned voice;
   moot since 2026-12-28, when he ruled that the Shorts use his recorded voice.)*
2. **Where the generator runs**: on the workstation or in the pipeline. ADR-0005 put narration in the
   pipeline on 2026-12-05 for the cloned voice; where a recording enters is not decided.
3. **Video length and visual template**, within the fixed visual identity (ADR-0008).
4. **Posting stays manual and ask-first** (ADR-0005, *Distribution to LinkedIn and X*, the rejected option *Automating the fan-out*), or is automated. Not discussed.
5. ~~**The owner-authored Instagram Stories work (#662)** no longer matches the channel set.~~ *(Struck
   2026-12-28: he posts one Story per article. What happens to #662 itself is still his call.)*
6. ~~**The record.** ADR-0005 needs an amendment or a successor.~~ *(Done: amended 2026-12-05 and
   2026-12-28.)*
7. ~~**The languages of LinkedIn posts, Shorts and Stories** (section 4).~~ *(Struck 2027-01-01, #954: all
   three are in both languages.)*
8. **Whether a video goes with a LinkedIn post or an X thread** (section 5), and how many Shorts a piece
   has, given one audience per video.
