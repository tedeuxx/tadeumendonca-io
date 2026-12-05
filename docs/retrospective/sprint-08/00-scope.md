# sprint-08 — retrospective scope

commit: c64db38856fc39bac6c757ea952cecfe65593de4
mhw-commit: e0a32b3a8eb6bc056738355414199dbcdd89ce00 (`origin/main` of `tedeuxx/mhw`, fetched at measurement)
measured: 2026-12-05

This file holds query output only: no findings, and no persona's artifact was read for its meaning.
The consult set below is a lower bound. No utilization, duration or token total is published.

## 1 · The iteration, and what was open when the rite ran

### The two mode records

Sprint tracking is scoped to `tadeumendonca-io`; `tedeuxx/mhw` keeps its own sprints. Both mode
records were read anyway:

```sh
grep -m1 '^loop-mode: ' docs/loop-mode.md
git -C /Users/tadeumen/git-reps/mhw show origin/main:docs/loop-mode.md | grep -m1 '^loop-mode: '
git -C /Users/tadeumen/git-reps/mhw show origin/main:docs/loop-mode.md | grep -m1 '^loop-mode-repos: '
# loop-mode: scrum
# loop-mode: kanban
# loop-mode-repos: tedeuxx/mhw
```

| repository | `loop-mode:` at column 0 | other declared lines |
|---|---|---|
| `tadeumendonca-io` | `scrum` | — |
| `mhw` | `kanban` | `loop-mode-since: 2026-10-01`; `loop-mode-repos: tedeuxx/mhw`; `wip:` struck |

### The milestone namespaces, enumerated before any selection

```sh
gh issue list --repo tedeuxx/tadeumendonca-io --state all --limit 1000 --json milestone \
  --jq '[.[].milestone|select(.!=null)|{number,title}]|unique_by(.number)|sort_by(.number)'
gh issue list --repo tedeuxx/mhw --state all --limit 1000 --json milestone \
  --jq '[.[].milestone|select(.!=null)|{number,title}]|unique_by(.number)|sort_by(.number)'
```

| repository | observable milestones |
|---|---|
| `tadeumendonca-io` | 1 `sprint-01`; 2 `sprint-02`; 3 `sprint-05`; 4 `sprint-06`; 5 `sprint-07`; 6 `sprint-08` |
| `mhw` | 1 `mhw-sprint-01` |

An Issue-derived enumeration cannot see a milestone holding no Issues, so the numbers after 6 were
read directly with the reviewed reader:

```sh
S=/Users/tadeumen/.local/share/personal-multi-harness-workstation-configuration/method/scripts/milestone-read.py
python3 $S 6 --repo tedeuxx/tadeumendonca-io
# "title": "sprint-08", "state": "open", "open_issues": 13, "closed_issues": 9
python3 $S 7 --repo tedeuxx/tadeumendonca-io
# gh failed: gh: Not Found (HTTP 404)
python3 $S 8 --repo tedeuxx/tadeumendonca-io
# gh failed: gh: Not Found (HTTP 404)
```

**The iteration is one object, `-io` milestone 6.** Its members were selected from the returned
Issues; no milestone title was passed to a query as a filter:

```sh
gh issue list --repo tedeuxx/tadeumendonca-io --state all --limit 1000 \
  --json number,milestone,state,stateReason,labels,closedAt \
  --jq '[.[]|select(.milestone!=null and .milestone.number==6)
          |{n:.number,s:.state,r:.stateReason,c:(.closedAt//""|.[0:10]),l:[.labels[].name]|join(",")}]
        |sort_by(.n)'
```

| Issue | labels | state / reason | closed |
|---|---|---|---|
| #456 | product, ready, sp:13 | **OPEN** | — |
| #575 | product, reader-facing, ready, sp:3 | CLOSED / COMPLETED | 2026-11-01 |
| #635 | product, ready, sp:2 | CLOSED / COMPLETED | 2026-11-21 |
| #640 | product, reader-facing, ready, sp:8 | CLOSED / COMPLETED | 2026-11-21 |
| #662 | product, ready, sp:5 | **OPEN** | — |
| #669 | product, ready, sp:8 | CLOSED / COMPLETED | 2026-11-21 |
| #691 | product, reader-facing, ready, sp:13 | **OPEN** | — |
| #710 | product, reader-facing, sp:3 | CLOSED / COMPLETED | 2026-11-20 |
| #712 | content, reader-facing, ready, sp:8 | **OPEN** | — |
| #783 | product, ready, sp:5 | CLOSED / COMPLETED | 2026-11-21 |
| #788 | product, reader-facing, ready, sp:5 | CLOSED / COMPLETED | 2026-11-21 |
| #789 | product, reader-facing, ready, sp:5 | **OPEN** | — |
| #815 | product, ready, sp:2 | **OPEN** | — |
| #816 | product, ready, sp:3 | **OPEN** | — |
| #817 | product, ready, sp:2 | CLOSED / COMPLETED | 2026-11-21 |
| #818 | product, ready, sp:5 | **OPEN** | — |
| #819 | product, ready, sp:3 | CLOSED / COMPLETED | 2026-11-21 |
| #820 | product, ready, sp:13 | **OPEN** | — |
| #821 | product, ready, sp:13 | **OPEN** | — |
| #822 | product, ready, sp:5 | **OPEN** | — |
| #823 | product, ready, sp:5 | **OPEN** | — |
| #824 | product, ready, sp:5 | **OPEN** | — |

**At this moment the milestone is open and holds 13 open Issues**: the twelve `product` Issues
#456, #662, #691, #789, #815, #816, #818, #820, #821, #822, #823, #824, and the `content` Issue #712.
The rite runs against an iteration that is not empty.

### The drain's entry snapshot, checked against merged and open pull requests

The entry snapshot given to this rite was #456, #662, #691, #789, #815, #816, #818, #820, #821, #822,
#823, #824. It equals the twelve open `product` members above. Pull requests naming each in their body:

```sh
gh pr list --repo tedeuxx/tadeumendonca-io --state all --search "<n> in:body" --limit 50 \
  --json number,state --jq '[.[]|"\(.number):\(.state[0:1])"]|sort|join(" ")'
gh pr list --repo tedeuxx/tadeumendonca-io --state open --json number,headRefName,title
```

| Issue | merged PRs in the window naming it in the body (M = merged, C = closed unmerged) |
|---|---|
| #456 | 793, 800, 802, 804, 805, 809, 810, 811, 812, 829, 830, 844 (and earlier: 394, 454, 458, 475, 634, 743) |
| #662 | 798, 840, 844, 846 (and 57:C) |
| #691 | 828, 848, 849 |
| #789 | 798, 840 |
| #815 | 843, 844 (and earlier: 466) |
| #816 | 827, 843, 844, 845 |
| #818 | 825, 827, 844, 845, 846 (and earlier: 724) |
| #820 | 798, 844, 845, 846, 847 |
| #821 | 826, 839, 845, 846, 847 (and earlier: 713) |
| #822 | 826, 839 (and earlier: 419, 713) |
| #823 | 828, 848, 849 |
| #824 | 828, 848, 849 |

Every snapshot Issue has at least one merged PR in the window, and the open PR list holds only #837
and #842, both dependabot branches that name none of them. The Issues stay open; closing them is the
owner's act. A body mention is a reference, not a closing declaration.

### The window

**2026-10-31T19:06:28Z through 2026-12-05.** The start is the second after sprint-07's planning merge
request merged; the end is the day this rite ran, because the iteration has no close.

```sh
gh pr view 792 --repo tedeuxx/tadeumendonca-io --json mergedAt,title,mergeCommit
# "mergedAt": "2026-10-31T19:06:27Z", "title": "docs: record the sprint-07 closing rites and the sprint-08 planning"
gh pr list --repo tedeuxx/tadeumendonca-io --state merged --search "merged:2026-10-31" \
  --json number,mergedAt
# 792 at 2026-10-31T19:06:27Z; 791 at 2026-10-31T16:04:07Z
```

No PR merged on 2026-10-31 after #792, so the boundary excludes only #791 and #792 themselves.
The milestone description records a re-plan on 2026-11-21; `docs/planning/sprint-08.md` records an
io-only re-plan committed on 2026-11-01 (`a4aabbf2`).

## 2 · `loop` items with NO milestone

```sh
gh issue list --repo tedeuxx/<repo> --state open --label loop --limit 500 \
  --json number,milestone \
  --jq '{open_loop:length,unmilestoned:[.[]|select(.milestone==null)|.number]}'
# tadeumendonca-io: {"open_loop":3,"unmilestoned":[834,833,831]}
# mhw:              {"open_loop":69,"unmilestoned":[624,623,622,621,620,597,576,574,567,564,561,531,470,466,442,428,251,224,220,131,79,33,32,31,26]}
```

**3 in `-io` (#831, #833, #834). 25 of 69 open `loop` Issues in `mhw`.** Calibration: the same label
over all states returns 3 Issues in `-io` and 351 in `mhw`, so neither count comes from a dead
selector.

## 3 · The derived consult set — a lower bound

### The live source: verdict markers on PRs merged in the window

Step 2's marker query, plus two calibration selectors:

```sh
gh pr list --repo tedeuxx/tadeumendonca-io --state merged \
  --search "merged:2026-10-31T19:06:28Z..2026-12-05" --limit 200 \
  --json number,comments \
  --jq '{prs:length,
         gatekeeper:[.[]|select(any(.comments[];.body|contains("<!-- gatekeeper-verdict:")))|.number],
         harness:[.[]|select(any(.comments[];.body|contains("<!-- harness-lead-verdict:")))|.number],
         copy:[.[]|select(any(.comments[];.body|contains("<!-- copy-verdict:")))|.number],
         plv:[.[]|select(any(.comments[];.body|contains("<!-- product-lead-verdict:")))|.number]}'
```

| | count | PRs |
|---|---:|---|
| merged PRs | **38** | 793–805, 807–814, 825–830, 832, 839–841, 843–849 |
| with `gatekeeper-verdict` | 38 | all |
| with `harness-lead-verdict` | 16 | 793, 794, 796, 799, 803, 805, 807, 809, 810, 811, 812, 826, 830, 832, 839, 847 |
| with a `copy-verdict` envelope | 25 | 797, 798, 801–805, 808–812, 827–830, 839, 840, 843–849 |
| with `product-lead-verdict` | 0 | — |

The empty `product-lead-verdict` result shows the selector can return nothing. The `copy-verdict`
envelope is posted by the orchestrator relaying `product-lead`; it is listed, not counted as a
marker the persona posted.

### Hand-added, from this session's dispatches

These personas post no marker, so they are added by hand, on the orchestrator's statement:

- **`developer`** built every slice.
- **`product-lead`** ran the copy lenses and both sweeps: the sprint review sweep
  (`docs/iteration-sweep/sprint-08.md`, commit `1c493ec3`) and the funnel review
  (`docs/funnel-review/sprint-08.md`, commit `c64db388`), both 2026-12-05.

### Subtracted by property

Every profile without `Write` in its `tools:` grant is subtracted:

```sh
grep -m1 '^tools:' ~/.claude/agents/<name>.md
# developer:          Read, Grep, Glob, Write, Edit, Bash
# product-lead:       Read, Grep, Glob, Bash, Write, mcp__chrome-devtools
# agents-lead:        Read, Grep, Glob, Bash, Write, Edit
# quality-assurance:  Read, Grep, Glob, Write, Bash
# tech-lead:          Read, Grep, Glob, Bash, Write, Edit
# content-writer:     Read, Grep, Glob, Write, Edit, Bash
# content-reviewer:   Read, Grep, Glob, Write, Edit, Bash
# scrum-master:       []
```

`scrum-master` is excluded (`tools: []`). It was not otherwise in the set. All four personas below
hold `Write`.

No source attests `tech-lead`, `content-writer` or `content-reviewer` in the window:

```sh
git log --since=2026-10-31T19:06:28Z --format='%h %ad %s' --date=short -- docs/content-review
# (no output)
```

## 4 · Review cost per merged PR

From step 2's round command, run once per PR. The filter is byte-identical to the skill's (checked
with `diff`):

```sh
gh pr view <n> --repo tedeuxx/tadeumendonca-io --json comments,createdAt --jq 'def marker($env):
  ((.authorAssociation // "") as $a | ["OWNER","MEMBER","COLLABORATOR"] | index($a) != null)
  and ((.body // "") | reduce (split("\n")[]) as $l ({f: false, h: false};
        if ($l | test("^ {0,3}(```|~~~)")) then .f = (.f | not)
        elif (.f | not) and ($l | startswith($env)) then .h = true
        else . end) | .h);
(.createdAt | fromdateiso8601) as $t0
| [ .comments[]
    | (.createdAt | fromdateiso8601) as $t
    | if marker("<!-- gatekeeper-verdict") then {k: "gate", t: $t}
      elif marker("<!-- harness-lead-verdict") then {k: "lens", t: $t}
      else empty end ] as $m
| { created: .createdAt,
    gate_rounds: ([$m[] | select(.k == "gate")] | length),
    lens_rounds: ([$m[] | select(.k == "lens")] | length),
    ceiling_h: (if ($m | length) == 0 then null
                else (($m | last).t - $t0) / 36 | round / 100 end),
    gaps_h: ([$t0] + [$m[].t] | [range(1; length) as $i | (.[$i] - .[$i - 1]) / 36 | round / 100]) }'
```

| PR | created | gate rounds | lens rounds | ceiling (h) | gaps (h) |
|---|---|---:|---:|---:|---|
| 793 | 2026-11-01 | 3 | 2 | 0.31 | 0.05, 0.05, 0.04, 0.01, 0.16 |
| 794 | 2026-11-01 | 2 | 2 | 0.43 | 0.05, 0.17, 0.03, 0.18 |
| 795 | 2026-11-01 | 1 | 0 | 0.05 | 0.05 |
| 796 | 2026-11-01 | 2 | 2 | 0.44 | 0.15, 0.09, 0.05, 0.15 |
| 797 | 2026-11-01 | 2 | 0 | 0.92 | 0.7, 0.22 |
| 798 | 2026-11-01 | 1 | 0 | 472.89 | 472.89 |
| 799 | 2026-11-01 | 2 | 4 | 4.55 | 1.36, 0.88, 0.06, 1.75, 0.06, 0.44 |
| 800 | 2026-11-01 | 1 | 0 | 0.2 | 0.2 |
| 801 | 2026-11-01 | 1 | 0 | 2.22 | 2.22 |
| 802 | 2026-11-01 | 3 | 0 | 0.42 | 0.07, 0.22, 0.13 |
| 803 | 2026-11-01 | 1 | 3 | 2.28 | 1.98, 0.12, 0.03, 0.15 |
| 804 | 2026-11-01 | 1 | 0 | 0.28 | 0.28 |
| 805 | 2026-11-02 | 1 | 2 | 0.68 | 0.04, 0.54, 0.1 |
| 807 | 2026-11-02 | 2 | 1 | 466.67 | 466.61, 0.02, 0.04 |
| 808 | 2026-11-02 | 2 | 0 | 0.66 | 0.56, 0.1 |
| 809 | 2026-11-02 | 1 | 3 | 0.7 | 0.04, 0.07, 0.52, 0.07 |
| 810 | 2026-11-02 | 1 | 1 | 0.15 | 0.15, 0 |
| 811 | 2026-11-02 | 3 | 3 | 148.57 | 0.17, 0, 0.04, 148.23, 0.05, 0.08 |
| 812 | 2026-11-08 | 2 | 2 | 307.87 | 306.39, 0.47, 0.14, 0.87 |
| 813 | 2026-11-12 | 2 | 0 | 208.82 | 208.58, 0.23 |
| 814 | 2026-11-20 | 1 | 0 | 0.65 | 0.65 |
| 825 | 2026-11-21 | 1 | 0 | 0.47 | 0.47 |
| 826 | 2026-11-21 | 1 | 2 | 0.33 | 0.03, 0.24, 0.07 |
| 827 | 2026-11-21 | 1 | 0 | 1.73 | 1.73 |
| 828 | 2026-11-21 | 2 | 0 | 340.85 | 333.45, 7.41 |
| 829 | 2026-11-22 | 1 | 0 | 298.16 | 298.16 |
| 830 | 2026-11-22 | 2 | 1 | 298.61 | 298.57, 0.03, 0.01 |
| 832 | 2026-11-23 | 2 | 2 | 1.74 | 0.07, 0.07, 0.07, 1.53 |
| 839 | 2026-12-05 | 1 | 4 | 0.82 | 0.05, 0.53, 0.11, 0.03, 0.1 |
| 840 | 2026-12-05 | 1 | 0 | 0.36 | 0.36 |
| 841 | 2026-12-05 | 2 | 0 | 0.07 | 0.03, 0.05 |
| 843 | 2026-12-05 | 2 | 0 | 0.13 | 0.06, 0.07 |
| 844 | 2026-12-05 | 1 | 0 | 0.1 | 0.1 |
| 845 | 2026-12-05 | 1 | 0 | 0.15 | 0.15 |
| 846 | 2026-12-05 | 1 | 0 | 0.35 | 0.35 |
| 847 | 2026-12-05 | 2 | 2 | 4.06 | 0.18, 0.1, 3.72, 0.06 |
| 848 | 2026-12-05 | 1 | 0 | 0.22 | 0.22 |
| 849 | 2026-12-05 | 1 | 0 | 0.15 | 0.15 |

Column totals over the 38 rows: **58 gate rounds, 36 lens rounds.** The 16 PRs with a lens round
are the same 16 the presence selector returned. The ceiling is work plus waiting, never effort.
Markers count review rounds, not tokens. A gate or lens run that never posted is invisible, so these
counts are a lower bound on rounds.

## 5 · The recorded consult set

**At least these ran: `agents-lead`, `quality-assurance`, `developer`, `product-lead`.**

| persona | attested by |
|---|---|
| `agents-lead` | `harness-lead-verdict` markers on 16 window PRs |
| `quality-assurance` | `gatekeeper-verdict` markers on all 38 window PRs |
| `developer` | hand-added by the orchestrator: built every slice |
| `product-lead` | hand-added by the orchestrator: copy lenses and both sweeps; `copy-verdict` envelopes on 25 PRs |

**This is a lower bound.** A persona that ran and left no marker or tracked file is
indistinguishable from one that never ran.

### Known limits

1. The marker source attests `quality-assurance` and `agents-lead` only; the other two are hand-added.
2. The window limb selects by merge date: a PR reviewed in the iteration and merged after it is
   outside the set, and the set includes PRs not tied to a milestone 6 Issue (for example #807,
   #813 and #841 are dependency PRs, #832 is a `loop` PR).
3. The comment list is each PR's conversation only; a verdict posted as a review or on an Issue is
   not read.
4. Per-dispatch records stopped with #61, so no dispatch-record source exists for this window.

## 6 · Evidence available for the isolated respondent files

- `agents-lead`: its markers on the 16 PRs listed in section 3, and their round figures in section 4.
- `quality-assurance`: its gate markers on the 38 window PRs, and their round figures in section 4.
- `developer`: the merged PRs listed per snapshot Issue in section 1.
- `product-lead`: `docs/iteration-sweep/sprint-08.md`; `docs/funnel-review/sprint-08.md`; the 25
  `copy-verdict` envelopes listed in section 3.
