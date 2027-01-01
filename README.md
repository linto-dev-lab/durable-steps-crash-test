# Durable steps crash test

What happens to work that was already done when a multi-step job is killed and started again?

A job has four steps: charge, make a number, issue, mail. Each attempt is its own process. It is killed with
`SIGKILL` at one chosen point, then started once more and allowed to finish. The outside service is a table that records
every call it acted on.

| Mode | How the second attempt works |
| --- | --- |
| `restart` | Runs everything again |
| `save` | Saves each step's result. On restart it reads the code from the top and returns saved results instead of running those steps |
| `save+key` | Same as `save`, and every outside call carries a fixed operation key that the service checks |

Kill points, for each of charge, issue and mail: after the call but before the result is saved, and after it is saved.

## Criteria, written before the run

- A mode "prevents duplicates" only if no trial at any of the 6 points acted twice on the same step
- A trial counts only if the first process really died by `SIGKILL`, and every step must have acted at least once
- The result is used only if all machines give the same counts

## Run

`node all.mjs 20` (Node.js 24 or later, no packages). On GitHub: the `measure` workflow, started by hand.

## What this does not show

- It is a small model written for this test, not any product's engine
- One kill and one restart per trial; no concurrent attempts and no lost disk
- The step result and the service's table share one SQLite file for convenience. The model never writes both in one transaction

## Results

[`results/53090485828/SUMMARY.md`](results/53090485828/SUMMARY.md), from [this run](https://github.com/linto-dev-lab/durable-steps-crash-test/actions/runs/53090485828):
6 machines (x64 and arm64), 120 kills per condition, and the counts were the same on every machine.

- `restart` repeated finished work at all 6 kill points
- `save` repeated work only when the process died after the call and before the result was saved
- `save+key` repeated nothing, because the service turned the second call away
- A number made outside a step changed after the restart in every mode. A saved number did not
