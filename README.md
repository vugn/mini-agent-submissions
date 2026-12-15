# Mini agent submissions

Submissions for **Workshop and Build a Mini Agent** (Dec 21-29, 2026). Each builder opens **one pull request** that
adds one file: `submissions/<your-github-username>.md`, with the links of your project. You build your project in your
own repository (made from the [Wasit starter](https://github.com/wasit-labs/wasit-starter)); this repository only
collects the links.

**Deadline: Dec 24, 2026, 23.59 WITA (15.59 UTC).** Then paste the link of your pull request in the submission task of
the program.

## What a merge means

The check on your pull request reads only your file. When it is green, the Wasit Labs team opens your links and checks
the Wasit standard. **A merge means your submission passed**, and the program marks your task as done. If something is
missing, we comment on your pull request: fix it in the same pull request, before the deadline.

This repository is public: the links in your file are public too.

## Before you open it

1. Your project's repository is public, on your own GitHub account, with a README in English.
2. You ran Wasit on your own service: the payment checks on testnet, and the read-only checks on Stellar mainnet from
   your terminal and in CI (see the starter's README, Steps 4 to 6).
3. Your report issue is open in [wasit-labs/wasit](https://github.com/wasit-labs/wasit/issues/new?template=hackathon-report.yml),
   in English.

## Open your pull request in the browser

1. Open [`TEMPLATE.md`](TEMPLATE.md) and copy its text.
2. Open the [`submissions`](submissions) folder, then **Add file**, **Create new file**.
3. Name it `<your-github-username>.md` (for example `andi-dev.md`), paste the template and fill in every line of the
   first list.
4. **Propose new file**. GitHub makes a fork on your account for you. Then **Create pull request**.

## Or from the terminal

```sh
gh repo fork wasit-labs/mini-agent-submissions --clone
cd mini-agent-submissions
cp TEMPLATE.md submissions/<your-github-username>.md
# fill in the file
git add submissions/<your-github-username>.md
git commit -m "submission: <your project>"
git push
gh pr create --fill
```

## The links in your file

| Label | What to put |
| --- | --- |
| Builder | `@your-github-username`, the account that opens the pull request |
| Project | One sentence: what your mini agent does |
| Repository | `https://github.com/<you>/<repository>`, public, on your own account |
| UX session | A link to the recording or the notes of your own session using Wasit (no key on screen) |
| Report issue | `https://github.com/wasit-labs/wasit/issues/<number>` |
| CI on testnet | A pull request or an Actions run in your repository with the check of the job "Wasit (testnet)" |
| CI read-only on mainnet | An Actions run in your repository with the job "Wasit (mainnet, read-only)" |

## The rules the check holds

- One file per builder, named after the GitHub account that opens the pull request. Your pull request may add or edit
  only your own file: never another builder's file, the template or this README.
- Every line of the first list is filled in, with a link in the right place.
- Nothing shaped like a key: no Stellar secret key (`S...`) and no 64-character hex value, except inside a
  `stellar.expert` transaction link.

## Best builders: the paid mainnet run

After the announcement, the best builders run one paid check on Stellar mainnet (Dec 27-28). Before the run, post the
mainnet tester agreement as a comment on your report issue. After it, open a **new pull request that edits your own
file** and fills in the four lines under "Paid mainnet run", by **Dec 28, 2026, 23.59 WITA (15.59 UTC)**:

| Label | What to put |
| --- | --- |
| Agreement comment | The link of your agreement comment on your report issue (`.../issues/<number>#issuecomment-<id>`) |
| Transaction | The X402-06 payment: `https://stellar.expert/explorer/public/tx/<hash>` |
| UX session of the paid run | A link to the recording or notes of your paid run (no key on screen) |
| Results comment | The link of the comment with your paid run results on your report issue |

A merge of that pull request marks the paid run task as done.
