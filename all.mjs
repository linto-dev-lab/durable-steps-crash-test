import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const trials = Number(process.argv[2] ?? 20);
const modes = ["restart", "save", "save+key"];
const points = ["charge", "issue", "mail"].flatMap((s) => [`${s}:done-not-saved`, `${s}:saved`]);
const dir = mkdtempSync(join(tmpdir(), "steps-"));
const rows = [];
for (const mode of modes) for (const point of points) {
  let duplicated = 0, missing = 0, changedOutside = 0, changedInside = 0, killed = 0;
  for (let i = 0; i < trials; i++) {
    const db = join(dir, `${mode}-${point.replace(":", "_")}-${i}.db`);
    const run = (c) => spawnSync(process.execPath, ["--no-warnings", "run.mjs", db, mode, c]);
    if (run(point).signal === "SIGKILL") killed++;
    const second = run("none");
    if (second.status !== 0) throw new Error(String(second.stderr));
    const d = new DatabaseSync(db);
    const n = Object.fromEntries(d.prepare("select step, count(*) c from effects group by step").all().map((r) => [r.step, r.c]));
    if (Object.values(n).some((c) => c > 1)) duplicated++;
    if (["charge", "issue", "mail"].some((s) => !n[s])) missing++;
    const distinct = (made) => d.prepare("select count(distinct number) c, count(*) n from receipts where made = ?").get(made);
    if (distinct("outside").c > 1) changedOutside++;
    if (distinct("inside").c > 1) changedInside++;
    d.close();
  }
  rows.push({ mode, point, trials, killed, duplicated, missing, changedOutside, changedInside });
}
console.log(JSON.stringify({ node: process.version, arch: process.arch, rows }, null, 1));
