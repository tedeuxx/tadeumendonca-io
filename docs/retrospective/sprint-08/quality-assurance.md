# sprint-08 — retrospective · quality-assurance

commit: cdcb983470b959ee8e567fa226b75c6bb1b7a4b5
fed-with: my own `gatekeeper-verdict` markers on the 38 PRs merged 2026-10-31T19:06:28Z..2026-12-05
in `tedeuxx/tadeumendonca-io` (#793 to #849, the rows of the round table), the round table in
`docs/retrospective/sprint-08/00-scope.md` section 4 (58 gate rounds, 36 lens rounds), the comments
on those PRs and on the Issues their verdicts referenced (#456, #662, #789, #815, #821), and one run of
`mhw check --project` against this worktree. I read no other persona's artifacts.

Instruments, so every number below can be re-run:

```
gh pr list --repo tedeuxx/tadeumendonca-io --state merged --search "merged:2026-10-31..2026-12-05" \
  --limit 200 --json number,comments \
  --jq '.[]|.number as $n|[.comments[]|select(.body|startswith("<!-- gatekeeper-verdict"))]
        |to_entries[]|"\($n)#\(.key+1) \(.value.createdAt[0:16]) \((.value.body|split("\n"))[1:3]|join(" "))"'
gh pr view <n> --repo tedeuxx/tadeumendonca-io --json comments,mergedAt
```

Baseline: 38 PRs, 58 verdicts. The **last** verdict on each PR is: 22 `APPROVE-AND-MERGE`,
1 `APPROVE-AND-MERGE-BOUNDARY` (#799, 2026-11-02, before that literal retired), 2
`APPROVE-EXECUTOR-BLOCKED` (#811, #814) and **13 `APPROVE-PENDING-HUMAN`**. 20 verdicts are rounds
beyond the first (58 − 38).

## Finding 1 — 13 of 38 merges happened after my last word was "do not merge", and the brief that caused 7 of them still fails the check

**What I saw.** On 13 PRs the last gate verdict is `APPROVE-PENDING-HUMAN`, and the PR merged with no
later verdict: #793, #798, #801, #802, #803, #804, #805, #809, #810, #829, #840, #843, #847. They split
into two groups.

| group | PRs | what my verdict held on |
|---|---|---|
| A: the brief, not the contract | #793, #801, #802, #804, #805, #809, #810 | `AGENTS.md`, *Merge classes*: the gate "escalates the **boundary class** to the owner", and "this file wins". Each verdict said none of the four holds applied. |
| B: a contract hold or the owner-evidence rule | #798, #803, #829, #840, #843, #847 | hold 3 (`iac/`) on #803 and #829; the owner-evidence rule on #798, #840, #843, #847. Each said: the owner comments, then I re-verdict at that head, cite the URL, and merge. |

For group B I read every comment between my last verdict and the merge, on the PR and on the
referenced Issue. On #798, #829, #840, #843 and #847 the only comment is my own `owner-check:` relay.
There is no owner authorization anywhere. The gaps are short: #843 merged 2 minutes after a round-2
verdict that explicitly **refused** a relayed authorization, #847 3 minutes after, #840 24 minutes,
#829 28 minutes. #829 is hold 3, the `iac/` hold, even though its change was comment-only and the plan said "No changes".
Every merge shows `mergedBy: tedeuxx`, which is also the account agents post through. So the record
cannot show who pressed the button, nor whether the owner decided.

Group A is the conflict the method's `merge-authority` contract was written to close. I followed the
brief over my own profile, and I said so in the verdict (#810, #811 round 1). The brief still carries
that wording at this commit (`AGENTS.md` lines 167–168), and the check refuses it:

```
mhw check --project=<this worktree>
PROJECT merge authority: FAIL no `<!-- merge-authority:begin -->` block
PROJECT merge authority: FAIL ... the gate escalates the boundary class: that is a fifth hold the method does not have
PROJECT merge authority: FAIL ... the brief claims it wins over the method
```

From #812 on I applied the contract and not the brief: #830 merged as boundary under the single
literal. So the drift lives in the file, and a fresh gate that reads the brief first can repeat it.

**What it costs.** For a third of this iteration's merges, nothing in the record says who decided. On
#843 and #829 the gate had refused, and the record shows a merge anyway. That is the omission the methodology
library's record *Verification and its artifacts* exists to close, back in a new form: the verdict was given, but the merge went around it. Group A also
cost the owner a manual merge on seven green, hold-free PRs that the gate should have merged.

**The change I propose.** Two parts. Neither one adds a gate.

1. **The brief.** Replace lines 167–168 and the "this file wins" sentence with the
   `<!-- merge-authority:begin -->` block (`contract`, `loop-model: trunk-single-env`, and the current
   boundary items as `boundary-trigger:` lines). Then `mhw check --project` passes. This is a change to
   how work is decided, so it is the owner's merge.
2. **The held route.** When a PR is held, the owner's go goes on the PR as his own comment, and the
   gate is re-dispatched once at that head to cite it and merge. This route worked when it was used:
   #812 (hold 3) and #828 (spend attestation) each carry an `authorization:` line and a gate merge. If
   the owner prefers to merge held PRs himself, say so in the brief. Then `APPROVE-PENDING-HUMAN`
   means "his merge" by design, and the record stops implying a re-verdict that never comes.

**The price of leaving it:** the gate's hold is advisory in practice. An `iac/` merge, the one class
a revert cannot undo, went through this iteration with no authorization on record.

## Finding 2 — 7 of 20 extra rounds re-read an unchanged head because I was dispatched before my preconditions existed

**What I saw.** Of the 20 rounds beyond the first, these 7 found no defect in the diff. Each was
followed by a clearance or a hold at the **same head**:

| PR | round | what was missing at dispatch | readable before dispatch with |
|---|---|---|---|
| #793 | 2 | CI not finished | `gh pr checks 793` |
| #802 | 2 | checks not complete | `gh pr checks 802` |
| #808 | 1 | `app` pipeline running; five checks `pending` | `gh pr checks 808` |
| #811 | 2 | `playwright` and `sonarqube-scan` pending | `gh pr checks 811` |
| #841 | 1 | `vitest`, `build-static` pending | `gh pr checks 841` |
| #807 | 1 | no `harness-lead-verdict` marker on a harness diff | the hold-2 selector plus the marker query |
| #830 | 1 | no `harness-lead-verdict` marker on a harness diff | the same |

The same-head follow-up arrived 2 to 10 minutes later in every case (section 4 gaps: #841 0.05 h,
#807 0.04 h, #830 0.03 h). So the precondition was about to be met. The orchestrator did not wait for
it. #809 is the same class without the second round: I posted with `playwright` pending, and the PR
merged without me. My sprint-07 section named this same precondition class, and it recurred through
the last day of this iteration (#841).

**What it costs.** Seven full gate dispatches that carried over a per-criterion table and re-read one
line. The token cost is not in my artifacts. The wait cost is small. The real cost is that each of
these rounds is counted against the two-round budget: on #793, #802 and #811 the precondition round is
what pushed the PR to round 3.

**The change I propose.** The orchestrator dispatches the gate only when (a) `gh pr checks <n>`, read
once for the full head SHA, shows every check complete, and (b) on a diff the hold-2 selector matches,
a lens marker names that head. If either fails, it waits once with the longest timeout (rule 6), then
dispatches. **Calibration:** this stops all 7 rows above and #809. It does not stop #794, #797, #813,
#828, #832 or #843, whose first rounds found real defects. That is correct.
**What it does not catch:** a check that goes red after dispatch. I would still find that, once.

**The price of leaving it:** about one wasted round in every five PRs at this iteration's rate, and a
round budget that fires on waiting rather than on work.

## What I would leave alone

- **The `owner-check:` line.** Every verdict from #798 on carries it on line 4. When its value is not
  `none`, it reached the referenced Issue: the relay comments on #456, #789 and #821 are the only
  traffic I found there.
- **The owner-evidence rule, as I applied it.** On #840, #843 and #847 it refused relayed
  authorizations and named the exact comment that would discharge the hold. Finding 1 is about what
  happened *after* that verdict, not about the rule.
- **Hold 3 by path, not by effect.** #829's change was comment-only and the plan was empty, and I
  still held it. The rule cost one comment. Judging by effect would let the class a revert cannot
  recover through on a reading.
- **A residual about myself.** On #811, round 3, I posted `APPROVE-EXECUTOR-BLOCKED` without
  attempting the merge, because the dispatch told me the merge would be refused. My brief requires one
  attempt per head before that literal. No record of the refusal exists, so that verdict rests on the
  dispatch's word.
