# sprint-10 — planning

commit: 46310cdd0b9bc422b5dbc4b4e0800ff635ed5998
assembled: 2026-12-21  ·  repositories: tedeuxx/tadeumendonca-io, tedeuxx/tadeumendonca-skills (loop-mode scrum in both; `grep -m1 '^loop-mode: ' docs/loop-mode.md` in each)

## The pool as assembled

Assembled with REST (GraphQL is unavailable in this environment): `gh api "repos/tedeuxx/<repo>/issues?state=open&per_page=100"`, pull requests filtered out.
tadeumendonca-skills: 0 open Issues. tadeumendonca-io: eligible (ready AND (product OR loop), not blocked): 7, of which 2 carried over in open milestones (#833 in sprint-09, #662 in sprint-08) · awaiting the owner (not ready): #865, #834, #445 · blocked: #858, #859 · content (not drained): ready items #712, #579, #578, #483, #379, #271, plus the rest of the content backlog.
Proposals: the backlog grooming of the same day (docs/backlog-grooming/2026-12-21.md, PR #863) is this planning's input; its owner ruling set priority 1 = workspace setup, priority 2 = product roadmap through stacked per-evolution PRDs.
Funnel candidates: none read — the project carries no content lane (`ls .mhw` → No such file or directory).

## The ranking as returned

product-lead, one isolated read-only dispatch (SELECTION-RECORD, no Selection block at planning):
1. #864 loop sp:3 — P1 position 1 (owner ruling 2026-12-21 and its recorded dependency order); it touches the brief gate every later slice must pass.
2. #855 loop sp:5 — P1 position 2; #852, #833 and all content work need its skills.
3. #833 loop sp:2 — P1 position 3, after #855; against #852: tiebreak only — no ratified rule orders within this class.
4. #852 loop sp:5 — P1 position 3, after #855; against #833: tiebreak only.
Left out: #861 (P2 roadmap input), #860 (owner ruling first), #662 (delivered; owner phone scan only), #858 and #859 (blocked, owner machine), #865 and #834 (not ready), content (never drained).
Process findings: sprint-08 and sprint-09 are open milestones still holding open items, so rule 1 would derive sprint-08 (through #662) as the active iteration; #833 is ready while its body carries a stale criterion ("after mhw#575") and the grooming's rewrite note; PR #856 conflicts with #833; the cloud environment's setup script does not run `mhw install --project`; `project-policy.json` (needed by #834) has no Issue; tadeumendonca-skills has no pool and no milestones after sprint-05, so sprint-10 exists in tadeumendonca-io only.
What could not be seen: no order of record existed for sprint-10; this planning produces it.

## The composition as proposed — every item in the pool, in or out, with WHY

| # | item | in/out | why |
|---|---|---|---|
| 864 | repoint brief, gate and range at v11.2+ names | in (1) | owner P1 ruling, dependency order |
| 855 | project content lane (mhw#577) | in (2) | owner P1 ruling, dependency order |
| 833 | brief private-layer rule | in (3) | owner P1 ruling, after #855; tiebreak only against #852 |
| 852 | product-lead market side in AGENTS.md | in (4) | owner P1 ruling, after #855; tiebreak only against #833 |
| 861 | ongoing-book editorial calibration | out | P2 roadmap input (owner ruling: roadmap through stacked PRDs) |
| 860 | where private work items live | out | owner ruling owed first |
| 662 | Stories card | out | delivered by PR #798; only the owner's phone scan remains |
| 858, 859 | private playbook items | out | blocked: owner-machine batch |
| 865, 834, 445 | baseline, delivery gates, /architecture gloss | out | not ready |

## The activation log

Activation 1 (2026-12-21): "sprint-10: 4 itens de setup, 15 sp (#864 → #855 → #833 → #852). 8 ficam fora. Limpa sprint-08/09 junto. Confirma?" Options: Confirmar / Mudar / Parar. Answer: "Confirmar".

## The composition as confirmed

1. #864 (sp:3)
2. #855 (sp:5)
3. #833 (sp:2)
4. #852 (sp:5)
Committed: 15 sp, all loop, all tadeumendonca-io. Development parallelises one issue per worktree; the review gate is serial; #833 and #852 share AGENTS.md's byte budget.
Hygiene confirmed with it: #833 moves from sprint-09; #662 and #712 leave sprint-08; sprint-08 and sprint-09 close.

## Worklog snapshot

Not written: the reader of `.worklog.json` left the CLI at mhw#594; the commitment above (4 Issues, 15 sp, estimates from isolated dispatches recorded on each Issue) is the record.

## Estimation pendency this leaves

None: every admitted item carries sp:N.

## What could not be assembled

The second rite input (retrospective findings) was not read as candidates: sprint-09's closing rites never ran, so there is no docs/retrospective/sprint-09/; the grooming record stands in for it. The Issue bodies of the four admitted items were not re-read by the ranking profile.
