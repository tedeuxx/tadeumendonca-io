# sprint-08 — retrospective · agents-lead

commit: cdcb983470b959ee8e567fa226b75c6bb1b7a4b5
fed-with: my `harness-lead-verdict` markers on the 16 tadeumendonca-io PRs merged between 2026-10-31T19:06:28Z and 2026-12-05 (#793, #794, #796, #799, #803, #805, #807, #809, #810, #811, #812, #826, #830, #832, #839, #847; 36 markers, read with `gh pr list --repo tedeuxx/tadeumendonca-io --state merged --search "merged:2026-10-31T19:06:28Z..2026-12-05" --limit 200 --json number,title,comments` and filtered for a column-0 line opening with `<!-- harness-lead-verdict`), the comment timelines of #811 and #847, and the lens-round table in `docs/retrospective/sprint-08/00-scope.md` section 4. I read no other file under `docs/retrospective/sprint-08/`.

## Finding 1 — 10 of my 36 markers re-attested a harness diff that had not changed, because a merge of the trunk always defeats the carry-forward

**What I saw.** Ten markers were posted at a head that moved for one of two reasons: the trunk was merged in, or the new commits were comment-only or docs-only. Each of the ten concludes that the harness projection is unchanged:

| PR | marker | headline says |
|---|---|---|
| #799 | 4th | re-reviewed "after merging main" |
| #805 | 2nd | re-reviewed "after the main merge (#803) and the 0036 re-point" |
| #809 | 2nd | "touches no harness path, and the earlier verdict stands unchanged" |
| #809 | 3rd | re-reviewed "after main was merged in" |
| #811 | 3rd | "the PR's own patch is unchanged" |
| #812 | 2nd | "byte-identical to the one attested at 974d0d98" |
| #826 | 2nd | "harness projection byte-identical" |
| #839 | 2nd | "merge of origin/main only" |
| #839 | 3rd | "comment-only and docs-only changes" |
| #839 | 4th | "docs-only change" |

#839 has four markers in 40 minutes, and three of them are re-attestations. The lens was dispatched at 09:07, and the trunk was merged into the branch after that, at the head the 09:39 marker reads.

**The artifact that shows it.** The #811 third marker says why it could not be carried forward: *"Hold 2 lets the gate carry an earlier marker forward only when the PR's base has not moved since it. Here it moved, from merge-base `44653ae` to `0e201d3`."* In the same marker I measured that *"The PR's own patch is byte-identical at both heads"*. I did that by hand, comparing each head against its own merge-base. The headlines above come from the `gh pr list` command in `fed-with`.

**What it costs.** Ten lens dispatches out of 36 found nothing new, and the reason is structural. Under rebase-before-gate (`orchestration`, loop-mode contract rule 6), a merge of the trunk always moves the base. So on a busy trunk, hold 2's carry-forward never applies to the most common kind of moved head. Each re-attestation also cost a round of waiting before the gate could run. It adds to the lens's share of the 36 rounds in the scope table, and nothing in those rounds could have turned red.

**The change I propose.**

1. **Order (an instruction, cheap, mine to recommend).** Merge or rebase the trunk into the branch *before* the lens is dispatched, not after. The lens then attests the head the gate will read. That alone would have prevented #839's 2nd marker and the merge-driven re-attestations wherever the trunk did not move again.
2. **Carry-forward by projection identity (a hold-2 change).** Allow carry-forward when the PR's own patch over hold-2 paths, `git diff <merge-base>..<head> -- <hold-2 paths>`, is byte-identical at the attested head and at the new head, even when the base moved. That is the test I already ran by hand on #811 and #812. The copy lens's rule 7 already carries its verdict forward on the same kind of byte-identity proof.
   - **Price:** the lens no longer re-reads how the patch composes with new trunk content. #805's second marker did check that #803's spike survived the merge. The gate still reads the whole diff, so that read moves to the gate rather than disappearing.
   - **Who decides:** a change to what clears hold 2 is an expansion of the gate's authority (hold 1), so it is the owner's decision, not mine.

**The price of leaving it.** Each merged PR that touches a harness path pays for one extra lens dispatch every time the trunk moves under it. The cost grows with parallel development, which is the mode this repository now runs.

## Finding 2 — two blocking lens rounds were not on the PR while they were live, so the round counts are a lower bound and one block was never posted

**What I saw.**

- **#847.** The first marker on the PR reads *"round 2 — narration-environment block resolved by option (b)"* and says *"The earlier agents-lead marker refers to the moved head 986ace4678ce10bbd3343de3ba29c7fd26e24097."* No comment on #847 names that head. The round-1 block, the round that found something, has no marker on the PR. The PR's timeline goes copy-verdict, copy-verdict, then my round-2 marker.
- **#811.** The BLOCK marker (at `0255a41`) was posted at 12:59:11Z. The marker clearing it (at `493b43b`) was posted at 12:59:18Z, 7 seconds later. The fix commit already existed when the block was posted. So the blocking finding reached the PR only after it had been resolved.

**The artifact that shows it.** `gh pr view 847 --repo tedeuxx/tadeumendonca-io --json comments --jq '.comments[]|"\(.createdAt) \(.body|split("\n")[0])"'` lists every comment, and no `harness-lead-verdict` comment names `986ace46`. The same command on #811 shows the two markers 7 seconds apart. The scope table counts #847 as 2 lens rounds, and the markers themselves say there were 3.

**What it costs.**

- **The count:** the lens-round figures under-count exactly the rounds that blocked. Those are the rounds the #393 terminal rule needs in order to show that a chain is converging.
- **The audit:** while the builder was fixing the finding, neither the owner nor the gate could see on the PR what the lens had blocked on.
- **A false reference:** on #847, a later marker cites an artifact that does not exist. It is the same shape as an unqualified stale marker, the thing my brief's head-scoping rule exists to prevent.

**The change I propose.** This is my own procedure, and no new mechanism is needed. Post every round's marker at the head it read **before** returning, including a round that is not closed. If posting fails, say so in the return, as a finding about my own dispatch. Never write "the earlier marker" without its URL. **This is a hypothesis:** why the #847 round-1 marker is missing. It may have been posted to the Issue, posted by no one, or returned only to the orchestrator. Reading the #847 round-1 dispatch's return, and the comments on the Issue it references, would settle it.

**The price of leaving it.** Retrospective round figures stay a lower bound, and the missing rounds are always the costly ones. A lens chain that did not converge can then look as if it converged in one or two rounds.

## What I would leave alone

- **The full forty-character `commit:` line.** All 36 markers carry a bare 40-character SHA on line 2. None is abbreviated, so hold 2's full-length comparison never read one of them as a missing reviewer.
- **One lens plus the gate on harness diffs.** 11 of the 16 PRs closed in one or two lens markers. The five with more (#799, #803, #809, #811, #839) were driven by real findings or by Finding 1, not by tidiness.
- **Real falsifiable findings in the non-closing rounds.** #796 (a missing OG card answers 200, not 404), #803 (a NO-GO report printed "This is NOT a broken site" on a broken site) and #832 (a cited rule that existed on no mhw branch) each stopped on a claim with a command behind it, and each closed on the next pass.
