// Tests de contrat « live » : appellent les vraies sources (quelques requêtes). Lancer à la demande :
//   npm run test:contract
import assert from "node:assert/strict";
import { test } from "node:test";
import { runChecks } from "../src/lib/anime/health.server";

test("les sources respectent les invariants attendus", async () => {
  const checks = await runChecks();
  for (const c of checks) console.log(`${c.ok ? "✔" : "✘"} ${c.label} (${c.ms} ms) : ${c.detail}`);
  const failed = checks.filter((c) => !c.ok).map((c) => `${c.label} : ${c.detail}`);
  assert.deepEqual(failed, [], "invariants rompus");
});
