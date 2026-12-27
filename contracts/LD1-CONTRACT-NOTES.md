# LD increment 1: two contract notes

27 December 2026. **Approved by QA with three corrections, included below. In use since build `sim-ld1-c22`.**

These notes clarify contract 1.3.0. They change no schema, vocabulary, rubric, record or grading version, and `CONTRACT.md` is not edited.

## LD-INT-1: "unseen" for coding

*Clarifies: "two distinct, unseen, unaided self-reported passes" (contract 9.1, item 4).*

1. **Canonical exercise ID** means `questionRef.itemId`, without the version.
2. A graded coding attempt is **seen** if any *other* attempt with the same canonical exercise ID has `startedAt <= submission.submittedAt`. Version, mode and status do not matter. Times are compared as instants, and equal times count.
3. It is **unseen** only if the history was read completely and authoritatively and contains no such attempt.
4. Otherwise it is **unknown**, and unseen qualification is not granted. It is unknown when:
   - any list needed for the check is unreadable, partial or served from cache;
   - this attempt is missing from the history or appears twice;
   - an attempt has no exercise ID, or an attempt at this exercise has no valid start time;
   - the submission time is not a real calendar time (30 February, for example), or is earlier than the attempt's start;
   - a review, weakness entry, submission or draft points to an attempt that no longer exists, for this exercise or for an unidentified one (including an empty exercise ID);
   - attempts are known to have been deleted and this exercise already existed then. A distinct exercise introduced afterwards is not affected.
5. If exposure is certain, the result is *seen*, even when other parts of the history are unknown.
6. **Interrupted recovery** applies the same rule to the stored submission time. An attempt started after that submission does not count. An earlier one restored from a backup does.
7. **Finalized evidence is never recalculated.** The rule applies only when a review's result is first applied to the weakness records.
8. Design sessions keep their own existing rule.

## LD-INT-2: showing a worked coding solution

*Clarifies: private data is "never shown in `timed` or `mock`" (contract 2.1).*

1. A solution may be shown only for a saved **learn** or **guided** submission, after the attempt is submitted or graded.
2. It is hidden if the canonical exercise is **reserved**, or if **any installed version** of it allows `timed` or `mock`. This holds whichever version was attempted, and whether the timed version is older or newer.
3. If the installed versions cannot be read completely, it is hidden.
4. The text comes only from the exact attempted version, matched by version number and content hash. If that is unavailable, the app says so and never substitutes another version.
5. Opening a solution writes no record. For later decisions, every submission that could have shown one counts as having shown it.
6. **Before any exercise is promoted to timed or mock use, including a substitute, actual exposure is checked again.** An exposed or uncertain exercise is not promoted.
7. **Backups stay complete.** Solutions are not removed from exports.
8. **This is ordinary UI protection, not secrecy.** Solutions can be read by inspecting the app file, installed content, exports or the public source repository.

## Regression cases

Both rules are in `src/integrity.js`, which the build includes. `tests/ldint.js` checks the rules alone (40/40). `tests/c21a.js` checks them inside the app with simulated storage: part a for exposure (A1 to A19), part b for solutions (B1 to B13).

| Requested case | Test |
|---|---|
| Equal timestamps | E05 to E08; app A5, A7 |
| Incomplete history | E10 to E18e, E22; app A8 to A11, A13 |
| Interrupted recovery | E20 to E24; app A13 to A17 |
| Historical guided version of a timed-enabled exercise | S04, S05, S06; app B9, B10 |
| QA's three counterexamples | E18, E18c, E18d; app A2, A8, A10 |
| Finalized evidence preserved | E24; app A15, A18 |

## QA decisions

| Question | Decision |
|---|---|
| **Q1. December cleanup** | Uncertainty applies only to exercises the deletion could have affected. Distinct exercises introduced afterwards may qualify with complete history. Nothing is restored |
| **Q2. Recovery** | A temporary read failure delays finalization, and recovery can safely try again. Lasting uncertainty prevents unseen qualification |
| **Q3. Wording** | New entries say *"Prior exposure could not be verified."* Existing records keep their text |

**Effect of Q1.** All 107 current coding exercises existed before the deletion, so none of them can count as unseen. In the app, "introduced afterwards" is a short fixed list of exercise IDs. It is empty now, and QA confirms each entry. An exercise that is not listed is treated as affected.

**Effect of Q3.** This is one wording change where weakness results are recorded (`src/core.js`). What counts does not change.

**Effect of Q2.** If the history can't be read after a review is saved, nothing is counted. Reloading, or pressing "Finish the saved review", completes it without another AI request.

## Observation, no change proposed

If saving is interrupted partway through a review's weakness updates, recovery sees that the review was already applied and skips the rest. This is existing behavior. It can lose an update, but it cannot grant unseen credit wrongly.
