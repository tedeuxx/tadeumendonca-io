# The private layer: from Notion to `.brand/`

The source of the private layer is **Notion**. `.brand/` is a working copy, ignored by version control,
so a new cloud container and a new `git worktree` both start without it.

The **main session** runs this procedure: it has the Notion connector. `content-writer` and
`content-reviewer` have file and shell tools only and read what it copied.

This repository is public. Never write here, in an Issue, in a pull request or in a comment a Notion page
title, address or identifier, or anything read from the private layer.

## The source

- One root page. Its identifier is in the environment variable `PRIVATE_LAYER_SOURCE`
  (`printenv PRIVATE_LAYER_SOURCE`).
- Under it, one page per file, titled with the file's path inside `.brand/`.
- On the root page itself, one line per file: the path, the word count and the SHA-256 that
  [the check](#the-check) prints for that file.

One file is the exception: `.brand/decisions.md` is exported from a table, has no page and no line on
the root page, and is never written back. [The decisions table](#the-decisions-table) is its procedure.

## When there is nothing to use

If the source is empty, unreadable or a copy fails the check, **say so, and write no positioning from
memory**.

## 1. Find the source

Read `PRIVATE_LAYER_SOURCE`. If it is unset, ask the owner. Never pick a page from a search.

## 2. Copy

Copy only the files that the task needs, under the names the instructions already use, into `.brand/` of
the checkout where the agent will work. Write the page's content, not the connector's wrapper around it.
Never overwrite a local file that this session did not just copy, and that differs from the source,
without asking the owner: it may hold unsaved work.

## 3. Check

The text passes through the model, which can shorten or reword it. Run [the check](#the-check) on each
copy and compare both values with the ones on the root page.

- **Both equal:** use the file.
- **Anything else**, including no values for the file or a count of 0: do not use it. Copy once more,
  over your own failed copy. If it still differs, **delete that copy** from `.brand/`, so no agent reads
  it as good, and say which file failed.

The values always come from this command, run on a file. Never type, estimate or adjust them.

If the owner edited a page in Notion, its stored values are stale and the check fails. Ask him to confirm
the edit, copy the page again, then write the values the command prints for that copy. Nothing
independent checks that one copy, so ask him to read it.

## 4. Write back

Save to the source whatever was written under `.brand/` (post and positioning drafts, transcripts) after
each approved draft, and in any case before the session ends or the worktree is removed.
`.brand/decisions.md` is not saved back. For each file:

1. Run the check on the local file.
2. If the page exists, fetch it into a file in the session scratchpad and run the check on it. If its
   values differ from the ones on the root page, do not update it: the owner may have edited it, so ask
   him.
3. Create or update the page. **A `# ` heading that opens the content is dropped when a page is created
   with it:** create the page, then insert the heading at the start of the page.
4. Fetch the page back into a file in the session scratchpad and run the check on it.
5. Equal: write both values on the root page. Different: leave the root page as it is and say so.

## The check

It removes the markup Notion changes on the way (tags, backslash escapes, code fence lines, a bare URL
returned as a link), then prints the word count and the SHA-256 of the words. It needs only `python3`.
Replace the path on the first line.

```bash
python3 - .brand/positioning.md <<'EOF'
import hashlib, re, sys, unicodedata
t = unicodedata.normalize("NFC", open(sys.argv[1], encoding="utf-8-sig").read())
t = re.sub(r"(?m)^[ \t]*(```|~~~)[^`\n]*$", "", t)  # code fence lines
t = re.sub(r"\\([\\`*_{}\[\]()<>#+.!|~$-])", r"\1", t)  # backslash escapes
t = re.sub(r"</?(b|i|s|u|code|em|strong|br|span|table|colgroup|col|tr|td|th|empty-block)(\s[^<>]*)?/?>", " ", t)
t = re.sub(r"\[(https?://[^\]\s]+)\]\(\1\)", r"\1", t)  # a bare URL returned as a link
words = re.findall(r"[^\W_]+", t)
print(len(words), hashlib.sha256(" ".join(words).encode()).hexdigest())
EOF
```

**What it does not catch:** a change in punctuation, symbols, spacing or formatting that leaves every
word as it was. A lost strikethrough passes too, so a struck rule could read as live.

## The decisions table

The source holds the owner's branding decisions in a table, one decision per row. The main session
exports it to `.brand/decisions.md` of the checkout where the agent will work, and the content agents,
which have no connector, read that file.

### Export

Export again at the start of each task that writes or judges public copy. A copy from an earlier session
is not used: export over it without asking, since nothing is edited there.

1. Find the table from the root page (`PRIVATE_LAYER_SOURCE`), never from a search.
2. Query it read-only, for every row.
3. Write the file in this form, with the rows in ascending order of their identifier (numbers as
   numbers) and every field in the order the table's own schema gives them. An empty field keeps its
   line, with nothing after the colon. A line break inside a value becomes a space.

```markdown
Exported <date>, <number> rows.

## <the row's identifier>

- <first field>: <value>
- <next field>:
```

### Check

No value is stored in the source for this file, so an edit by the owner never makes anything stale.

1. **Counts.** In a query of its own, ask the source for the number of rows and the number of rows in
   each state. Count the same in the file with commands, never by eye:

   ```bash
   grep -c '^## ' .brand/decisions.md
   grep '^## ' .brand/decisions.md | sort | uniq -d
   grep '^- <state field>:' .brand/decisions.md | sort | uniq -c
   ```

   The first equals the source's number of rows and the number on the file's first line. The second
   prints nothing. The third equals the source's number in each state.
2. **Two exports.** Export again, from a fresh query, into the session scratchpad, without looking at
   the first file, with the same first-line date. Run [the check](#the-check) on both files: the word
   count and the SHA-256 must be equal.

**Both pass:** use `.brand/decisions.md`. **Anything else:** export once more, both files. If it still
fails with rows missing, try [the saved view](#when-the-query-is-refused-or-returns-fewer-rows) first.
When nothing passes, delete `.brand/decisions.md` and say so. Delete the scratchpad export in either
case.

**What it does not catch:** what [the check](#the-check) does not catch, a change in punctuation only
and a lost or added strikethrough included; and the same mistake made inside a field in both exports.

### When the query is refused or returns fewer rows

Read every row through the table's saved view, to its last page, and run the same check, each export
from a fresh read of the view. A view that does not return every field of the schema fails. When the
count query is refused too, take the counts from one more read of the view, and tell the owner that they
are not independent: a row that the view hides, or that every read skips, would pass. If this fails too,
say so and write nothing from memory.

### Applying a row

- A row applies only when its state says it is in force, and only to the surface it names, or to all
  when it says all.
- An open decision is not a rule. Apply no version of it: ask the owner, or, as a subagent, name it in
  your return.
- A discrepancy between a row and a skill, a brief, a decision record or the positioning text is
  reconciled with the owner, never settled by an agent. No source wins by default. Until it is
  reconciled, apply neither version: leave that part of the text unwritten, and keep respecting a
  prohibition that either states. Mark the row open in the source (derived from his ruling, not ruled).
  After it, correct every place that states the rule.
- **Editing the source is ask-first.** No agent edits a row without his yes, the open mark included.
- The owner's own edits need no confirmation and no stored value: the next export picks them up. Nothing
  flows from `.brand/decisions.md` back to the table.
