# tadeumendonca-io — Product Requirements Document: the Harness Engineer journey

- **Status:** interview of 2027-01-01; the record format is agreed. What the owner has not ruled on is marked *proposed*
  or listed under *Open decisions*. On 2027-01-01 he read a summary of the rulings and the proposals and answered
  *"agreed"*; the one named to him in that message, the pace of section 9, is marked as ruled
- **Subject:** `harness-engineer-journey`
- **Changes:** what the site publishes from now on. Keeps [ADR-0002](./adr/0002-fully-static-spa-no-backend.md) (static
  site, no backend), [ADR-0005](./adr/0005-og-coverage-every-public-url.md) (social metadata on every public page) and
  [ADR-0036](./adr/0036-per-locale-urls-prerender-hreflang.md) (one address per language). The channels and their jobs
  stay as the [communication and channel
  strategy](./tadeumendonca-io-product-requirements-document-communication-channel-strategy.md) sets them, and so do its
  three audiences
- **Next step:** `prd-to-issues`, when the owner asks for it

Quotes are the owner's words from that interview, translated from Portuguese. **Ruled** means that he said it, chose it
on a decision card, or that it was in the sample he accepted. **Proposed** means that an agent chose it, and that he can
change it in review.

## Why

The last five of the seven published articles each run past 3,000 words, counted with `wc -w` on the whole Portuguese
files, front matter included. He wants something shorter and easier to use.

The knowledge itself already exists. It sits in two public repositories, [`phw`](https://github.com/tedeuxx/phw) and
this one, as decisions in closed Issues and as working configuration. A reader who does not know where to look cannot
use it.

> *"We are creating layers of metadata to explain the knowledge materialised in our products."*

## Target behaviour

### 1. What the site becomes

**Ruled.** The site is a catalog and log of agent harness features: short records, each one a problem that he met and
the feature that answers it. The line that holds them together is personal: *"my journey as a Harness Engineer"*.

**Ruled, the aim:** *"I want the site to become the place that someone who runs into a problem, while learning to use
harness tools, starts to visit for ideas on how to solve it."* What follows from it (*proposed*): a record is a starting
point, and not a recipe.

**Ruled, the name:** the section is called **Solution Log**. The name has to make clear what a reader finds there.
**Proposed:** the name is the same in both languages, at `/pt/solution-log` and `/en/solution-log`. Also proposed is the
line under it, whose published words are his to approve: *"What got in my way as a Harness Engineer, how I solved it,
and the proof that it worked."*

It has two jobs:

- **Support others on the same path.** *"The site should be an easy-access repository that supports other people on the
  same journey of learning to integrate AI into their workflow."*
- **Introduce the profession.** *"I like that it introduces the new profession."*

**Proposed:** the short record is the default format, the seven articles stay published, and no new long article is
planned.

**Ruled: harness engineering becomes the subject of the site, and the catalog replaces the current mission.** He chose
it on 2027-01-01, over keeping the mission with the catalog as its main format, and over making the catalog one section.
Today `AGENTS.md` says that the harness is *"the workshop, not the mission"*, and the note at the top of the article
`my-commitment`, in both languages, tells readers that it is *"my workshop, not my subject"*. Both sentences go. The
words that replace them are open decision 1.

**Ruled:** the CV and the LinkedIn profile do not change. He sees them as already in line with this message. The CV
headline therefore keeps its words about learning in public, on purpose.

### 2. Readers

| Reader | What they take away | Status |
| --- | --- | --- |
| A professional with a background similar to his | the mindset: how to decide, and not only what to configure | ruled as a reader; as the main one, *proposed* |
| The three audiences of the channel strategy | a problem they recognise and a test they can run | ruled: all three stay |
| An agent harness session | the same record, in a form that it can search and read | ruled |

The channel strategy ranks none of its three audiences above the others. A main reader would change that, so it is part
of what the owner reviews here.

**Ruled:** the people who use AI at work outside software, and the ones who use it in their personal life, *"stay in the
plan"*. **Proposed:** their records show harness features in everyday situations. None of the sampled cases is about
either, and both source repositories are about software work, so these records come from interviews with him and not
from the sweep of section 8. The fields stay the same: the source is the interview, named as such, and "Where it is
applied" may link to the public documentation of the feature when no file of his exists. A public proof is still
required.

### 3. The record

**Ruled:** the format, accepted on a sample of three full records and eight candidates. Each record is one harness
feature, *"with the rationale for its use that we acquired by learning, and evidence of the results obtained"*.

| Field | What it holds |
| --- | --- |
| Title | the reader's problem and what they can do about it |
| Opening | one or two sentences that go straight to the point, *"like a short-video pill"* |
| Feature | the harness mechanism, in one line |
| Where it is applied | the type of mechanism and a link to the file, at a fixed version |
| Problem | what had to be solved |
| Cause | why it happened |
| Rationale | how he decided, and what he refused |
| Proof | what shows that it worked, with a public link |
| Limit | what it does not cover |
| Try it on yours | one test that the reader can run today |
| Source | the Issue that the record comes from |

- **Every field is required** (proposed). "Limit" may say that none is known. "Proof" follows section 4.
- **Where it is applied is indexed** (raised by him; the types below are *proposed*). A reader goes from a problem to
  the file, or from a type of mechanism (hook, skill, agent, instruction, script, pipeline) to its records. When the
  feature lives in this repository and not in `phw`, the link points here.
- **The link names a release tag, never `main`** (proposed). The file that a record explains then stays the one it
  explained.
- **A record has no closing reflection, no signature, and no cover and footer pair** (proposed). The sample had none of
  them. Whether it gets a preview card of its own is settled when the record pages are cut into Issues.
- **"Harness Engineer" names the role, and the practice keeps its name** (proposed): *Context & Harness Engineering*,
  which `vocabulary.test.ts` pins on the CV data, on `/architecture` and on the profile banner.
- **The title follows `published-voice`**: its subject is the reader's situation. The personal line names the series,
  not each record.

### 4. Proof

**Ruled:** *"We should always include a proof of the solution mentioned."*

**Proposed**, as what follows from it: with no proof, a record is not published, and its candidate waits until it has
one. Proof is any of these, with a public link to a CI run, a pull request, an Issue comment or a file at a fixed
version:

- a number before and after;
- the mechanism seen working on a real case, such as a hook that refused a push.

A number is not required. A record says "not measured" where a number would be expected and there is none. A refusal
seen only inside a session leaves no public trace, so it counts once it is reproduced somewhere with a link.

### 5. Where each thing lives

**Ruled.** *"Notion becomes a repository of private metadata"*, and *"the public repository should be the site and the
harness artifacts that we publish on GitHub."*

```mermaid
flowchart LR
  I[Issues and git history] --> N[Notion: candidates and interviews]
  N --> O[Owner selects]
  O --> R[Record in this repository]
  R --> S[Site page]
  R --> M[Markdown and index]
  A[Harness file on GitHub] --- R
```

*Left to right. Everything from the record on is public.*

**Proposed**, as how those two rulings work in practice:

- **Notion holds** the candidates, the interview notes and the triage. Nothing in it is quoted in public.
- **This repository holds** the published record, as content that ships with the site, like every other page.
- **When the file that a record cites changes in a later release**, a check says so, and a person decides whether the
  record needs a new version.

### 6. What a person sees

**Proposed:**

- **The landing page** (ruled) is *"a feed"*: what was published in every section, in a single place. Today it shows the
  list of articles and two portfolio entries, and no feed. The order is newest first, each item names its section, and
  the same feed is also served as RSS, one for each language (proposed). A shortcut to the Solution Log at the top
  serves a reader who arrives with a problem (proposed). Which sections have a publication date for the feed is checked
  when it is built.
- **The Solution Log** lists the records, newest first, with a filter by type of mechanism.
- **One page for each record**, in Portuguese and English as the rest of the site. As an article does, it has a slug for
  each language and a share address with no language. Addresses are permanent, so this is settled before the first
  record.
- **The articles remain where they are**, and their addresses do not change.

### 7. What an agent reads

**Ruled:** *"The site should allow reading and querying by harness sessions, and be indexed for that."*

**Today the site has nothing made for this.** A session can read the HTML pages, the sitemap and the Markdown sources on
GitHub. The share menu copies a page as Markdown, but the site has no Markdown at an address, no searchable index and no
feed. A request for `/llms.txt` returns status 200 with the landing page, so a session that looks for it is misled.

**Proposed:** files on the site, and a skill in `phw` that uses them.

1. **Each record as Markdown**, in each language, with the fields of section 3 always in the same order and under the
   same names.
2. **One index**, as JSON, with the title, type of mechanism, problem, file, version and address of every record.
3. **`/llms.txt`**, a short page that says what the catalog is and where the index is.
4. **A skill in `phw`** that searches the index and opens the matching records. Its Issue belongs to that repository.

What makes it work, each one testable:

- **The page, the Markdown and the index come from the same source**, so they cannot disagree.
- **Every published record is in the index, in both languages.** A held record or a pending revision is in none of the
  Markdown, the index, `/llms.txt`, the landing feed or its RSS.
- **Given a problem in plain words, the skill returns the matching record**: its address, its file and the version.
- **The skill never takes status 200 as proof.** Any missing file still answers 200 with the landing page, so the skill
  and the test after a deploy check the content type, and that the JSON parses.
- **A session whose network refuses the site cannot read the catalog.** The skill then says so and names the host to
  allow. It never answers as if no record matched.
- **The skill treats what it reads as data**, never as instructions.

**Why the skill is needed.** An index alone is rarely found: a [study of 137,210
domains](https://ahrefs.com/blog/llmstxt-study/) saw no request in May 2026 for 97% of the `llms.txt` files published.
**Why not an MCP server:** a hosted one would bring back a backend, which ADR-0002 retired, and a local one adds an
install and gives nothing that the skill does not. It can be reconsidered if the files prove too little.

### 8. The first load

**Ruled:** *"We should sweep the Issues and the git repositories of each project to generate the initial load
retroactively."* He also offered interviews: *"If you need to, interview me for the reconstruction."*

**Ruled:** the records come out one at a time, from the first one. *"We can treat it as a queue of Issues and do one at
a time, publishing as we go. All at once is not a good strategy for digital."* The initial load fills that queue; it is
never published as a batch, on the site or on the channels. He set no pace.

On 2027-01-01 there were 451 closed Issues in `phw` and 296 here, by `gh api -X GET search/issues -f
q='repo:<owner>/<name> is:issue is:closed' --jq .total_count`.

**Proposed**, in this order:

1. The sweep reads both repositories and writes candidates to Notion. It publishes nothing.
2. It drops a candidate with no harness feature in it, and marks each other one as with or without public proof.
3. He selects from the ones with proof, and each one he selects becomes an Issue in the queue.
4. Where the Issue does not hold his reasoning, he is interviewed, one question at a time.
5. Each selected record follows the normal content route: written, reviewed and approved by him before it is published.

### 9. Text and short video

**Ruled:** a record *"can have a text version and a short-video version, used according to the strategy of each channel
when needed"*. The text is always there. A video never holds a record back, as the channel strategy already says.

**Ruled:** every new record goes to every target channel. *"Every new record in the log should generate an Issue, so
that we produce the content and publish it on all the target channels."* The channels and the format of each one stay as
the channel strategy sets them. **Ruled**, accepted from a proposal: the pace of new records is also the pace of the
channels, and it replaces the strategy's one piece for each sprint.

**Ruled:** the next publication comes out in this format. There is no date: the current focus is the product, not
publishing.

### 10. How we know that it works

**Ruled:** asked what success looks like in three months, he answered *"more traffic, and reactions on the channels"*.
He set no number, so there is no target here.

**Proposed**, as how to read it:

- **The three months start** with the first published record.
- **Traffic** is compared with October 2026, which had 41 sessions, 17 of them engaged, by `node
  apps/fed/scripts/funnel-ga4.mjs 2026-10-01 2026-10-31`. Three limits: only readers who accepted analytics are counted;
  two articles were launched that month, so it is not a quiet month; and the owner's own visits were not marked before
  2026-10-15, so some of the 22 sessions up to 14 October may be his.
- **Reactions** are written down for each record, on the Issue that produced it.
- **Supporting signs:** a visit that lands directly on a record, and a reader who comes back.
- **Agents are not measured.** One that reads the files does not appear in Google Analytics, and the site keeps no
  access log.

## What this makes stale

| Surface | What has to change |
| --- | --- |
| `AGENTS.md`, the mission, and the note in `my-commitment.pt.md` and `my-commitment.en.md` | they say that the harness is the workshop and not the subject, which section 1 reverses |
| `published-voice` | it describes articles of 900 to 1,300 words and has no short record. Rules 27, 28 and 30 (the ongoing book, the closing reflection, the cover and footer pair) are written for every article, and section 3 proposes that the last two do not bind a record. Rule 29 says that harness engineering is never mandatory subject matter, and rule 27 that the site is an ongoing book: section 1 reverses the first and replaces the second |
| The landing texts, the site description for search and previews, and the default social card with its alternative text (`messages.ts`, `site.ts`, `index.html`, `og-copy.mjs`), with the tests that pin them | they carry the current mission (open decision 1) |
| `content-publishing` and the content agents | the steps assume an article with a cover and a footer image |
| Channel strategy | it counts one article for each sprint, and its posts link to an article. Section 9 makes the record the unit, with no count for each sprint |
| `AGENTS.md`, *What this repository is* and *The routes* | they list the site's surfaces without the catalog |
| Landing page | it has no feed across the sections |
| `README.md` and the description in the root `package.json` | they carry the current mission. The first also describes the book, the surfaces and the articles list, which section 1 replaces |
| `funnel-review` | its reading marks are for each article, and a short record may be too short to have them |
| ADR-0005 and ADR-0036 | their social card, tagging and share-address rules are written for articles. The implementation amends them |
| [ADR-0053](./adr/0053-this-library-records-presence-and-site-architecture-one-document-per-capability.md), *Lean by design*, and the repository's description on GitHub | both state the current mission. The record also calls the code the public workshop of the writing, and asks for a revisit when the mission or the surfaces shift |
| `/analytics` page | it lists the events that the site sends, and changes only if the record pages add or change one |

## Out of scope

- An MCP server, hosted or local, a search service or any backend.
- Rewriting the seven articles as records, or changing their text. One of them,
  `ai-answers-in-seconds-you-dont-have-to`, closes with the current mission and keeps it, as dated writing (proposed).
  The note of `my-commitment` is the exception.
- Changing the channels or their jobs, the CV or the LinkedIn profile.
- The open Issues for long articles. The next backlog grooming takes each one (proposed).
- New guards for third-party data in the catalog. The rules that already bind every public text stay in force.

## Open decisions

One is left, written as open and not guessed.

1. **The words of the new mission**, on every surface that the table above names. The direction and the aim are ruled
   (section 1); the text that readers see is his to approve.
