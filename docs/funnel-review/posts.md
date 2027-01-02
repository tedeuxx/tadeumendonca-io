# Funnel-review post record

One line per post the owner publishes under the communication and channel strategy
([requirements document](../tadeumendonca-io-product-requirements-document-communication-channel-strategy.md),
section 8). It records which address each post carried, so the funnel review can match a post to its
sessions, which sprint-07's finding 1 could not (#819). This file is declared in
[`declarations.md`](./declarations.md), which is where the rite reads the baseline rule that counts
over it.

## Format

Column 0, read literally by `apps/fed/scripts/funnel-posts.mjs`. A line that does not start with
`post: ` or `reach: ` is prose and records nothing.

    post: <piece-key> <platform> <post-language> <posted-date> <address> <post-url> <format>
    post: - <platform> <post-language> <posted-date> - <post-url> <format>
    reach: <post-url> unread
    reach: <post-url> read <YYYY-MM-DD> owner-native-ui <metric> <value>

The template is indented by four spaces so that it records nothing; a real line starts at column 0.
The second `post:` form is a post with no article and no link, a rotation post: its piece and address
fields are each `-`.

- **`<piece-key>`** is the article's content file stem, the same key `declarations.md` declares, or
  `-` on a rotation post.
- **`<platform>`** is `linkedin`, `x`, `instagram` or `youtube`.
- **`<post-language>`** is the language of the post, not of the reader. A LinkedIn post is one bilingual
  post, written as its opening language first: `pt-en` or `en-pt`. An X thread is English only since
  2026-12-28 (#605): `en`. An Instagram Story and a YouTube Short are one language each: `pt` or `en`,
  ~~with one post per language for a piece~~ *(struck 2027-01-01, #954: a piece has one Story, in the
  language the owner picks)*. A Short has one post per language for a piece. The language the reader landed in is a different field: it
  comes from the session, in the figures the script prints.
- **`<posted-date>`** is the day the post went out, `YYYY-MM-DD`.
- **`<address>`** is the link the post carried, **verbatim, with its campaign tags**. A LinkedIn or X
  post carries the neutral address `/blog/<en-slug>` (ADR-0036, *A neutral, self-canonical share URL per article*); an Instagram Story and a YouTube Short carry the
  edition in their own language, `/pt/blog/<pt-slug>` or `/en/blog/<en-slug>` (#926). Every address carries `utm_campaign=author-post` (owner ruling on #819, ADR-0005, *Campaign tagging of shared links*);
  a LinkedIn, X or Instagram address carries `utm_source=<platform>` and `utm_medium=social`.
- **`<post-url>`** is the post's own address on the platform. An X thread is recorded by its first
  post's address.
- **`<format>`** is the post's social-post format code from the closed catalog in rule 26 of the
  method's `published-voice` skill (tedeuxx/mhw#564; merged into the method's integration branch
  `rc/next` by tedeuxx/mhw#573 on 2026-11-23): `F1`, the article's post (the digest on LinkedIn, an
  opinion thread on X), which carries a piece and the
  link; or `F2`, `F3a`, `F3b` or `F3c`, a rotation post, which carries neither and is written in the
  second form. A post recorded with no code is `unlabelled`, **never a guessed code**, and may take
  either form. The catalog covers LinkedIn and X posts only, so an Instagram Story and a YouTube Short
  are `unlabelled` and keep their piece and address. The `funnel-review` skill of the same change writes this code as the
  `<format>` segment of its post figure spelling, `<metric>.<format>.<post>`, compares posts by it, and
  leaves `unlabelled` posts out of every per-format comparison.
- **`reach:`** is the post's native reach (impressions, members reached, views), which exists only
  inside each platform. It is the owner's reading, never a measurement here: `unread` until he reads it,
  then `read <date> owner-native-ui <metric> <value>`, one line per reading. Every post has at least one
  `reach:` line, so a reach nobody has read says so instead of being absent.

`node apps/fed/scripts/funnel-posts.mjs` checks every line against the site and prints the baseline
count. With a period name as its argument, it also prints the `figure:` lines that match each post
to its sessions; `declarations.md` states the `session-row:` lines it reads. A rotation post names no
piece, so it fills no slot of the baseline count and has no session figure; the funnel review reads
its metrics on the platform.

## Posts

None recorded yet. No piece has shipped under the strategy. The tagged addresses come from
`npm --prefix apps/fed run gen-distribution`.
