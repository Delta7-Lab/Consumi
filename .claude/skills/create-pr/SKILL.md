---
name: create-pr
description: Opens or updates a pull request with the template of this project. Use this skill each time a person asks to open, create, prepare or update a pull request (PR).
---

# Create a pull request

All pull requests have the same structure. The template is `.github/pull_request_template.md`. A hook stops a pull request that does not obey it.

Open a pull request only if the person asked for it.

## 1. Examine the branch
1. Run `git fetch origin main`.
2. If the branch is `main`, make a new branch.
3. If the branch does not contain the latest `main`, merge `origin/main` into it.
4. Read `git diff origin/main...HEAD` fully. The description must agree with the diff, not with the chat.
5. If the diff contains private data, keys or more than one subject, stop and tell the person.

## 2. Do the checks
1. Do each check in the template.
2. Write down the real results.
3. If a test fails, find the cause before you continue.
4. If the screen changed, examine the images in `/tmp/consumi-tests` at 320 px and 375 px.

## 3. Write the text
1. Read `.github/pull_request_template.md` again. Do not write it from memory.
2. Write the text to a new file out of the repository, in a separate command.
3. Keep the four headings and their sequence. Do not add other `##` headings.
4. Remove all the template comments.

| Section | Contents |
|---|---|
| Description | One to three short sentences: what changes and why. Maximum 100 words. Include `Closes #number`. |
| Changes | One item for each change, in words that a person who is not a developer understands. |
| Checks | All the checks of the template, with the result. Mark `[x]` only if you did the check and it passed. |
| Screenshots | Images with invented data, or "No visible change." |

If the save function, access, protection rules, publication or `encryption.js` changed, write this first in the description, in bold.
If the site is available, put its link at the end of the description.
All the text must obey the ASD-STE100 rules in `CLAUDE.md`.

GitHub does not accept images through `gh`. If the screen changed, do these steps:
1. Send the images to the person.
2. Write in Screenshots which images are necessary.
3. Ask the person to drag the images into the pull request.
4. Do not commit the images.

## 4. Open the pull request
1. Run `python3 .claude/hooks/check_pr.py FILE` and correct all the errors.
2. Push the branch.
3. Make sure that the branch does not have an open pull request. If it has one, update that one.
4. Open the pull request. Write the full path of the file, without variables:

```bash
gh api repos/{owner}/{repo}/pulls -f title='TITLE' -f head='BRANCH' -f base=main -F body=@/full/path/pr.md --jq .html_url
```

To update the text, use `-X PATCH`, the address `repos/{owner}/{repo}/pulls/NUMBER` and the same `-F body=@` field.

5. Give the link to the person. Do not do the merge.
