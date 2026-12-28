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
each approved draft, and in any case before the session ends or the worktree is removed. For each file:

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
