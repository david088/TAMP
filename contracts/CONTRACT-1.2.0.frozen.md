# Interface Contract v1.2.0 (frozen)

Interview simulator. Owner: Claude (builder). Frozen 2026-12-19 after Phase 0 approval and one QA review. Requirement IDs refer to Master Spec v2.2.

**Version:** 1.2.0, a minor release (adopts the QA-approved Option B knowledge-check record family, 2026-12-18). 1.0.0 and 1.1.0 payloads, rubrics, samples, records and backups stay valid. Changes in 1.1.0 are marked **[1.1.0]** and listed in §9.1; changes in 1.2.0 are marked **[1.2.0]** and listed in §9.2.

**Change control:** changes follow §9. This version applies the six QA corrections (C1 to C6, marked inline) and records the requested AI model tier when the actual model is not reported.

## 1. Conventions

- UTF-8 JSON. No comments, no trailing commas.
- Ids: `^[a-z0-9][a-z0-9._-]{2,63}$` unless a section defines a pattern. Released ids are never reused for different content.
- Times: ISO 8601 UTC (`2026-12-19T04:44:00Z`). Dates: `YYYY-MM-DD`.
- `contentHash`: `sha256:` + lowercase hex of the canonical JSON of the hashed object (keys sorted at every level, no whitespace).
- Every top-level document has `schemaVersion: 1`.
- Unknown fields are **rejected** in packs and rubrics and **preserved** in stored records.
- Imported text is data. It is never executed and never treated as instructions to the AI [Q-09].
- Stored records are immutable snapshots once finalized. Code must copy a record before changing it (Phase 0 finding: store reads are frozen).

## 2. Content pack (QA produces, app imports)

```json
{
  "schemaVersion": 1,
  "packId": "starter-java",
  "packVersion": "0.1.0",
  "title": "Starter Java drills",
  "createdAt": "2026-12-20T00:00:00Z",
  "author": {"kind": "ai", "id": "chatgpt-qa"},
  "visibility": "shareable",
  "items": []
}
```

- `packVersion` is semver. Re-importing an identical pack version is a no-op. The same `packVersion` with any different item is rejected as a conflict.
- `visibility`: `shareable` or `private`. `personal-interview` items are only allowed in `private` packs [Q-08].

### 2.1 Item: common fields

| Field | Type | Required | Rule |
|---|---|---|---|
| `id` | string | yes | Stable across versions of the same question |
| `itemVersion` | integer ≥ 1 | yes | **C2.** Increment on any change to prompt, options, private data, tests, rubric link or verification. Never reused |
| `type` | enum | yes | `coding`, `mcq`, `short-answer`, `debugging`, `sql`, `design`, `ood`, `behavioral`, `ai-assisted`, `foundation` |
| `title` | string | yes | Own words; for canonical links, the public problem name only |
| `skills` | string[] | yes | 1 to 6 tags from the skill vocabulary (§2.6) |
| `difficulty` | enum | yes | `easy`, `medium`, `hard` |
| `roles`, `levels` | string[] | no | Default: all |
| `modes` | string[] | yes | Subset of `learn`, `guided`, `timed`, `mock` |
| `prompt` | string or null | yes | Own words. **Must be null** for canonical-link items (C6) |
| `source` | object | yes | §2.2 |
| `verification` | object | yes | §2.3 and §2.4 |
| `rubricId` | string or null | yes | Required for open-ended types; may be null for `mcq` and deterministic `sql` |
| `private` | object or null | yes | Answer keys, reference solutions, hidden tests. **May be null** for canonical-link items (C6). Never shown in `timed` or `mock`; sent to the AI only when the rubric sets `needsPrivate: true` |

### 2.2 `source`

```json
{"kind": "original", "url": null, "license": null, "attribution": null, "version": null, "checkedAt": "2026-12-20", "confidentiality": "none"}
```

- `kind`: `original`, `licensed`, `canonical-link`, `personal-interview`.
- `licensed` requires `license`, `attribution` and a pinned `version` [Q-03].
- `canonical-link` requires an `https://` `url` [Q-02].
- `personal-interview` requires `confidentiality` to be `generalized` or `permitted`. `restricted` is rejected on import [Q-08].

### 2.3 `verification`

```json
{
  "status": "verified",
  "scope": ["source", "execution"],
  "method": "java21 source-launcher harness",
  "reviewer": {"kind": "ai", "id": "chatgpt-qa", "humanReviewed": false},
  "evidence": [
    {"kind": "run-log", "command": "java Harness.java", "runtime": "OpenJDK 21.0.5", "casesPassed": 12, "casesTotal": 12, "outputHash": "sha256:…", "checkedAt": "2026-12-20"}
  ]
}
```

- `status`: `draft`, `verified`, `flagged`. `draft` and `flagged` items carry no requirements beyond §2.1 and are excluded from `timed` and `mock` selection [Q-07].
- `scope` values: `source`, `execution`, `answer-review`, `rubric-fit`, `link-only`.
- Evidence kinds:
  - `run-log`: `command`, `runtime`, `casesPassed`, `casesTotal`, `outputHash`, `checkedAt`. For SQL, `runtime` names the engine and version.
  - `citation`: `url` (https), `section`, `checkedAt`.
  - `review`: `reviewer`, `summary`, `checkedAt` (answer or rubric-fit review).
- `reviewer.humanReviewed: true` only when a person reviewed the item. AI cross-checks are never labelled human.

### 2.4 Verification requirements by type (C5)

An item with `status: verified` must meet its row. Import rejects it otherwise.

| Type / source | Required scope | Required evidence | Required private data |
|---|---|---|---|
| `coding` original or licensed | `source`, `execution` | `run-log` with `casesPassed == casesTotal`, `casesTotal ≥ 10` unless `verification.method` states why fewer apply | `referenceSolution`, `tests` |
| `coding` or `debugging` canonical-link (C6) | `source`, `link-only` | none beyond a checked `url` | none |
| `debugging` original or licensed | `source`, `execution` | `run-log` showing the bug reproduces (`expectFail`) and the fix passes | `buggyCode`, `fixedCode`, `tests` |
| `sql` | `source`, `execution` | `run-log` against `fixtures` | `expectedRows` |
| `mcq` | `source`, `answer-review` | ≥1 `citation`, ≥1 `review` | `answerIndex`, `rationale` |
| `short-answer` | `source`, `answer-review` | ≥1 `citation`, ≥1 `review` | `acceptedPoints` (≥1) |
| `foundation` | `source`, `answer-review` | ≥1 `citation`, ≥1 `review` | none (`body`, `citations` public) |
| `design`, `ood`, `behavioral` | `source`, `rubric-fit` | ≥1 `review` | `strongAnswerOutline` |
| `ai-assisted` | `source`, `execution`, `rubric-fit` | `run-log` of the provided starter tests, ≥1 `review` | `starterRepo` or `starterCode`, `tests` |

Link-only items are labelled "judge-dependent correctness" in the UI and are never treated as execution-verified.

### 2.5 Type-specific public fields

| Type | Fields |
|---|---|
| `coding`, `debugging` | `language` (`java`), `starterCode` (string or null); canonical-link: `canonical` (`{"site": "leetcode", "slug": "two-sum"}`) |
| `mcq` | `options` (2 to 6 strings) |
| `sql` | `fixtures` (schema and rows) |
| `design`, `ood`, `behavioral`, `ai-assisted` | `followUps` (prewritten strings) |
| `foundation` | `body`, `citations` (≥1) |

### 2.6 Skill and cause vocabularies (C4)

A small file, `vocab.json`, versioned like a pack:

```json
{"schemaVersion": 1, "vocabVersion": "1.0.0", "skills": ["hash-map", "sliding-window", "…"], "causes": ["missed-edge-case", "wrong-complexity", "incorrect-algorithm", "unclear-communication", "no-testing", "unverified-ai-output", "time-overrun", "missing-tradeoff", "vague-ownership", "no-metrics"]}
```

Item skills, rubric criterion skills and AI-proposed weaknesses must use these values.

**[1.2.0] Vocabulary 1.1.0** is additive: 39 skills (the 12 of 1.0.0 first, in the same order, then 27 more) and the same 15 causes, unchanged. Vocabularies are stored by version and never overwritten, so vocab 1.0.0 stays installed. A pack that uses a 1.1.0-only skill is rejected under 1.0.0 (verified: 28 errors for the foundations pack). Side effect: the AI grading prompt lists the installed vocabulary's skills, so new gradings may now propose any of the 39 skills. No rubric, cap, threshold or grading rule changed.

## 3. Rubric file (`rubrics.json`, QA owns content per G-01)

```json
{
  "schemaVersion": 1,
  "rubricId": "coding-mid-java",
  "rubricVersion": 1,
  "round": "coding",
  "roles": ["backend"],
  "levels": ["mid"],
  "needsPrivate": false,
  "criteria": [
    {"id": "correctness", "name": "Correctness", "weight": 0.35, "required": true,
     "applicability": "always", "skills": ["hash-map"],
     "evidenceKinds": ["code-lines", "run-log", "quote"],
     "anchors": {"1": "…", "2": "…", "3": "…", "4": "…"}}
  ],
  "caps": [
    {"id": "critical-correctness-failure", "when": "criterion:correctness<=1", "maxVerdict": "NO_HIRE"},
    {"id": "execution-absent", "when": "execution:absent", "maxVerdict": "LEAN_HIRE"},
    {"id": "execution-failed", "when": "execution:failed", "maxVerdict": "LEAN_NO_HIRE"}
  ],
  "verdictMapping": {
    "method": "weighted-mean-v1",
    "minAssessedWeight": 0.6,
    "thresholds": [
      {"min": 3.5, "verdict": "STRONG_HIRE"},
      {"min": 3.0, "verdict": "HIRE"},
      {"min": 2.5, "verdict": "LEAN_HIRE"},
      {"min": 2.0, "verdict": "LEAN_NO_HIRE"},
      {"min": 0, "verdict": "NO_HIRE"}
    ]
  },
  "fixtures": []
}
```

- `rubricVersion` is an integer ≥ 1. Any change, including fixtures, needs a new version (C2).
- Weights sum to 1.0 (±0.001). Anchors 1 to 4 are required for every criterion [G-06].
- `applicability` (C4): `always`, `if-code-submitted`, `if-execution-recorded`, `if-ai-assist-allowed`. The app decides applicability from the attempt; the AI cannot.
- `caps.when` grammar (closed set): `criterion:<id><=<n>`, `criterion:<id>=not_demonstrated`, `execution:absent`, `execution:failed`, `execution:self-reported`, and **[1.1.0]** `execution:partial`. `execution:partial` matches if and only if `submission.execution.result` is `partial`, whatever the provenance. In fixtures the equivalent is `applicable.executionResult === "partial"`. A cap matches only if the pinned rubric declares it, so a rubric version without the literal never applies it. Any other expression is rejected on import; a 1.0.0 parser rejects the new literal.
- The app computes the verdict. The AI never returns one [G-07].

### 3.1 Verdict function `weighted-mean-v1`

1. Mark criteria whose `applicability` is false for this attempt as `not_applicable` (app decides).
2. Include `assessed` (its score) and `not_demonstrated` (scores 1). Exclude `not_assessed` and `not_applicable` [G-04].
3. If a `required` applicable criterion is `not_assessed`, or the included weight is below `minAssessedWeight`, the verdict is `INSUFFICIENT_EVIDENCE`.
4. Weighted mean over included criteria, re-normalized by included weight. Map with `thresholds`, first `min` met in listed order.
5. Apply every matching cap, after the threshold mapping. The lowest `maxVerdict` wins. `INSUFFICIENT_EVIDENCE` (step 3) takes precedence over caps. All thresholds are unchanged.
6. The result is stored with `provisional: true` until calibration status changes [G-08].

### 3.2 Fixtures

`{"id", "applicable": {"codeSubmitted": true, "execution": "verified|self-reported|absent", "executionResult": "passed|failed|partial|unknown"}, "criteria": [...], "expectVerdict" | "expectError": true}`. QA supplies:
- threshold boundaries
- a missing required criterion
- each cap
- absent execution, self-reported execution and failed execution
- an applicability mismatch
- malformed results

On rubric import the app runs every fixture, and any failure rejects the rubric.

### 3.3 Preservation (C2)

- Items are stored by `id` + `itemVersion`, and rubrics by `rubricId` + `rubricVersion`. Importing a newer version never deletes or overwrites an older one that any attempt or review references.
- A newer version only changes what new attempts use.
- A rubric or item version that something references can be retired from selection, but not removed.

## 4. Attempts, submissions and grading (C1, C3)

### 4.1 Ids

| Record | Id | Created |
|---|---|---|
| Attempt | `att-` + 26-char ULID (lowercase) | Once, when the owner starts a question. Saved before the first keystroke; stable through reloads and drafts |
| Submission | `{attemptId}-s{n}` (n = 1, 2, …) | Each press of Submit with changed content |
| Submission key | `sha256(attemptId + contentHash(answer, code, execution))` | Duplicate Submit with the same key returns the existing submission and writes nothing |
| Grading job | `{submissionId}-g-{rubricId}-v{rubricVersion}` | Deterministic. Every retry of the same submission and rubric version reuses this id |
| Review | `{submissionId}-r-{rubricId}-v{rubricVersion}-{k}` | k = 1 for the first finalized review; k > 1 only for a dispute correction or re-grade, with `supersedes` |

- **Idempotent retries:** a grading job has `status`: `pending`, `invalid`, `failed`, `final`. Retries append to `tries[]`, recording time, `modelRequested`, `modelReported`, outcome and error code. They never create a second job or review. Once `final`, further grading requests for that job are refused.
- Concurrent submits are de-duplicated by submission key. The in-memory lock is taken before any await (Phase 0 fix).

### 4.2 Attempt record

```json
{
  "id": "att-01jfq3k8x2m9v7c4b6n1p0r5t8",
  "schemaVersion": 1,
  "questionRef": {"itemId": "java-two-sum-001", "itemVersion": 1, "packId": "starter-java", "packVersion": "0.1.0", "contentHash": "sha256:…"},
  "rubricRef": {"rubricId": "coding-mid-java", "rubricVersion": 1},
  "mode": "timed",
  "aids": {"hints": false, "aiAssist": false, "externalDocs": false},
  "spokenMode": "text-only",
  "startedAt": "…",
  "status": "in_progress"
}
```

`status`: `in_progress`, `submitted`, `graded`, `abandoned`. The `questionRef` and `rubricRef` pins never change after the attempt starts (C2).

### 4.3 Submission record and execution evidence (C3)

```json
{
  "id": "att-…-s1",
  "attemptId": "att-…",
  "submissionKey": "sha256:…",
  "answer": "…",
  "code": "…",
  "execution": {"provenance": "self-reported", "result": "passed", "where": "LeetCode", "log": "Accepted 63/63", "recordedAt": "…"},
  "durationSec": 1520,
  "submittedAt": "…"
}
```

`execution.provenance` is one of:

| Value | Meaning | Allowed when |
|---|---|---|
| `verified` | Run by a verified harness with a recorded `run-log` (command, runtime, outputHash) | Only from an imported verification record or a future approved runner. **The owner cannot select it in v1** |
| `self-reported` | The owner ran it (IDE, online judge) and reports the result; optional pasted `log` | Default whenever the owner records a run |
| `absent` | No run recorded | Default; `result` must be `unknown` |

- `result`: `passed`, `failed`, `partial`, `unknown`.
- The app never infers execution from code [G-05].
- **[1.1.0] How the app records `result` for a new self-reported run.** The owner enters the tests planned, passed and failed; `unrun = planned − passed − failed`. The app classifies when the run is recorded, before any grading:
  - any known failed test: `failed`, even if the suite stopped early (a known failure takes precedence);
  - otherwise some tests not run: `partial` (an incomplete run with no known failure);
  - otherwise all planned tests passed: `passed`.
  Impossible counts (passed plus failed above planned, planned below 1, or nothing run) are rejected; "nothing run" means choose `absent`. `absent` and `unknown` behave as before. The rubric cannot infer a failed test from a `partial` flag or from free text in `log`. The counts are not new submission fields: the app writes one labelled line at the start of `log`, for example `[counts: planned 10, passed 4, failed 0, not run 6 -> partial]`, followed by the owner's pasted output. Existing records are never reclassified.
- Self-reported and verified results are counted separately in progress views [R-04].

### 4.4 Knowledge-check results **[1.2.0]**

Knowledge checks are `mcq` items (§2.5) answered with a fixed key and no AI call. Each answer is one record of kind `checks`, id = an attempt-style id (§4.1) **generated and stored before the question is shown** (a pointer draft `chkp-{itemId}` holds it, so a reload shows the same attempt and the same option order).

```json
{"id": "att-…", "schemaVersion": 1,
 "questionRef": {"itemId": "check-stack-01", "itemVersion": 1, "packId": "java-recall", "packVersion": "1.0.0", "contentHash": "sha256:…"},
 "shuffle": "fnv1a-mulberry32-v1", "order": [2, 0, 3, 1], "displayIndex": 1, "selectedIndex": 0,
 "correct": true, "submittedAt": "…Z"}
```

Rules:
- **Deterministic shuffle (pinned).** `order` is the permutation of original option indices produced from the id by FNV-1a (32-bit) seeding mulberry32, then Fisher-Yates. The record stores `order`, so a display is reproducible even if the algorithm is ever replaced; a different algorithm needs a new `shuffle` value.
- `order` must be a permutation of `0..n-1` for the pinned item; `order[displayIndex] === selectedIndex`; `correct` must equal `selectedIndex === private.answerIndex`; `contentHash` pins the exact item text. The record contains no answer key or rationale.
- **Idempotency.** One result per id. The same answer again returns the stored record unchanged; a different answer for an answered id is refused; "Try again" uses a fresh id.
- **Learning only.** A check never creates or changes a weakness, review, clearance, mastery statistic or grading job, and is not routed through grading. A missed check yields a recommendation (§4.5) only.
- Guided practice (§4.5) is never counted as an independent attempt.

### 4.5 Foundations tree, recommendations and guided mode **[1.2.0]**

- **Tree asset** `foundations-tree.json` is bundled with the app, versioned (`treeVersion`) and validated at load. It is not an item and not a pack. Node fields: `id, title, group, order, prereqs, skills, resources, cheatSheetId, checkIds, drillIds`. Groups: `dsa-core`, `swe`, `ai-backend`, `stretch`. Validation rejects unknown fields, duplicate ids or orders, unknown groups or skills, unresolved references and prerequisite cycles. `prereqs` are suggestions, never locks.
- **Recommendations** are computed, not stored, at most 3, each with a one-line reason and target. Order: active weakness at normal priority; latest check wrong (cites its item id); provisionally improving weakness (reduced priority); next unfinished topic in tree order; stretch topic only when nothing else is pending. Draft, flagged and uninstalled items are never offered. Limitation: the stretch cap has no time data to measure, so it is approximated by the order above.
- **Guided mode.** A guided attempt on an existing starter item records `aids.hints = true`, so it is aided and cannot count as unaided. Rubric, caps and grading are unchanged.
- Canonical-link and `mcq` items are excluded from the timed and mock flows (the app's practice pool is `coding` items that are not link-only).

## 5. AI grading exchange (C4)

### 5.1 Request packet

The app builds this per grading job:
- question (own-words prompt, or canonical title and URL)
- type, role, level, aids
- applicable criteria (id, name, anchors, evidence kinds)
- submission answer and code with line numbers
- execution evidence with its provenance
- up to 3 weakness summaries
- the allowed skill and cause vocabularies

It does not include thresholds, caps or private data unless `needsPrivate` is set. The requested tier (`quick`, `default` or `complex`) is chosen by the app.

### 5.2 Response

```json
{
  "criteria": [
    {"id": "correctness", "status": "assessed", "score": 3, "rationale": "Handles the main case and duplicates.",
     "evidence": [{"kind": "code-lines", "start": 4, "end": 7, "excerpt": "if (seen.containsKey(target - x))"}],
     "confidence": "medium"},
    {"id": "testing", "status": "not_demonstrated", "score": null, "rationale": "Asked to test; gave no cases.",
     "evidence": [{"kind": "absence", "expected": "edge-case tests", "promptRef": "follow-up-2"}],
     "confidence": "high"}
  ],
  "strengths": ["…"],
  "weaknesses": [{"skill": "hash-map", "cause": "missed-edge-case", "severity": 2, "criterionId": "testing", "evidenceIndex": 0}],
  "highestRisk": "…",
  "nextDrill": "…"
}
```

The app rejects the whole response if any rule fails. The job is then marked `invalid`, the submission is untouched, and a retry is allowed.

**Coverage**
- Every applicable criterion appears exactly once. No unknown ids.
- Criteria the app marked not applicable may be omitted. If they are returned, they must be `not_applicable`.

**Status and score**
- `status` is one of `assessed`, `not_demonstrated`, `not_assessed`, `not_applicable`.
- `score` is an integer 1 to 4 for `assessed` and null for every other status.
- The AI may not mark an applicable criterion `not_applicable`.
- `rationale` is required for every status: 1 to 300 characters.
- `confidence` is one of `low`, `medium`, `high`.

**Evidence**
- `assessed` needs ≥1 evidence entry whose `kind` is in the criterion's `evidenceKinds`.
- `quote`: 8 to 300 characters, an exact substring of the answer after whitespace normalization.
- `code-lines`: `1 ≤ start ≤ end ≤` the code's line count. `excerpt` must appear within those lines.
- `run-log`: allowed only if execution provenance is not `absent`. `excerpt` must be a substring of the recorded log. Self-reported logs keep the label `self-reported`.
- `absence`: allowed only for `not_demonstrated`. Needs `expected`, and `promptRef` must be `prompt` or an id from `followUps`.
- `not_assessed` needs no evidence. Its rationale states why there was no opportunity.

**Weaknesses**
- At most 5 entries.
- `skill` and `cause` must come from the vocabularies.
- `severity` is 1 to 3.
- `criterionId` must name a criterion that is `assessed` with score ≤ 2, or is `not_demonstrated`.
- `evidenceIndex` must point to an existing evidence entry of that criterion.
- The app queues at most 2 per finalized review, by severity then evidence [R-01].

**Other fields**
- At most 5 strengths.
- `highestRisk` and `nextDrill` are 1 to 300 characters.
- Any `verdict` field is ignored.

### 5.3 Model recording

Every grading try, review and AI-call log stores:
- `modelRequested`: `{"tier": "default"}`, or `{"tier": "…", "model": "…"}` if the owner named a model.
- `modelReported`: the platform-reported model id, or **null when not reported**.

Phase 0 observed null. Reports and the UI then show the requested tier ("tier: default; model not reported").

## 6. Private records store

Path: `data/users/{uid}/k/{kind}/{id}`, one document per record.

| Kind | Id | Contents |
|---|---|---|
| `settings` | `current` | availability (null until confirmed) [P-01], jobSearchMode, budgets, stretchCap |
| `items` | `{itemId}@v{itemVersion}` | Imported item snapshots (C2) |
| `rubrics` | `{rubricId}@v{rubricVersion}` | Imported rubric snapshots (C2) |
| `packs` | packId | installed versions, item refs, importedAt |
| `vocab` | `v{vocabVersion}` | vocabulary snapshots |
| `attempts` | attempt id (§4.1) | §4.2 |
| `submissions` | submission id | §4.3 |
| `grading` | grading job id | status, tries[], modelRequested, modelReported |
| `reviews` | review id | criteria results, verdict, provisional, calibrationStatus, rubricRef, mappingMethod, modelRequested, modelReported, disputed, supersedes |
| `weaknesses` | `wk-{skill}-{cause}` | merged item [R-01]: severity, status, dueDate, consecutivePasses, history[] (submission ids). **[1.1.0]** optional fields, absent on older records and ignorable by readers: `selfReportedPasses`, `improvement` (`none` or `provisional`), `verifiedClearance` (`pending` or null), `rehearsalPriority` (`normal` or `reduced`). See §9.1 |
| `drafts` | attempt id | text, code, savedAt. **[1.2.0]** also `chkp-{itemId}`: pointer to the pending check attempt id |
| `checks` | attempt-style id (§4.4) | **[1.2.0]** knowledge-check result |
| `aicalls` | `ai-{YYYY-MM}` | monthly aggregate: count, failures by code, by tier |
| `privateNotes` | own id | interview-derived notes, confidentiality [Q-08] |
| `meta`, `backups` | `app`, `migration-*`, `pre-*` | app version, migration state, pre-migration copies |

Capacity is 25,000 documents and 100 MB per artifact (Phase 0). Lists page through 50 at a time.

## 7. Backup file

```json
{"format": "interview-sim-backup", "schemaVersion": 1, "contractVersion": "1.2.0", "app": "sim-p2-r1", "exportedAt": "…", "includesPrivateNotes": false, "records": {"attempts": [], "reviews": []}}
```

**[1.2.0]** Backups include the `checks` family. A backup without it (1.0.0 or 1.1.0) restores under 1.2.0, and `checks` records are validated like any record (an id is required; unknown families are rejected).

Restore rules (verified in Phase 0). A backup exported under 1.0.0 or 1.1.0 restores under 1.2.0:
- Reject an unknown `format`, `schemaVersion`, kind, or missing ids.
- Skip identical records.
- Never overwrite an id whose content differs. Report it as a conflict instead.

## 8. Migration

- Back up first.
- Migrate record by record with a persisted progress mark.
- On resume, accept an already-written target record only if it validates and matches the transform.
- Stop writes on any conflict.
- Re-running a completed migration is a no-op.

All of the above was demonstrated with a real interrupted run in Phase 0 (P0-8b).

## 9. Change control

- **Patch** (1.0.x): clarifications, no validation change.
- **Minor** (1.x.0): new optional fields, kinds or enum values, so old packs stay valid.
- **Major** (x.0.0): anything that makes a previously valid payload invalid. Requires a migration plan and owner approval.

Packs, rubrics and vocab state the `schemaVersion` they target. QA reviews breaking changes once.

### 9.1 Changes in 1.1.0

1. **One new `caps.when` literal, `execution:partial`** (§3, §3.1 step 5). `schemaVersion` stays 1 and `weighted-mean-v1` is unchanged. The `partial` result already existed in the enum, and no submission field was added.
2. **Result classification rule at capture** (§4.3). A known failed test is recorded as `failed` even if the run stopped early; an incomplete run with no known failure is `partial`; a completed successful run is `passed`.
3. **Rubric `coding-mid-java` version 2** declares the new cap and carries 51 fixtures (the 41 of version 1, unchanged, plus 10). Rubric versions are never overwritten (C2): version 1 stays installed. New attempts pin the newest installed version; existing attempts, grading jobs and reviews keep their pin.
4. **Optional weakness fields for self-reported coding passes** (owner decision, 2026-12-18). These fields live on the app's weakness record and are not part of the rubric, item or AI exchange:
   - A coding pass with a self-reported run counts toward verified clearance never. Its run result must be `passed`.
   - Two distinct, unseen, unaided self-reported passes record **provisional improvement**: `improvement: provisional`, `verifiedClearance: pending`, `rehearsalPriority: reduced`, next review in 7 days. The item stays `active`, with no maintenance step and no `cleared` state, and it is not counted in mastery statistics.
   - A failure, or a recurrence of the same finding, resets these fields. Two verified passes (when verified execution exists) clear to maintenance as in 1.0.0.
   - Items that are not coding items follow the 1.0.0 rule.

Compatibility: every 1.0.0 sample, record and backup remains valid under 1.1.0. A 1.0.0 parser rejects rubric version 2, by design, and leaves installed rubrics intact.

### 9.2 Changes in 1.2.0

1. **New record family `checks`** (§4.4, §6, §7) and the `chkp-` pointer draft. No existing family or field changed.
2. **Vocabulary 1.1.0** (§2.6), additive.
3. **Foundations tree asset, recommendations and guided mode** (§4.5), all app-side. No change to item, pack, rubric or AI-exchange schemas: the supplied foundation, `mcq` and link-only items already validate under the 1.0.0 importer.
4. Rubric `coding-mid-java` v1 and v2 are untouched, and existing attempts, grading jobs, reviews and weaknesses keep their pins.

Compatibility: every 1.0.0 and 1.1.0 record, sample and backup remains valid under 1.2.0. A 1.1.0 build ignores nothing it can read, but it would reject a 1.2.0 backup because `checks` is an unknown kind for it.

## 10. Samples

`contract-samples.json` (unchanged from 1.0.0 and still valid under 1.2.0; `checks` and tree negative controls live in the test suite, `tests/unit2.js`, not in this file) has:
- valid examples of each record family: 3 packs (original coding, canonical-link-only, MCQ), a rubric, an attempt, a submission, a grading job, an AI response and a vocab file
- 23 invalid examples, each with the rejection reasons a reference validator produced

Its `checks` section maps each sample to C1 to C6.
