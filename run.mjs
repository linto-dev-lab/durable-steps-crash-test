// One process = one attempt at the whole job. Killed processes lose their memory.
// usage: node run.mjs <db> <mode> <crashPoint|none>
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

const [dbPath, mode, crashAt] = process.argv.slice(2);
const db = new DatabaseSync(dbPath);
db.exec(`
  create table if not exists journal (key text primary key, result text);
  create table if not exists effects (step text, op_key text);   -- what the outside service did
  create table if not exists refused (step text, op_key text);   -- duplicates it turned away
  create table if not exists receipts (made text, number text);  -- receipt number seen by each run
`);

const crash = (point) => { if (point === crashAt) process.kill(process.pid, "SIGKILL"); };

// The outside service. It only recognises a repeat when the caller sends an operation key.
function callService(step, opKey) {
  if (opKey && db.prepare("select 1 from effects where op_key = ?").get(opKey)) {
    db.prepare("insert into refused values (?, ?)").run(step, opKey);
    return;
  }
  db.prepare("insert into effects values (?, ?)").run(step, opKey ?? null);
}

const seen = new Map();
function step(name, fn) {
  const count = (seen.get(name) ?? 0) + 1;
  seen.set(name, count);
  const key = `${createHash("sha256").update(name).digest("hex").slice(0, 12)}-${count}`;
  if (mode !== "restart") {
    const saved = db.prepare("select result from journal where key = ?").get(key);
    if (saved) return JSON.parse(saved.result);
  }
  const result = fn();
  crash(`${name}:done-not-saved`);
  if (mode !== "restart") db.prepare("insert into journal values (?, ?)").run(key, JSON.stringify(result ?? null));
  crash(`${name}:saved`);
  return result;
}

const number = () => String(Math.floor(Math.random() * 1e9)).padStart(9, "0");
const opKey = (name) => (mode === "save+key" ? `application-1:${name}` : undefined);

// The job. Plain code outside a step runs again on every attempt.
const outside = number();
db.prepare("insert into receipts values ('outside', ?)").run(outside);
step("charge", () => { callService("charge", opKey("charge")); });
const inside = step("number", () => number());
db.prepare("insert into receipts values ('inside', ?)").run(inside);
step("issue", () => { callService("issue", opKey("issue")); });
step("mail", () => { callService("mail", opKey("mail")); });
