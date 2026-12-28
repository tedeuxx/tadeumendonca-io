# sprint-11 — planning

commit: 4942b43654e2ebe28fc09d7384fe1814b997425a
assembled: 2026-12-28  ·  repositories: tedeuxx/tadeumendonca-io (loop-mode scrum). `docs/loop-mode.md` also names tedeuxx/tadeumendonca-skills, which this session could not read.

## The pool as assembled

Assembled with REST: `gh api "repos/tedeuxx/tadeumendonca-io/issues?state=open&per_page=100"`, pull requests filtered out.

- Eligible (`ready`, `product` or `loop`, not `blocked`): 3 — #861, #860, #662.
- Awaiting the owner (no `ready`): 5 — #865, #834, #888, #445, #890.
- Blocked: 3 — #858, #859, #873.
- Content: not drained.

Proposals read from docs/retrospective/sprint-10/: none; the directory does not exist, because the closing rites of sprint-10 have not run. Its sweep report is in PR #889, not merged yet.
Funnel candidates: 0 — no report in docs/funnel-review/ carries one.

The owner's rulings of the day are the input of this planning: structural work goes first, in one sprint, and content production comes after it. The scope is what is missing to run fully in cloud sessions, and what the new editorial line changes in the rules.

## The ranking as returned

product-lead, one isolated read-only dispatch, condensed. The order is `judgement`: no order of record existed.

1. Cloud instructions made true — in. Every session reads false instructions today.
2. Route of the private layer — in, after 1: both edit `AGENTS.md`.
3. #873, GA4 read — in. The route is measured; the text and the query remain.
4. #605, editorial ruler — in, one change. Rules for the next piece.
5. Migration of the private layer, absorbing #858 and #859 — in, conditional on the owner and his machine.
6. Image generator — in, first to drop. Rule 30 of `published-voice` requires a cover on every article.
7. Posting tool — out. It needs the owner's account, and ADR-0005 keeps posting manual.
8. `utm_content` — out. It informs nothing until two versions of a post ship.

Process findings: nobody but the owner can merge from a cloud session today (PR #891 carries `APPROVE-EXECUTOR-BLOCKED`); post numbers of LinkedIn and X have no route but the owner; `.claude/settings.json` asks before each edit under `.claude/`, so an unattended build may stop there (not tested).

## The composition as proposed

| # | item | in/out | why |
|---|---|---|---|
| new | cloud instructions | in (1) | ranking |
| new | private layer route | in (2) | ranking; shares `AGENTS.md` with 1 |
| 873 | GA4 read, rewritten | in (3) | ranking; no longer waits for mhw#749 |
| 605 | editorial ruler, rewritten | in (4) | owner ruling of the day |
| new | private layer migration, with #858, #859, #860 | in (5) | ranking; conditional |
| new | image generator | in (6) | ranking; first to drop |
| 861 | ongoing-book calibration | out | its rules are already in `published-voice`; what remains is a check |
| 662 | Stories card | out | delivered by PR #798; only the owner's phone scan remains |
| 888 | deploy role trust | out | first in the queue of the next sprint |
| 865, 834, 445 | baseline, delivery gates, `/architecture` gloss | out | not gaps of the cloud route |
| 890 | article link | out | PR #891 is approved and waits for the merge |

## The activation log

Activation 1 (2026-12-28): "Confirmar o sprint 11, que deixa a base pronta na nuvem?" Options: Confirmar os seis itens / Só os quatro sem Mac / Mudar a composição. Answer: "Confirmar os seis itens".

The composition he read also stated: #712 closes, because it was published; #858, #859 and #860 close with item 5; private work items live in the private layer; article length stays; the rule against posing as an authority stays; the merge stays his act; he supplies the numbers of LinkedIn and X.

One departure from the rite: four of the six items had no Issue when he confirmed. They are filed after his answer, and described and estimated before any build.
