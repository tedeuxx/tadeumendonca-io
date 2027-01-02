# tadeumendonca-io — Product Requirements Document: the Harness Engineer journey

- **Status:** interview of 2027-01-01; the record format is agreed. What the owner has not ruled on is marked *proposed*
  or listed under *Open decisions*
- **Subject:** `harness-engineer-journey`
- **Changes:** what the site publishes from now on. Keeps [ADR-0002](./adr/0002-fully-static-spa-no-backend.md) (static
  site, no backend), [ADR-0005](./adr/0005-og-coverage-every-public-url.md) (social metadata on every public page) and
  [ADR-0036](./adr/0036-per-locale-urls-prerender-hreflang.md) (one address per language). The channels and their jobs
  stay as the [communication and channel
  strategy](./tadeumendonca-io-product-requirements-document-communication-channel-strategy.md) sets them; its audiences
  are in question (section 2 and open decision 7)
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

### 2. Readers

| Reader | What they take away | Status |
| --- | --- | --- |
| A professional with a background similar to his | the mindset: how to decide, and not only what to configure | ruled as a reader; as the main one, *proposed* |
| The three audiences of the channel strategy | a problem they recognise and a test they can run | two of the three are open: decision 7 |
| An agent harness session | the same record, in a form that it can search and read | ruled |

The channel strategy ranks none of its three audiences above the others. A main reader would change that, so it is part
of what the owner reviews here.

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

- **A list of records**, newest first, with a filter by type of mechanism.
- **One page for each record**, at its own address in each language, in Portuguese and English as the rest of the site.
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
  Markdown, the index or `/llms.txt`.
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

On 2027-01-01 there were 451 closed Issues in `phw` and 296 here, by `gh api -X GET search/issues -f
q='repo:<owner>/<name> is:issue is:closed' --jq .total_count`.

**Proposed**, in this order:

1. The sweep reads both repositories and writes candidates to Notion. It publishes nothing.
2. It drops a candidate with no harness feature in it, and marks each other one as with or without public proof.
3. He selects from the ones with proof.
4. Where the Issue does not hold his reasoning, he is interviewed, one question at a time.
5. Each selected record follows the normal content route: written, reviewed and approved by him before it is published.

### 9. Text and short video

**Ruled:** a record *"can have a text version and a short-video version, used according to the strategy of each channel
when needed"*. The text is always there. A video never holds a record back, as the channel strategy already says.

**Ruled:** the next publication comes out in this format. There is no date: the current focus is the product, not
publishing.

## What this makes stale

| Surface | What has to change |
| --- | --- |
| `AGENTS.md`, the mission, and the note in `my-commitment.pt.md` and `my-commitment.en.md` | they say that the harness is the workshop and not the subject, which section 1 reverses |
| `published-voice` | it describes articles of 900 to 1,300 words and has no short record. Rules 27, 28 and 30 (the ongoing book, the closing reflection, the cover and footer pair) are written for every article, and nothing says which of them bind a record. Rule 29 says that harness engineering is never mandatory subject matter, and rule 27 that the site is an ongoing book: section 1 reverses the first and replaces the second |
| The landing texts, the site description for search and previews, the alternative text of the default social card and the headline of the CV (`messages.ts`, `site.ts`, `index.html`, `profile.ts`), with the tests that pin them | they carry the current mission (open decision 1) |
| `content-publishing` and the content agents | the steps assume an article with a cover and a footer image |
| Channel strategy | it counts one article for each sprint, and its posts link to an article. Two of its three audiences are in question (open decision 7) |
| `AGENTS.md`, *What this repository is* and *The routes* | they list the site's surfaces without the catalog |
| `README.md` and the description in the root `package.json` | they carry the current mission. The first also describes the book, the surfaces and the articles list, which section 1 replaces |
| `funnel-review` | its reading marks are for each article, and a short record may be too short to have them |
| ADR-0005 and ADR-0036 | their social card, tagging and share-address rules are written for articles. The implementation amends them |
| `/analytics` page | it lists the events that the site sends, and changes only if the record pages add or change one |

## Out of scope

- An MCP server, hosted or local, a search service or any backend.
- Rewriting the seven articles as records.
- Changing the channels or their jobs.
- New guards for third-party data in the catalog. The rules that already bind every public text stay in force.

## Open decisions

Each is written as open, not guessed.

1. **The words of the new mission**, on every surface that the table above names. The direction is ruled (section 1);
   the text that readers see is his to approve.
2. **What one record triggers on the channels**: a LinkedIn post, a thread and a Story for each one, or only for
   selected ones, and whether it counts as the piece of the sprint. The first load cannot be cut into Issues before
   this.
3. **How we know that it works.** An agent that reads the files does not appear in Google Analytics, and the site keeps
   no access log. The measure for people and the one for agents are both undecided.
4. **Where "Harness Engineer" appears** beyond the name of the series. Positioning is his to decide, and it would also
   touch the CV, the landing page and the profiles.
5. **The name and the address of the catalog**, and whether it takes the place of the articles list on the landing page.
   In this repository "catalog" already means the portfolio. Addresses are permanent, so this also settles, before the
   first record, whether a record has a share address with no language and a slug for each language, as an article does.
6. **How many records the first load publishes**, and whether they come out together or one at a time.
7. **What the site gives the readers outside software work**, and the ones who use AI in their personal life. The
   channel strategy counts both as audiences, and the site now speaks only of the journey as a Harness Engineer. Either
   records are written for them about harness features, or the strategy drops them. None of the sampled cases is about
   either.
8. **The open Issues for long articles**: whether each one becomes a record, stays as it is or is closed.
