# sprint-08 — retrospective · product-lead

commit: cdcb983470b959ee8e567fa226b75c6bb1b7a4b5
fed-with: `docs/iteration-sweep/sprint-08.md` (the sweep I drove, rerun after a FAILED first attempt) ·
`docs/funnel-review/sprint-08.md` and `docs/funnel-review/collected/sprint-08.tsv` (the funnel report I
wrote) · `docs/iteration-sweep/sprint-07.md` and `docs/retrospective/sprint-07/product-lead.md` (to check
what I said I would watch) · the `copy-verdict: product-lead` envelopes on the PRs merged in the window,
listed with
`gh pr list --repo tedeuxx/tadeumendonca-io --state merged --search "merged:2026-10-31..2026-12-05" --limit 200 --json number,comments`
and filtered for comments that begin with `<!-- copy-verdict: product-lead -->` · the history of the
sweep file, read with `git log --all --oneline -- docs/iteration-sweep/sprint-08.md`

## Finding 1 — Every BLOCKING copy finding this sprint was a sentence its author could have checked in the same repository, and two of them misstated the owner's own rulings

**What I saw.** 40 PRs merged in the window. 30 standalone copy envelopes sit on them; 7 of those are
`ADJUST`, across 6 PRs (#830, #839 twice, #840, #845, #847, #849), and every one of the 7 carries a
BLOCKING finding. None is `ESCALATE`. Each `ADJUST` was followed by an `APPROVE` at a new head within
2 to 9 minutes, so nothing was carried past merge. None of the 7 is about craft. Each is a sentence in
the diff that is false against something the author had open:

- a count against the list beside it: "four" builder's choices where the record marks five (#849);
  "the four static routes" where the route set has changed (#830);
- a file reference against the tree: a header comment naming a test file that does not exist (#840);
- measured figures against the runs they describe (#839, round 1, and a wording residue in round 2);
- **the owner's rulings.** #845 said the English flag was "a question the owner left unanswered";
  he ruled on it. #847 said an environment restriction and a required reviewer were in place and were
  his ruling; neither was in place, and the reviewer rule came from an intake proposal, not from his
  comment on the Issue.

**The artifact that shows it.** The `ADJUST` envelopes on those six PRs, each quoting the false
sentence and the source it fails against.

**What it costs.** Today, little in time: the rounds were minutes. The real cost is where the lens does
not run. The checks above are the only thing that read these sentences, and the lens does not run on a
`content` diff, on a `loop` diff, or on a diff nobody labels reader-facing (#841 changed article and
landing components and carried no envelope; it is a dependency upgrade and I do not claim it changed a
sentence). The two owner-ruling cases are the expensive class: a record that says he decided what he
did not decide, or denies what he did decide, is the exact defect the loop's evidence rule for owner
authorisations exists to stop, and here it reached two diffs before anyone checked.

**The change I propose.** The builder's own pre-handoff pass applies the rule the gate already applies
to owner-dependent criteria: **every sentence in the diff that attributes a ruling to the owner carries
the URL of his comment, and every count or file reference in changed prose is derived, not typed.**
The lens then checks that the URL is there and says what the sentence says, which is cheaper and more
reliable than finding the claim cold. Where it is written down (builder brief or the Definition of
Done) is `tech-lead`'s and the owner's call; I name the class. **The price of leaving it:** the copy lens
stays the only reader of these sentences, and on every lane it does not cover they ship.

## Finding 2 — The sweep file keeps only the run that worked, and the judgement half ran without its ruler for the second sprint running

**What I saw.** The sprint-08 sweep ran twice. The first attempt FAILED because the browser attach never
answered; the rerun visited 36 of 36 routes at both viewports and is clean. The file says the rerun
replaced "the earlier FAILED attempt" in one line, and that is all that remains: the FAILED report was
overwritten before it was committed, so its precondition, its counts and its time are in no artifact.
Separately, the judgement half again did not load `published-voice`, so every wording item is labelled
a preference. In sprint-07 I wrote that if sprint-08 repeated that, it would become a finding. It did.
The sweep also records no re-check of sprint-07's own mechanical finding, the doubled-locale link.

**The artifact that shows it.** `docs/iteration-sweep/sprint-08.md`, the *Swept on* line and the
*Judgement* paragraph that begins "No wording finding below can quote a `published-voice` clause";
`git log --all --oneline -- docs/iteration-sweep/sprint-08.md` returns one commit, the rerun.
`docs/retrospective/sprint-07/product-lead.md`, last bullet of *What I would leave alone*.

**What it costs.** My own procedure says a sweep's failure must be loud because it happens unwatched.
A failure that is reported once in chat and then overwritten is loud for one turn only. If attach hangs
become a pattern, nothing on disk can show it, and the next session starts from one clean report. The
missing ruler means two sprints of wording observations nobody can promote to a finding, which is most
of the reason I hold the judgement half at all. Not re-checking the prior sprint's mechanical finding
means the sweep cannot say whether its own last catch was fixed.

**The change I propose.** Three small edits to how I run the rite, none needing a tool: (1) a FAILED run
is committed as is, with its missing precondition, and the rerun is added as a second dated section in
the same file, so the file is append-only within an iteration; (2) the sweep loads `published-voice`
before the judgement half, or its report says in the first line that it did not; (3) the judgement half
opens by re-checking the previous sweep's mechanical findings. **The price of leaving it:** the sweep
report says less than happened, and its wording half stays permanently advisory by omission, not by design.

## What I would leave alone

- **The pre-gate envelope.** Before 2026-11-08 my verdicts reached the PR only inside the gate's own
  comment, and on #802 the gate's round 1 found that no copy lens had run on a reader-facing diff. Since
  then every envelope is a standalone comment with a `head:` line, `BLOCKING` and `ADVISORY` both stated,
  and the gate reads it rather than relaying it. It worked for 30 envelopes. Keep it.
- **The lens closing.** Re-verdicts typed `The lens is CLOSED` and stopped; no PR went past two copy
  rounds except #839, whose second round was a real residue. No `ESCALATE` was raised and none was owed.
- **The sweep's mechanical half and derived coverage.** 36 emitted, 36 visited; the route count moved
  from 26 to 36 with no edit to the procedure, and the live sitemap agrees.
- **The funnel's refusals.** Not reading 18 to 14 sessions across a 14-day and a 35-day window, and not
  choosing a channel at n=14, were right. Its Finding 2 (the internal-traffic check from sprint-07 was
  not re-run) stands on its own and needs no repetition here.
- **Not counted as a finding, but owed:** 23 of my advisories this sprint carry the horizon "next time
  this file is open" (some repeated across a PR's re-verdicts). That horizon lives on a merged PR's
  comment, which the next person to open the file will not read. If sprint-09 shows none of them
  acted on, the horizon itself is the finding: it should be "now" or dropped.
