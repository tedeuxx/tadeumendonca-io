# The loop mode of record

**This file is the RECORD of which named agile method this loop is currently running.** It declares; it
decides nothing. **The CONTRACT — what a mode may vary and what it may never touch — is ~~the
`<!-- loop-mode-contract -->` block in~~ ~~`CLAUDE.md`~~ ~~`AGENTS.md` at the root of this repository~~
*The loop-mode contract* in the workstation method's ~~`orchestration`~~ `workflow` skill**, and where this file and
that contract disagree, the contract wins and the disagreement is a finding. *Amended 2026-12-21
(#864): mhw merged the `orchestration` skill into `workflow`, first released in 11.2.0 (tedeuxx/mhw#698).*
*Amended 2026-10-17
(#715, owner ruling 2026-10-13, "Mover pro mhw"): the contract moved into the method (mhw#176, first
released in 5.8.0) and the root brief's block was removed; the brief keeps a one-line pointer. Amended
2026-10-11 (#721): `CLAUDE.md` was deleted and `AGENTS.md` became the single root brief. Its contract is
the rules between the same `loop-mode-contract` markers there, stated as obligations (cited by marker,
never by rule number, so a renumbering cannot break this pointer); it no longer carries the
byte-shared block or its plugin-tree commands, so the sections below that measure "that shared block" in
this repository are dated history.*

**Read this before any pool query. Never infer the mode from what a pool query returns.** That is the
one place in this design where a wrong guess is silent, and the reason is measured below.

**This is the `tedeuxx/tadeumendonca-io` half of `tedeuxx/tadeumendonca-skills#406`.** The sibling record
lives at `docs/loop-mode.md` in that repository. **The two are NOT byte-identical and must not be made
so** — each carries its own repository's measurements, and the figures below were re-derived here rather
than copied. The one thing that must agree between them is the **value**, and that agreement is checked
by nothing but the drain (see *The two repositories* below).

---

## The declaration

~~Four lines~~ **FIVE lines since 2026-09-11 (#385)**, the fifth retired in place since 2026-10-19 (#771), each at column 0, each a parsing contract read
literally — the same positional shape
`invocable:` already uses across this loop's Issues, chosen for the same reason: a declaration a reader
can find with an anchored `grep` rather than by reading prose around it.

loop-mode: scrum
loop-mode-since: 2026-09-11
loop-mode-enum: scrum kanban
loop-mode-repos: tedeuxx/tadeumendonca-skills tedeuxx/tadeumendonca-io
wip: unbounded

**`wip:` is RETIRED IN PLACE, not deleted (#771, owner ruling 2026-10-19).** In his words: *«a regra
enforçada é paralelismo por issues baseado em git worktrees»*. Development runs one issue per
`git worktree` with **no numeric ceiling**; the review gate stays serial. ~~`wip: 2`~~ is struck to
`unbounded` rather than removed because the installed workstation method (8.0.0) still tells a session
to read this line: `scrum-master` reads it as the ceiling on how many selections it emits, and
`/autonomy` as the development bound. **Nothing parses it**: no script in that release reads `wip:`,
only those prose instructions, and none of them defines what a missing line means. So an explicit
`unbounded` is the one value that cannot be read back as a count, where an absent line could be read
as the struck WIP=1. **The line goes once tedeuxx/mhw#216 ships a method that no longer reads it**,
which is its own slice.

**`loop-mode-enum` is closed at two, and an unrecognised value is refused BY NAME rather than defaulted.**
A mode selects a pool predicate and a ceremony set; a session that cannot resolve the value has no
predicate, and guessing one is strictly worse than stopping — it drains a queue nobody scoped.

---

## Why the date is what it is — and an ACT dates differently from an OMISSION

**Read this before the strike below it.** `loop-mode-since` has carried two values for two different
reasons, and the rule that produced the first **does not apply** to the second. The strike is not the
back-dating rule being waived; it is the rule meeting a case it was never about.

| the switch | how it is dated | why |
|---|---|---|
| `scrum` → `kanban` | **back-dated**, per repository — `2026-08-29` here, `2026-08-30` in the sibling | an **OMISSION**. Nobody decided it; the container stopped carrying anything, and an omission has no timestamp, so the only honest date is derived from an artifact as a lower bound — which is why the two trees derived two different days |
| `kanban` → `scrum` (2026-09-11) | **dated to the day it lands**, `2026-09-11`, **identically in both trees** | an **ACT**. The owner ruled it and a composition landed with it (`sprint-02`). An act has a timestamp, so deriving one would invent a lower bound for a moment already known |

**The one sentence to carry: back-dating exists because an omission cannot be dated, not because records
prefer older dates.** Applying it to an act would publish a mode as having started before the decision
that started it — the same class of false claim the rule was written to prevent, pointing the other way.

**And it dissolves the per-repository divergence rather than papering over it.** The two dates below
differed **because each was derived**, and a derivation is per-tree. A ruled switch is not derived, so
there is one date and both copies carry it. **The divergence was a property of back-dating, not a
standing feature of this record.**

~~## Why the date is `2026-08-29`, and why it is NOT the sibling's `2026-08-30`~~ — **struck 2026-09-11
with the switch to `scrum`.** Struck rather than deleted: the derivation below is a real measurement of
the period it measured, and a reader meeting `loop-mode-since: 2026-09-11` under a heading naming
`2026-08-29` would conclude the file was merely stale. **What follows is the `kanban` period's
derivation, kept as history and no longer describing the value above.**

**It is DERIVED from this repository's own artifact, and it is a lower bound on the switch rather than
the switch itself.** Nothing recorded a mode change, because until this file there was nothing in this
repository to record one in. What is measurable is when this repository's container last carried
anything:

```
gh issue list --repo tedeuxx/tadeumendonca-io --state all --limit 300 \
  --json number,closedAt,milestone \
  --jq '[.[]|select(.milestone!=null)|{n:.number,m:.milestone.title,c:.closedAt}]|sort_by(.c)|last'
# -> {"c":"2026-08-29T21:06:33Z","m":"sprint-01","n":516}
```

**Five issues here have ever carried a milestone, all of them `sprint-01`, all of them closed** — the
same query without `|sort_by(.c)|last` returns a five-element array whose `.m` values are `sprint-01`
five times. So the last item of the last iteration closed on **2026-08-29**, and every item since was
worked with no container, no ranking and no rite.

~~**The record is back-dated to that day rather than to the day this file lands**~~ — **true of the
`kanban` value and NOT of the current one; see the table above** — because a record written as though
today were the first day of the mode it names is a false claim on a surface whose whole thesis is rigor.
**What it cannot say is the hour or the intent** — that switch was an omission, not an act, and an
omission has no timestamp. **The 2026-09-11 switch back to `scrum` is the opposite case in both halves:
it has an hour and it has an intent.**

### The sibling says `2026-08-30`, and that is not a drift to repair — **SPENT 2026-09-11, see the table above**

**This whole subsection is about the `kanban` value and no longer describes the record.** Both copies now
read `2026-09-11`, because a ruled switch is dated rather than derived, so the two-dates question it
settles has no live instance. **Kept rather than deleted for one reason: it is the argument that a
per-repository derivation SHOULD produce different days, and the next omission-shaped lapse will need it
again.** Read it as the standing rule for a derived date, not as a description of the line above.

`tedeuxx/tadeumendonca-skills` derives its own `loop-mode-since` from its own last milestoned close
(`#355`, 2026-08-30). **Both numbers are correct and they are answers to a per-REPOSITORY question**:
*when did this tree's container last carry anything*. A mode, however, is a **workspace** property, so
the honest workspace-level lower bound is the **later** of the two — **2026-08-30** — because the
workspace was still running a container on the day this repository had already stopped.

**Stated rather than harmonised, and the choice is deliberate.** Writing `2026-08-30` here would publish
a figure this repository's artifact does not support, which is the copied-measurement defect this whole
slice exists to avoid. Writing `2026-08-29` and saying nothing would leave two dates in two files with no
explanation. **So: this file's date is this repository's derivation; the workspace's is the later of the
two; and anyone computing *how long have we been in `kanban`* at workspace grain takes the maximum.**

**Nothing checks this, and the drain does not trip on it.** `/autonomy on` compares the two records with
`grep -m1 '^loop-mode: '` — **the value line only** — so a `loop-mode-since` disagreement is invisible to
the one reader that exists. That is a residual, not a mitigation.

**The proportion is available from version history over one path, with no ceremony in the chain** —
which is the whole reason the record is a tracked file rather than a field on the container the lighter
mode demotes:

```
git log --follow --format='%ad %h %s' --date=short -- docs/loop-mode.md
```

**The denominator is TIME, never periods.** A period is an iteration, and `kanban` has none; a
proportion denominated in periods inherits exactly the container that is being demoted. Weeks work, and
they are already the denominator the points-per-week rate chose for the same reason.

---

## What each value selects — and the POOL PREDICATE is the operative difference

**Published in full, per mode, rather than as one predicate plus a description of how to edit it.** A
described mutation of a published command is not a published command; that defect cost three corrections
in slice A of `-skills#406`, and two of the three "right" numbers came from different readings of one
sentence. **Each command below is complete and runnable as written, with the output it returned in THIS
repository beside it.**

### `scrum` — the container is a COMMITMENT and is a limb of the predicate

```
gh issue list --repo tedeuxx/tadeumendonca-io --state open --limit 200 --json number,labels,milestone \
  --jq '[.[]|select(.milestone!=null)
          |select((.labels|map(.name)|index("ready"))
                  and ((.labels|map(.name)|index("product")) or (.labels|map(.name)|index("loop"))))
          |.milestone.number]|min'
# -> one EMPTY LINE, EXIT=0        (measured 2026-09-09; `od -c` on the output is `\n` and nothing else)
```

That is the **active-iteration derivation**, unchanged, and the pool is the eligible items carrying the
milestone it returns. Ordering is the ordered body composed at planning; exhausting the drain's entry
snapshot is the terminal condition and hands off to the closing rites.

**The output is an empty line, not an empty stream, and the distinction is worth one sentence** because
the whole hazard here is a silent result: `jq`'s `min` over `[]` returns `null`, and `--jq` with `-r`
renders `null` as a bare newline. **A reader who takes it for "no output" is reading it correctly for the
purpose that matters — nothing usable came back — and would be wrong about the bytes.** The sibling
record states this case as *"(no output)"*; that is a colloquial reading of the same measurement, not a
different one.

### `kanban` — the container is a LABEL and is NOT a limb of the predicate

```
gh issue list --repo tedeuxx/tadeumendonca-io --state open --limit 300 --json number,labels \
  --jq '[.[]|{n:.number,l:[.labels[].name]}
          |select(.l|index("ready"))
          |select((.l|index("loop")) or (.l|index("product")))
          |{n,t:(if (.l|index("loop")) then "loop" else "product" end)}]
        |sort_by(.t=="product",.n)|map("\(.t) #\(.n)")|join(" | ")'
# -> product #580 | product #597 | product #611          (measured 2026-09-09, EXIT=0)
```

Ordering is **FIFO within the `loop`/`product` partition** — `loop` in arrival order, then `product` in
arrival order — which is the owner's ruling that loop-first survives in both modes, plus the
filing-order tiebreak `commands/sprint-planning.md` already defines and labels as arrival order rather
than a ranking. **Nothing ranks and nothing estimates the order.** Exhausting the snapshot ends the
drain and **fires no rite**: in `kanban` an empty container means nothing at all, and a ceremony fired on
it would be firing on noise.

**No OPEN item here carries `loop` today, so the partition's first half is empty in that output and all
three results are `product`.** That is a fact about contents on a date and not a property of the rule:

```
gh issue list --repo tedeuxx/tadeumendonca-io --state all --label loop --limit 200 \
  --json number,state --jq '{ever:length, open:[.[]|select(.state=="OPEN")]|length}'
# -> {"ever":3,"open":0}      (#614, #615, #618 — all filed and closed 2026-09-07)
```

**And it corrects a claim that is live in the universal preload.** `/agents-configuration`, under *More
than one batch per iteration is NORMAL*, publishes that same command and states *"the product repo has
**never** carried a `loop` item — … → **0**"*. **It returns 3 at head.** The conclusion that paragraph
draws is unaffected — it was arguing that a `loop`-typed change to this repository belongs here, and
three of them now have — but the number beside it is false and the correction is owed in that file, not
in this one.

### The mode becoming operative, in one tracker state

**One tracker state, read under two modes, gives an empty pool and a three-item pool.** The `scrum`
derivation returns nothing usable — indistinguishable from a drained iteration, which is
`/agents-configuration` rule 1's own named failure arriving by default rather than by a typo. **A session
that inferred its mode from that result would report a healthy queue over a dark one, with every check
green.**

**And the `ready` limb does not vary.** Owner ruling 2026-09-09: *«Mantém o `sp:N` nos dois modos»* — the
readiness bar is identical in both modes, so `ready` asserts the same thing on both sides of this
section and `/definition-of-ready` needs no per-mode branch.

**Two facts about that measurement, both of which are about the QUEUE rather than about this file, and
neither repaired here.** Zero open items carry a milestone, which is why the `scrum` pool is empty. And
this repository carries **16** `ready` items of which only **3** carry a routing type label, so thirteen
`ready` items are outside both predicates:

```
gh issue list --repo tedeuxx/tadeumendonca-io --state open --limit 300 --json number,labels,milestone \
  --jq '{open:length, ready:[.[]|select(.labels|map(.name)|index("ready"))]|length,
         ready_typed:[.[]|select((.labels|map(.name)|index("ready"))
             and ((.labels|map(.name)|index("product")) or (.labels|map(.name)|index("loop"))))]|length,
         milestoned:[.[]|select(.milestone!=null)]|length,
         sp:[.[]|select(.labels|map(.name)|map(startswith("sp:"))|any)]|length}'
# -> {"milestoned":0,"open":45,"ready":16,"ready_typed":3,"sp":0}
```

**Both zero columns are calibrated rather than trusted** — a selector that cannot go non-zero is not a
check. The same two selectors over `--state all`, published whole rather than as an edit to the command
above:

```
gh issue list --repo tedeuxx/tadeumendonca-io --state all --limit 500 --json number,labels,milestone \
  --jq '{all:length, milestoned:[.[]|select(.milestone!=null)]|length,
         sp:[.[]|select(.labels|map(.name)|map(startswith("sp:"))|any)]|length}'
# -> {"all":240,"milestoned":5,"sp":6}
```

So neither zero is a dead pattern: both selectors return non-zero on this repository's closed history.

---

## What READS this file — one thing, and it is not a mechanism

**The plugin's `/autonomy` command reads it at entry, before the pool query, and selects the predicate
and the terminal behaviour from it** (`commands/autonomy.md` in `tedeuxx/tadeumendonca-skills`, *FIRST:
read the LOOP MODE from its record*). That is a rule the session executes, in the file the loop executes.
It is a real reader and it is not a mechanism, and both halves of that sentence matter.

**That command reads this file by a repo-relative path and instructs the drain to run its read in BOTH
repositories** — which is why this file existing here is not decoration: until it landed, a drain obeying
that instruction found no value in this tree and was instructed to refuse by name.

**Nothing mechanical reads it, and this is the `tedeuxx/tadeumendonca-io`-TRUE command that says so.**
The contract block above publishes two commands over `hooks/hooks.json`; **that file does not exist in
this repository**, so those commands measure nothing here — see *The contract's untouchable list is a
measurement about the PLUGIN* below. The form that has a subject in this tree:

```
ls -d hooks
# -> ls: hooks: No such file or directory

git grep -lE 'loop-mode' -- .github scripts apps/fed/scripts .claude
# -> no output, EXIT=1
```

**Calibrated, because a selector that cannot go non-zero is not a check** — the same selector over the
same paths, against a generated artifact those paths genuinely do resolve:

```
git grep -lE 'harness\.json|check-harness-drift' -- .github scripts apps/fed/scripts .claude
# -> 9 files, EXIT=0   (.github/workflows/{README.md,app.yml,deploy.yml} and six apps/fed/scripts/*.mjs)
```

**That absence is DELIBERATE and is a property to preserve rather than a gap to close.** The contract's
untouchable list is backed by a measurement that no registered hook reads any object a mode varies; the
moment a hook — or a workflow, or a `.mjs` gate in this repository — is taught to read this file, that
measurement needs re-scoping and the enforcement layer stops being mode-blind by construction. **If a
later slice needs a mechanism to know the mode, that review happens before it is written, not after.**

**No gate asserts this file exists, parses, or agrees with the contract**, in either repository. A drift
arm would be cheap and is deliberately not added here: this slice is the `-io` sibling of an enum and its
carrier, and a check is its own decision with its own calibration.

---

## The contract's untouchable list is a measurement about the PLUGIN, not about this repository

**The `<!-- loop-mode-contract -->` block in `CLAUDE.md` is shared byte-for-byte with the sibling
repository, and it publishes three commands that read `hooks/hooks.json`. There is no `hooks/` directory
in this repository at all.** Measured here, 2026-09-09:

```
jq -r '.hooks|to_entries[]|.value[]|.hooks[]|.command' hooks/hooks.json \
  | sed 's|.*/hooks/scripts/|hooks/scripts/|; s|"$||' | sort -u \
  | xargs grep -nE -- '--milestone|--label|--json [^|"]*(milestone|labels)' \
  | grep -vE ':[0-9]+:[[:space:]]*#'
# stdout: nothing.  stderr: jq: error: Could not open file hooks/hooks.json.  EXIT=1
```

**Run in `tedeuxx/tadeumendonca-skills` the same command also produces no stdout and exits 1 — and there
it means the opposite.** There it means *the registrations were scanned and none of them selects a
milestone or a label*; here it means *nothing was scanned*. **The two cases are identical on
stdout and identical on exit code**, which is this repository's own named worst failure shape: a
falsifier that fails open reads to whoever runs it as *nothing to worry about*.

**The claim the block makes is nonetheless TRUE in this repository, and the reason is that its subject is
the plugin rather than the containing repo.** The enforcement layer governing a session rooted here is
`tedeuxx/tadeumendonca-skills`'s `hooks/`, installed through `.claude/settings.json` and running against
this tree — the same **15 registrations**, resolving to **14 distinct scripts**, and the same **28**
vocabulary matches, all of them comments or deny strings. **Re-derived 2026-09-14 (#463), and the
figures moved while the property did not:**

```
# run with the -skills checkout as cwd:
jq -r '.hooks|to_entries[]|.value[]|.hooks[]|.command' hooks/hooks.json | wc -l          # -> 15
jq -r '.hooks|to_entries[]|.value[]|.hooks[]|.command' hooks/hooks.json \
  | sed 's|.*/hooks/scripts/|hooks/scripts/|; s|"$||' | sort -u | wc -l                  # -> 14
jq -r '.hooks|to_entries[]|.value[]|.hooks[]|.command' hooks/hooks.json \
  | sed 's|.*/hooks/scripts/|hooks/scripts/|; s|"$||' | sort -u \
  | xargs grep -hcE 'milestone|iteration|sprint' | paste -sd+ - | bc                     # -> 28
```

~~the same fourteen registrations, the same twenty-five vocabulary matches~~ — **struck 2026-09-14
(#463).** `worktree-notice.sh` was registered on 2026-09-11 (14 → 15 registrations, 13 → 14 scripts)
and the vocabulary total moved 25 → 28, two of those from that same new script and one from a comment
line added to `permission-guard.sh`. **The SECOND command is new rather than re-derived**, and it is
the half this passage was missing: the first ends in `wc -l` over every registration while the
selector beneath it ends in `sort -u`, so the two operate on different objects and the passage stated
only one of them. That is the same conflation `#463` repaired in the shared block itself, present here
in the artifact that quotes it.

**And the three commands are the sharp case of a wider one: EVERY repo-relative path in that shared block
names the PLUGIN's tree, not this one.** Checked one by one, 2026-09-09: `hooks/scripts/permission-guard.sh`,
`agents/quality-assurance.md`, `commands/autonomy.md` and `docs/prompts/loop-mode-contract.md` all resolve
in `tedeuxx/tadeumendonca-skills` and **none of the four resolves here**; the single exception is
`docs/loop-mode.md`, which is this file and resolves in both. **Nothing in this repository
asserts that a path named in `CLAUDE.md` resolves** — the only reader of this file is
`check-harness-drift.mjs`, and it reads strictly between the `<!-- roster:dispatch -->` markers
(`rosterDispatchNames`) — so the mismatch is silent here and would be silent anywhere.

**So the block is not corrected here, and the reason is a rule rather than deference.** The block is one
artifact shared by two repositories; editing one copy to make its falsifier resolve locally would break
the byte-identity that is the only instrument either copy has. **The fix is a two-repository edit —
qualify the plugin-relative paths and re-scope the three commands to name the plugin tree explicitly
rather than resolving them against whatever `cwd` happens to be — and it is its own slice, in both
repositories, not a unilateral edit here.** Recorded rather than absorbed.


---

## ~~`wip: 2` — the value, and why this copy carries a basis measured in the SIBLING (#385)~~ — RETIRED 2026-10-19 (#771)

**Struck with the value it argued for.** The owner removed the numeric ceiling on 2026-10-19 (see
*The declaration* above): one issue, one `git worktree`, no count, the review gate still serial. Struck
rather than deleted because `2` governed this repository for five weeks and the measurement below is
real for the corpus it measured. **Nothing in this section and its *What does NOT bound* subsection
describes the value in force.** Two of its claims outlive the count, and they are restated here so
nobody has to read struck text to find them: **review stays serial**, and **nothing enforces how much
development runs in parallel**. Opening a merge request is allowlisted and no registered hook reads this
file, so the rule is an instruction.

**`#406` declared the SLOT and deliberately decided no value. `#385` decides the value, and it is `2`.**

**This file's own rule is that the two records are not byte-identical and that each carries its own
repository's measurements — with the `wip` VALUE as the one thing that must agree.** That rule is
honoured here rather than worked around, and the honest consequence is stated instead of hidden: **the
basis for `2` was measured entirely in `tedeuxx/tadeumendonca-skills`, because the instrument that
produces it has never written a record in this repository.**

~~```
# Re-derived 2026-09-11 over fourteen recent -skills Issues:
#   #406 -> 33 records      #437 -> 3 records      the other twelve -> 0
# aggregated over #406's 33: developer 1.72 h = 11.1%
```~~

**STRUCK 2026-09-11 — FALSE, and the defect was the CORPUS, not the selector.** The window above was
**hand-typed**, and what I typed was dominated by Issues too recent to have been worked — so the
selector was right and it was pointed at the wrong fourteen. The gate falsified it: over the fourteen
most recent **closed** Issues, **nine** carry dispatch records, not two. That reproduces exactly here
(`#438` 8 · `#437` 3 · `#434` 3 · `#426` 1 · `#423` 1 · `#421` 5 · `#419` 3 · `#416` 6 · `#413` 12 =
**42 records**).

**The transferable half: a corpus you typed is a claim you did not measure.** Deriving the window with
the same command that reads it is what closes this class, which is why the replacement below enumerates
rather than lists.

**The corrected basis, with the command that produced it:**

```
python3 -c '
import subprocess, json, re, collections
R = "tedeuxx/tadeumendonca-skills"
g = lambda *a: subprocess.check_output(["gh"] + list(a), text=True)
nums = json.loads(g("issue","list","--repo",R,"--state","all","--limit","40",
                    "--json","number","--jq","[.[].number]"))
agg, cnt, carry = collections.Counter(), collections.Counter(), 0
for n in nums:
    bodies = json.loads(g("issue","view",str(n),"--repo",R,"--json","comments","--jq",
        "[.comments[]|select(.body|contains(\"dispatch-metrics:\"))|.body]"))
    if bodies: carry += 1
    for b in bodies:
        for a, d in zip(re.findall(r"agent_type:\s*([^\n]+)", b),
                        re.findall(r"duration_seconds:\s*([0-9.]+)", b)):
            k = a.strip().strip("`"); agg[k] += float(d); cnt[k] += 1
t = sum(agg.values())
print("issues=%d carrying=%d records=%d total=%.2fh" % (len(nums), carry, sum(cnt.values()), t/3600))
for k in sorted(agg, key=lambda x: -agg[x]):
    print("  %-40s n=%-4d %7.2fh %5.1f%%" % (k, cnt[k], agg[k]/3600, 100*agg[k]/t))
'
# issues=40 carrying=23 records=286 total=198.16h
#   agents-lead        n=154  129.78h  65.5%
#   quality-assurance  n=84    59.67h  30.1%
#   developer          n=18     4.88h   2.5%   <- the only share parallel DEVELOPMENT touches
#   product-lead       n=20     2.95h   1.5%
#   tech-lead          n=6      0.82h   0.4%
```

**The builder is 2.5% over that corpus — LOWER than the 11.07% first published, so the conclusion
survives its own correction: parallelising the builder pays less, and `wip: 2` is conservative.**

**The conclusion does not depend on the window, which is worth more than any one figure.** Every corpus
constructible here puts the builder at or below 11.07%:

| corpus | issues carrying records | records | builder share |
|---|---|---|---|
| `#406` alone | 1 | 33 | **11.07%** |
| 14 most recent **all-state** | 7 | 24 | **0.0%** |
| 14 most recent **closed** | 9 | 42 | **4.4%** |
| 40 most recent **all-state** | 23 | 286 | **2.5%** |

**One disagreement recorded rather than absorbed.** The gate is right on the half that blocks — *nine of
fourteen, not two* — and I reproduce that exactly. Its **replacement aggregate does not reproduce**: it
published *"across all nine … 89 records, 30.48 h … 9.6%"*, while the nine Issues it lists sum to **42**
records and **12.61 h** → **4.4%**. No window I could construct returns 89. **The direction is identical
and every window agrees**, so nothing downstream moves; the figures here are mine, with the command.

**`#406`'s own 11.07% is sound and is kept scoped to the one Issue where it was measured.**

**The review gate is serial by owner ruling 1 and the lens is serial too, so `wip` parallelises that
2.5% while the rest stays serial — Amdahl's law with a measured fraction, and `2` is where it stops
paying.**

**Why a `-skills` measurement governs here anyway, stated rather than assumed:** there is one
development effort and two places where files live — the owner, 2026-08-29: *«nao existe separacao no
desenvolvimento do skills e do io»* — and `wip` is a property of that one effort. **A per-repository
`wip` was rejected in `#385` as premature**: it adds an axis to the mode contract, and `#406`'s own
rulings 2 and 3 each *removed* an axis on the argument that a mode config gets better by shrinking.

**What that costs, and it is a real bound on the number rather than a caveat:** the corpus is
`-skills`-only and skews `loop`-typed, while this repository's work is overwhelmingly `product` and
`content`, where the builder's share is **larger** — a `product` Issue runs one lens pass and a
`content` Issue runs no `agents-lead` at all. **So `2` is conservative for this repository's lanes
rather than tuned to them**, and the number cannot be improved until the instrument writes records
here. Fixing that is not `#385`.

### ~~What `wip: 2` does NOT bound~~ — history, retired with the value (#771)

- **It does not bound merge requests.** Nothing enforces it — `gh pr create` is allowlisted in both
  settings layers and no registered hook reads this file, so an (N+1)th concurrent PR executes with no
  prompt, no denial and no record.
- **It does not relax the GATE.** Review stays serial at any value of `wip` (owner ruling 1, in the
  `workflow` skill's loop-mode contract since tedeuxx/mhw#698, the `orchestration` skill's from #715; `AGENTS.md` between its `loop-mode-contract`
  markers until then, and `CLAUDE.md`'s block of that name until #721). `wip` is a ceiling on **development**, never on review.
- **It is not a target.** A composed set smaller than `wip` is a correct answer, and on items that
  converge on the same files it is the right one.
- **`absent` was not the safe default it looks like.** A missing `wip` meant **unbounded**, not one —
  methodology ADR-0004's *"absent is not a state"*, on the field where the absent reading was the most permissive
  available.
---

## The two repositories, and the residual this inherits

**A mode is a WORKSPACE property and this file is a REPOSITORY object.** `loop-mode-repos` above names
both trees because the mode is one fact about one development effort — the owner, 2026-08-29: *«nao
existe separacao no desenvolvimento do skills e do io»* — and there is no object in either tracker or
either tree that spans them.

**So this is the second hand-maintained two-repository artifact `-skills#406` produces**, after the
contract block itself, and it carries the same residual in a sharper form: set one repository's value to
`scrum` and the other's to `kanban` and **each repository's session reports a coherent, healthy mode**.
The failure presents as everything being fine. Same class as the `sprint-01`/`sprint-1` pairing residual,
one layer up.

**No cheap mitigation from a hook**, and the reason is structural rather than budgetary: a hook receives
one `cwd`, so it would have to discover the sibling tree first — the plugin's own controls record calls
sibling-tree discovery *"a heuristic and the weakest part"* — in order to compare a string. **A detector
that must guess where the other copy is in order to check the other copy is assuming what it checks.**

**The number is deliberately not written.** The sibling record cites it as `ADR-0004` because its library
is the METHODOLOGY one; **this repository's `docs/adr/` is the PRODUCT library, where `0004` is a
different record entirely** (`0004-build-time-render-not-ssr-or-edge.md`). A bare `ADR-0004` here would
pass this repository's dangling-citation gate — the number resolves — while pointing at the wrong
document, which is worse than a citation that fails. **Quote the clause, name the library, skip the
number** is the general form. *(Since 2026-11-01 the product library has no `0004`: #456 absorbed
it into ADR-0002. A bare citation of that number here now fails the gate instead of resolving to the wrong record;
the general form stands.)*

**The affordable form, and it is the drain's rather than a hook's:** `/autonomy on` already reads both
trees, so it compares the two records at entry and stops on a disagreement. **Price of what remains:**
every context that is *not* the drain — a rite, an ad-hoc session, a dispatched persona — sees one
repository's record and has no way to know the other disagrees. **And the comparison is on the value line
only**, so `loop-mode-since`, `loop-mode-enum` and `loop-mode-repos` can each disagree between the two
copies with nothing observing it.

---

## A naming collision, stated because it is the first thing a reader trips on

**`/autonomy` has `on` and `off`, and calls them MODES. Those are not loop modes and the two enums must
not be conflated.** `on|off` is *who holds the wheel for this session*; `scrum|kanban` is *how work
flows*, and it persists across sessions in this tracked file. A session can be `off` in either loop mode
and `on` in either. **Nothing anywhere records whether autonomy is on** — that command says so in its own
words — while the loop mode is recorded here, which is the whole difference between the two.

---

## What changing the value actually changes today — the honest answer

**The pool predicate, and effectively nothing else.** The three rites have never fired in either mode:
their only trigger is a drain reaching exhaustion of its entry snapshot, which is an instruction rather
than a mechanism, and no layer here observes a snapshot going empty. So *"`kanban` does not run the
rites"* costs nothing that was being collected, which is the honest comparison — **clock versus nothing,
never clock versus boundary** — and it is why the cadence carrier the owner authorised (`-skills#406`
slice C) is worth building rather than merely worth naming. ~~**That carrier is not built, and nothing in
this slice builds one.**~~ **STRUCK 2026-09-11 — it IS built**, as `hooks/scripts/cadence-notice.sh`
against `docs/loop-cadence.md`, in `tedeuxx/tadeumendonca-skills` on 2026-09-09. **It changes nothing in
this file** — it reads no mode, so both values above select the same cadence behaviour — and **it does not
fire a rite**: a hook cannot dispatch, so *"the three rites have never fired in either mode"* above is
unchanged. What changed is that elapsed time is now **said out loud** instead of known by nobody.

**Flagged as OUT OF SCOPE for the value change that carried this edit, and struck anyway.** Nothing about
the mode falsified it; it went stale on its own when the sibling built the carrier two days later. It is
corrected here because it is one sentence, it was measured false in the same pass, and leaving a
known-false absolute in a file under edit is the failure this record exists to make visible. **The reader
this protects is the one who takes *"not built"* as a reason not to look for it.**

~~**What it does change is measured above and is not small:** under `scrum` this repository's pool is empty
at head, and under `kanban` it is three items.~~ **STRUCK 2026-09-11 — both halves are false at head, and
the sentence says "at head" rather than naming a date, so it cannot be read as a dated measurement the
way the block above it can.** It described the tracker state on 2026-09-09, when no open Issue here
carried a milestone. `sprint-02` was composed on 2026-09-11 and this repository now carries two milestoned
items, so the `scrum` derivation resolves and the `kanban` partition has moved with it. Re-derived at head
with this file's own two published predicates:

```
# the scrum derivation -> the active milestone NUMBER
tedeuxx/tadeumendonca-io -> 2
# the kanban predicate -> the ordered partition
tedeuxx/tadeumendonca-io -> product #636
```

**The lesson that survives its own numbers: a measurement written as "at head" expires silently, while
the same measurement written with its date expires loudly.** The dated block above survived this switch
intact for exactly that reason; this one did not.

**What the comparison still shows is the point it was making:** one tracker state, read under two modes,
returns two different pools — and **a mode nobody had recorded was already selecting which of them the
loop got, in this tree as much as in the other one.** That claim never depended on the pools being empty
and three; it depends on them differing, which they still do.
