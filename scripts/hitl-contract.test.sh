#!/usr/bin/env bash
# Asserts that `AGENTS.md` points the three method rules at their canonical home and does not restate
# them.
#
# WHAT CHANGED, AND WHY (#715, step 3 of the owner ruling of 2026-10-13, "Mover pro mhw"). Until #715
# this suite asserted that `AGENTS.md` CARRIED the five one-owner-ask commitments of its *How to ask*
# section. That section, the review-chain routing rule and the loop-mode contract moved into the
# workstation method's `orchestration` skill (tedeuxx/mhw#176, first released in v5.8.0), and the brief
# now carries a pointer. Asserting the old wording would now assert a second copy of a rule the method
# owns, which is the drift the move was made to end. So the subject of the contract moved, and this
# suite follows it rather than being deleted:
#
#   arm 1 — the brief's pointer section NAMES the two skills and the three section headings, so a reader of
#           the brief is sent to where the rules now live;
#   arm 2 — the brief does NOT carry the removed wording or its fence markers, so a second copy that
#           re-enters verbatim reddens;
#   arm 3 — the brief workflow executes this suite (reachability).
#
# WHAT IT CANNOT ASSERT, said here rather than inferred from a green: that the installed method on any
# machine actually carries the skill (CI has no workstation); that a session loads the skill before it
# acts (nothing observes that; it is an instruction); that the skill's content is right; and that the
# rules were not re-entered into the brief in DIFFERENT words. Arm 2 matches the removed text and is
# blind to a paraphrase, which review holds.
#
# REPOINTED (#864): mhw merged the `orchestration` skill into `workflow` (tedeuxx/mhw#698, first
# released in v11.2.0), so arm 1's needle became the `workflow` skill. Since phw
# v12.0.0 *How to ask the owner* is in the `escalation` skill, so arm 1 looks for both names (#883). It
# cannot check which heading sits beside which skill; review holds that. The arm that read the floor of
# `.workstation-version` left with that file: phw, as mhw is now called, no longer reads the key.
#
# MUTATION-CHECKED against the SUBJECTS, not this checker: dropping either skill name from the brief,
# re-inserting one removed commitment, re-inserting a fence marker, and commenting out the workflow step
# each make one arm red; restoring each makes it green. Run: bash scripts/hitl-contract.test.sh

set -uo pipefail

ROOT="$(git -C "$(dirname "${BASH_SOURCE[0]}")" rev-parse --show-toplevel 2>/dev/null || true)"
if [ -z "$ROOT" ]; then
  printf 'FAIL  cannot resolve a git root; no assertion ran\n'
  exit 1
fi

AGENTS="$ROOT/AGENTS.md"
WORKFLOW="$ROOT/.github/workflows/brief.yml"
SECTION="## Review routing, the loop mode and how to ask"

pass=0
fail=0
ok()  { pass=$((pass + 1)); printf 'PASS  %s\n' "$1"; }
bad() { fail=$((fail + 1)); printf 'FAIL  %s\n' "$1"; }

if [ ! -f "$AGENTS" ]; then
  bad "AGENTS.md does not exist; arms 1 and 2 did NOT run"
else
  # ── ARM 1 · THE POINTER ─────────────────────────────────────────────────────────────────────────
  # Read inside the pointer SECTION only, joined to one line so a wrapped heading still matches. The
  # skills' names appear in several other rules too, so a file-wide search stays green when the pointer
  # section itself loses one (measured while calibrating this arm).
  section="$(awk -v h="$SECTION" '$0 == h { on = 1; next } on && /^## / { exit } on { print }' "$AGENTS" | tr '\n' ' ')"
  missing=""
  if [ -z "$section" ]; then
    missing="\n  the section '$SECTION' (absent or empty)"
  fi
  while IFS= read -r needle; do
    [ -n "$needle" ] || continue
    printf '%s' "$section" | grep -Fq -- "$needle" || missing="$missing\n  $needle"
  done <<'EOF'
`workflow` skill
`escalation` skill
*Review is routed by type*
*The loop-mode contract*
*How to ask the owner*
EOF
  if [ -n "$missing" ]; then
    bad "arm 1 — AGENTS.md does not point the three method rules at the workflow and escalation skills; missing:$(printf '%b' "$missing")"
  else
    ok "arm 1 — AGENTS.md names the workflow and escalation skills and the three section headings"
  fi

  # ── ARM 2 · NO SECOND COPY OF THE REMOVED WORDING ───────────────────────────────────────────────
  # One needle per removed rule family, each taken verbatim from the text #715 removed, plus the two
  # fence markers that delimited the routing and contract blocks.
  present=""
  while IFS= read -r needle; do
    [ -n "$needle" ] || continue
    grep -Fq -- "$needle" "$AGENTS" && present="$present\n  $needle"
  done <<'EOF'
**Rule 1 governs every ask directed to the owner
1. **One owner ask per activation or message.**
5. **An interview takes NO options; an escalation always does.**
**Rule 4 was built as an automatic control and removed
`loop`: one agents-lead lens pass plus the gate.
**A mode selects a predicate and a rite set, never a permission rule**
**Development parallelises; review does not.**
<!-- review-chain-routing -->
<!-- loop-mode-contract -->
EOF
  if [ -n "$present" ]; then
    bad "arm 2 — AGENTS.md restates wording those skills own (#715, #864); replace it with the pointer:$(printf '%b' "$present")"
  else
    ok "arm 2 — AGENTS.md carries none of the removed routing, loop-mode or ask wording"
  fi
fi

# ── ARM 3 · REACHABILITY ────────────────────────────────────────────────────────────────────────────
# Anchored to a whole, uncommented line: a substring search stayed green with the step commented out
# or pointed at a renamed file (measured while calibrating this arm in #715).
if grep -Eq '^[[:space:]]+run: bash scripts/hitl-contract\.test\.sh[[:space:]]*$' "$WORKFLOW"; then
  ok "arm 3 — brief workflow executes this contract test"
else
  bad "arm 3 — brief workflow does not execute scripts/hitl-contract.test.sh"
fi

printf '\n%d passed, %d failed\n' "$pass" "$fail"
[ "$fail" -eq 0 ]
