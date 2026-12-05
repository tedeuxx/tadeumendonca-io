# sprint-09 — planning

commit: def39303 (branch `review/sprint-08`, cut from `origin/main` de562c69)
assembled: 2026-12-05  ·  repositories: `tedeuxx/tadeumendonca-io` only (sprint tracking is scoped to this
repository; `tedeuxx/mhw` keeps its own tracker and sprints)

## Step 0 — loop mode

```
grep -m1 '^loop-mode: ' docs/loop-mode.md                                  # -> loop-mode: scrum   (-io)
git -C <mhw> show origin/main:docs/loop-mode.md | grep -m1 '^loop-mode: '  # -> loop-mode: kanban  (mhw, per 00-scope.md)
```

The two records differ. That difference follows the one-repository sprint scope: mhw runs its own tracker and is
not part of this iteration. Standing rule 15 of this repository's brief still says *"The pool spans both
repositories"*, and the ranking below flags that disagreement. This planning does not change the mode.

## The pool as assembled

```
gh issue list --repo tedeuxx/tadeumendonca-io --state open --limit 200 --json number,title,labels,milestone \
  --jq '.[]|select(.milestone==null)|"#\(.number) [\(.labels|map(.name)|join(","))] \(.title)"'
```

- **eligible: 2.** #831 and #833, both `loop` and `ready`. Neither carries `sp:N`.
- **awaiting the owner: 1.** #834 is `loop` with no `ready`.
- **content (not drained): 52**, of which 15 carry `ready`.
- **carried over, invisible to this predicate:** 13 open Issues still carry the `sprint-08` milestone.
  - The 12 snapshot items: their builds are merged, and they wait on the owner's verification or closing.
  - #712 (`content`).
- **proposals read** from `docs/retrospective/sprint-08/`: 8 findings across 4 files (`agents-lead`, `developer`,
  `product-lead`, `quality-assurance`).
- **sweep report read:** `docs/iteration-sweep/sprint-08.md`, judgement half (5 observations).
- **funnel candidates** open in `docs/funnel-review/`: 0.
  `grep -nE '^(Candidate rule|Evidence|Ruled):' docs/funnel-review/*.md` prints nothing (exit 1). `sprint-08.md`
  is `FUNNEL-REVIEW-RAN` and carries no candidate.

Closing-rite order this iteration, from this branch's history: sweep `1c493ec3` → funnel `c64db388` →
retrospective scope `cdcb9834` → retrospective files `def39303` → this planning. The owner received the
executive report as a Claude Artifact.

## The ranking as returned

`scrum-master` was dispatched once, on 2026-12-05. It was given the pool above, and its record is quoted
verbatim below. Its first process finding ("closing rites not shown") reflects only what it was shown; the rites
ran, as the commit list above records.

> ### Eligible pool, ranked
> 1. #831 `loop` `sp:?` — Record the social-post format code in the post registry — `loop` class by the ratified loop-before-product rule (#339); position within class is tiebreak only — no ratified rule orders within this class
> 2. #833 `loop` `sp:?` — Align the brief's private-layer rule with the no-shipped-copy-record ruling — `loop` class by the ratified loop-before-product rule (#339); position within class is tiebreak only — no ratified rule orders within this class
>
> ### Process findings (summarised)
> - An iteration with zero `product` items is a finding, not a status. With only #831 and #833, sprint-09 carries
>   hygiene only, unless the owner selects `content` or decides `ready` on more work.
> - #834 could join the loop block if the owner decides `ready`.
> - Neither eligible item carries `sp:N`, so the drain's preflight will refuse until both are estimated.
> - The one-repository scope disagrees with the brief's standing rule 15.
> - The 13 sprint-08 items are outstanding owner work. If any still carries `ready`, sprint-08 is still derived as
>   the active iteration.
>
> ### What I could not see
> No milestone description exists for sprint-09 yet. No ratified rule orders within a class, so the intra-class
> sequence above is a filing-order tiebreak, not a ranking.

## The composition as proposed — every item in the pool, in or out, with WHY

| # | item | in/out | the predicate or ratified rule that decided it |
|---|---|---|---|
| 1 | #831 Record the social-post format code in the post registry | in | eligible `(loop) AND ready`; loop before product (#339); tiebreak only — no ratified rule orders within this class |
| 2 | #833 Align the brief's private-layer rule with the no-shipped-copy-record ruling | in | eligible `(loop) AND ready`; loop before product (#339); tiebreak only — no ratified rule orders within this class |
| — | #834 Adopt mhw's delivery gates Action at @v11 | out | not `ready`; `ready` on `loop` is the owner's decision |
| — | 52 `content` Issues | out | `content` is selected one piece at a time, never drained |

**Retrospective findings: 8 candidates. By default, none becomes an Issue.**
- M1 (QA F2, developer F1): dispatch the gate only with checks complete at the head.
- M2 (agents-lead F1): refresh the branch before the lens; carry the lens forward over a moved base (an owner decision).
- M3 (QA F1): the route for held PRs, and the `AGENTS.md` boundary sentence.
- M4 (agents-lead F2): post each lens round before returning.
- M5 and M6 (developer F2, product-lead F1): every number, quantifier or owner attribution carries its proof.
- M7 (product-lead F2): sweep history, the voice ruler, and re-checking the prior mechanical finding.

Per the closing report, most of these change the method in tedeuxx/mhw, not this repository.

**Sweep judgement observations: 5.** By default, none becomes an Issue.

## The activation log

Activation 1, on 2026-12-05, was a single picker with three options (the owner overlay fixes three).

- **What was put:** "proposal = 2 loop items (#831, #833), 0 product; out: #834 (no ready), 52 content, and the 8 retrospective findings (none becomes an Issue by default)". It linked the closing report.
- **Options:** Confirm · Change · Stop.
- **The owner's answer:** «Confirmar».

There was no second activation. With the default confirmed:
- none of the 8 retrospective findings becomes an Issue;
- none of the 5 sweep observations becomes an Issue;
- funnel candidates: 0, so no `Ruled:` line is owed.

## The composition as confirmed

Milestone `sprint-09`, tedeuxx/tadeumendonca-io #7. It was created with
`python3 <method>/scripts/milestone-create.py "sprint-09" --repo tedeuxx/tadeumendonca-io --description-file <path>`,
and returned `"action": "created"`.

1. #831 Record the social-post format code in the post registry (`sp:5`)
2. #833 Align the brief's private-layer rule with the no-shipped-copy-record ruling (`sp:2`)

The order within the `loop` class is a filing-order tiebreak, not a ranking. Each item was admitted with
`gh issue edit <n> --milestone "sprint-09"`, and `gh issue view <n> --json milestone` reads `sprint-09` for both.
The worklog snapshot is `docs/planning/sprint-09.worklog.json`.

## Estimation pendency this leaves

None. Both items were estimated on 2026-12-05 in isolated dispatches, by the two `loop` estimators, and the median
was recorded on each Issue:

| Issue | agents-lead | quality-assurance | median |
|---|---|---|---|
| #831 | 5 | 5 | **sp:5** |
| #833 | 2 | 2 | **sp:2** |

Both estimators note that #833 depends on tedeuxx/mhw#575 being released first.

## What could not be assembled

- The pool is one query, `--limit 200`, run once.
- Items carried over on the open `sprint-08` milestone are not presented by this predicate.
- Issues with no routing label are not classed: `gh issue list ... --jq` with no `product`/`loop`/`content` label.
