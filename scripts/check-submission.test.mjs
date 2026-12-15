// Offline tests of the checker: node --test scripts/
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { checkSubmission, parseFields } from "./check-submission.mjs";

const root = path.resolve(import.meta.dirname, "..");
const author = "andi-dev";
const good = `# Weather agent

- Builder: @andi-dev
- Project: An agent that pays per weather report.
- Repository: https://github.com/andi-dev/weather-agent
- UX session: https://youtu.be/abc123
- Report issue: https://github.com/wasit-labs/wasit/issues/120
- CI on testnet: https://github.com/andi-dev/weather-agent/pull/2
- CI read-only on mainnet: https://github.com/andi-dev/weather-agent/actions/runs/123456

## Paid mainnet run (best builders only)

- Agreement comment: 
- Transaction: 
- UX session of the paid run: 
- Results comment: 
`;
const add = [{ status: "A", path: "submissions/andi-dev.md" }];
const run = (content, changes = add, who = author) => checkSubmission({ author: who, changes, content });

test("a complete submission passes", () => assert.deepEqual(run(good), []));

test("the template as published does not pass", () => {
  const problems = run(fs.readFileSync(path.join(root, "TEMPLATE.md"), "utf8"));
  for (const label of ["builder", "project", "repository", "ux session", "report issue", "ci on testnet", "ci read-only on mainnet"]) {
    assert.ok(problems.some((p) => p.includes(`"${label}"`)), label);
  }
});

test("only the author's own file may change", () => {
  assert.ok(run(good, [{ status: "A", path: "submissions/someone-else.md" }]).length > 0);
  assert.ok(run(good, [...add, { status: "M", path: "README.md" }]).length > 0);
  assert.ok(run(good, [...add, { status: "M", path: "scripts/check-submission.mjs" }]).length > 0);
  assert.ok(run(undefined, [{ status: "D", path: "submissions/andi-dev.md" }]).length > 0);
  assert.ok(run(undefined, []).length > 0);
  assert.deepEqual(run(good, [{ status: "M", path: "submissions/Andi-Dev.md" }]), [], "GitHub logins are case-insensitive");
});

test("the repository and the CI runs are on the author's own account", () => {
  assert.ok(run(good.replace("github.com/andi-dev/weather-agent\n", "github.com/someone/weather-agent\n")).length > 0);
  assert.ok(run(good.replace("andi-dev/weather-agent/pull/2", "other/repo/pull/2")).length > 0);
  assert.ok(run(good.replace("actions/runs/123456", "pull/3")).length > 0, "mainnet CI must be an Actions run");
  assert.ok(run(good.replace("wasit-labs/wasit/issues/120", "andi-dev/weather-agent/issues/1")).length > 0);
  assert.ok(run(good.replace("- Builder: @andi-dev", "- Builder: @someone")).length > 0);
});

test("anything shaped like a key is refused", () => {
  const secret = "S" + "A".repeat(55);
  assert.ok(run(good + `\n${secret}\n`).some((p) => p.includes("secret key")));
  assert.ok(run(good + `\n${"ab".repeat(32)}\n`).some((p) => p.includes("64-character")));
});

test("the paid run: all four links, on the builder's own report issue, or none", () => {
  const tx = "https://stellar.expert/explorer/public/tx/" + "e8".repeat(32);
  const paid = good
    .replace("- Agreement comment: ", "- Agreement comment: https://github.com/wasit-labs/wasit/issues/120#issuecomment-1")
    .replace("- Transaction: ", `- Transaction: ${tx}`)
    .replace("- UX session of the paid run: ", "- UX session of the paid run: https://youtu.be/xyz")
    .replace("- Results comment: ", "- Results comment: https://github.com/wasit-labs/wasit/issues/120#issuecomment-2");
  assert.deepEqual(run(paid, [{ status: "M", path: "submissions/andi-dev.md" }]), [], "a transaction link is not a key");
  assert.ok(run(paid.replace("issues/120#issuecomment-1", "issues/999#issuecomment-1")).length > 0, "agreement on another issue");
  assert.ok(run(good.replace("- Transaction: ", `- Transaction: ${tx}`)).length > 0, "one paid link alone is not enough");
});

test("labels are read whatever their case", () => {
  assert.equal(parseFields("- REPOSITORY: https://x")["repository"], "https://x");
});
