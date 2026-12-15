// Checks one submission pull request: it may add or change only submissions/<author>.md, and that file must hold every
// required link, in the right place, and nothing shaped like a key.
//
// The workflow runs this file from the base branch, never from the pull request, and it never runs the participant's
// code: it reads the pull request's files with git.
//
// Usage (in CI): node scripts/check-submission.mjs <base-sha> <head-ref>, with PR_AUTHOR set.
import { execFileSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const MAX_BYTES = 10 * 1024;
const GITHUB_REPO = /^https:\/\/github\.com\/([A-Za-z0-9-]+)\/([A-Za-z0-9._-]+?)\/?$/;
const REPORT_ISSUE = /^https:\/\/github\.com\/wasit-labs\/wasit\/issues\/(\d+)\/?$/;
const HTTPS_URL = /^https:\/\/[^\s<>]+$/;
const EXPLORER_TX = /^https:\/\/stellar\.expert\/explorer\/public\/tx\/[0-9a-f]{64}\/?$/;

/** The "- Label: value" lines of a submission, as { label: value }. */
export function parseFields(content) {
  const fields = {};
  for (const line of content.split(/\r?\n/)) {
    const match = /^\s*[-*]\s+([^:]+):\s*(.*?)\s*$/.exec(line);
    if (match) fields[match[1].trim().toLowerCase()] = match[2].replace(/^<|>$/g, "").trim();
  }
  return fields;
}

/** Problems with a key-shaped value: a Stellar secret key, or a 64-hex value outside a public explorer link. */
export function secretProblems(content) {
  const text = content.replace(/https:\/\/stellar\.expert\/explorer\/(?:public|testnet)\/tx\/[0-9a-f]{64}/g, "");
  const problems = [];
  if (/\bS[A-Z2-7]{55}\b/.test(text)) problems.push("the file holds a value shaped like a Stellar secret key (S...). Remove it, and make a new key: that one is no longer secret.");
  if (/\b[0-9a-fA-F]{64}\b/.test(text)) problems.push("the file holds a 64-character hex value outside a stellar.expert transaction link. If it is a key, remove it and make a new one.");
  return problems;
}

/**
 * Every problem with one pull request, as plain sentences. An empty list means the submission can be reviewed.
 * @param {{ author: string, changes: { status: string, path: string }[], content?: string }} input
 */
export function checkSubmission({ author, changes, content }) {
  const problems = [];
  const own = `submissions/${author}.md`.toLowerCase();

  if (changes.length === 0) problems.push(`the pull request changes no file. Add submissions/${author}.md.`);
  for (const { status, path } of changes) {
    if (path.toLowerCase() !== own) {
      problems.push(`the pull request changes ${path}: it may change only submissions/${author}.md (your own file, named after your GitHub username).`);
    } else if (!["A", "M"].includes(status)) {
      problems.push(`submissions/${author}.md is ${status === "D" ? "deleted" : "renamed or copied"}: add or edit it instead.`);
    }
  }
  if (problems.length > 0 || content === undefined) return problems;

  if (Buffer.byteLength(content, "utf8") > MAX_BYTES) problems.push(`the file is larger than ${MAX_BYTES / 1024} KB: keep it to the links of the template.`);
  problems.push(...secretProblems(content));

  const f = parseFields(content);
  const need = (label, ok, hint) => {
    const value = f[label] ?? "";
    if (value === "") problems.push(`"${label}" is empty. ${hint}`);
    else if (!ok(value)) problems.push(`"${label}" is not right: ${hint} (found: ${value.slice(0, 120)})`);
    return value;
  };

  need("builder", (v) => v.replace(/^@/, "").toLowerCase() === author.toLowerCase(), `it must be your GitHub username, @${author}.`);
  need("project", (v) => v.length >= 3 && v.length <= 200 && !/^one sentence on what/i.test(v), "one sentence: what your mini agent does.");
  const repo = need(
    "repository",
    (v) => GITHUB_REPO.test(v) && GITHUB_REPO.exec(v)[1].toLowerCase() === author.toLowerCase(),
    `the public repository of your project, on your own account: https://github.com/${author}/<repository>.`,
  );
  need("ux session", (v) => HTTPS_URL.test(v), "a https:// link to the recording or the notes of your own session using Wasit.");
  const report = need("report issue", (v) => REPORT_ISSUE.test(v), "the link of your report issue: https://github.com/wasit-labs/wasit/issues/<number>.");

  const repoMatch = GITHUB_REPO.exec(repo);
  const inRepo = (pattern) => (v) =>
    repoMatch !== null && new RegExp(`^https://github\\.com/${repoMatch[1]}/${repoMatch[2]}/${pattern}(?:[/?#].*)?$`, "i").test(v);
  need("ci on testnet", inRepo("(?:pull/\\d+|actions/runs/\\d+)"), "a pull request or an Actions run in your repository, with the Wasit (testnet) check.");
  need("ci read-only on mainnet", inRepo("actions/runs/\\d+"), "an Actions run in your repository with the job Wasit (mainnet, read-only).");

  // The paid mainnet run, for the best builders: all four links, or none.
  const paidLabels = ["agreement comment", "transaction", "ux session of the paid run", "results comment"];
  if (paidLabels.some((label) => (f[label] ?? "") !== "")) {
    const issue = REPORT_ISSUE.exec(report)?.[1];
    const onIssue = (v) => issue !== undefined && new RegExp(`^https://github\\.com/wasit-labs/wasit/issues/${issue}#issuecomment-\\d+$`).test(v);
    need("agreement comment", onIssue, "the link of your mainnet tester agreement comment on your report issue (…/issues/<number>#issuecomment-<id>).");
    need("transaction", (v) => EXPLORER_TX.test(v), "the X402-06 payment on stellar.expert: https://stellar.expert/explorer/public/tx/<hash>.");
    need("ux session of the paid run", (v) => HTTPS_URL.test(v), "a https:// link to the recording or notes of your paid run.");
    need("results comment", onIssue, "the link of the comment with your paid run results on your report issue.");
  }
  return problems;
}

function main() {
  const [base, head] = process.argv.slice(2);
  const author = process.env.PR_AUTHOR ?? "";
  if (!base || !head || !author) {
    console.error("usage: PR_AUTHOR=<login> node scripts/check-submission.mjs <base-sha> <head-ref>");
    process.exit(2);
  }
  const git = (...args) => execFileSync("git", args, { encoding: "utf8", maxBuffer: 1 << 20 });
  const changes = git("diff", "--name-status", "--no-renames", `${base}...${head}`)
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [status, path] = line.split("\t");
      return { status: status[0], path };
    });
  const own = changes.find((change) => change.path.toLowerCase() === `submissions/${author}.md`.toLowerCase() && change.status !== "D");
  const content = own === undefined ? undefined : git("show", `${head}:${own.path}`);
  const problems = checkSubmission({ author, changes, content });

  const lines = problems.length === 0
    ? [`Submission of @${author}: every required link is there. The Wasit Labs team now opens the links and checks the Wasit standard; a merge means it passed.`]
    : [`Submission of @${author}: ${problems.length} thing(s) to fix in this pull request:`, ...problems.map((p) => `- ${p}`)];
  console.log(lines.join("\n"));
  for (const problem of problems) console.log(`::error title=Submission::${problem}`);
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${lines.join("\n")}\n`);
  process.exit(problems.length === 0 ? 0 : 1);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
