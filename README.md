# Tamp

A SWE excellency platform providing fundamental knowledge improvement, system design practice, AI powered interview, and a comprehensive roadmap/learning navigation/grading/reinforcement system.

> **Status:** build `sim-ui-c32`, curriculum 1.37.0 (31 December 2026). It adds beginner lessons and practice sheets for starting a system design interview, tracing a request and estimating load, six new estimation questions, safer restoring of older backups, and a collapsible sidebar.
> This repository holds the source code, curriculum, contracts and tests for that build.

> **All rights reserved.** This code is public to view, but it is not open source. You may not use, copy, modify or share it. See [LICENSE](LICENSE).

## What it is

Tamp is a single-user app for learning software engineering and preparing for SWE II, SWE III and senior interviews. It connects studying a topic, practicing it, getting graded and finding out what to work on next.

One rule shapes the whole app: reading, guided work and unverified code runs are never presented as mastery.

## What it does

| Area | What you get |
|---|---|
| **Today** | A daily plan that fits your study time, reviews that are due, and suggested next topics |
| **Roadmap** | All 99 topics and how they build on each other |
| **Learn** | Foundations, data structures, algorithms, engineering, systems and system design, with lessons, reference sheets, external links and knowledge checks |
| **Practice** | Guided and timed coding exercises in Java, C and C++, with AI grading when you ask for it. After a guided submission, most exercises offer a worked solution |
| **System design interviews** | Two seven-stage sessions, one guided and one independent, with clarifying questions, changing requirements, automatic checks and an optional AI review |
| **Progress** | Evidence by skill, plus coding and design review history |
| **Weaknesses** | Problems found by grading, with what to study and, for many coding problems, an exercise or drill to try next |
| **Settings** | Study time, interview timing, backup and restore |

## Curriculum

| Content | Count |
|---|---:|
| Topics | 99 |
| Learning cards | 333 |
| Sheets | 218 |
| Knowledge checks | 707 |
| Guided coding exercises | 113 |
| Timed coding questions | 5 |
| System design sessions | 2 |
| External resource links | 350 |
| External practice problems (title and link only) | 458 |

## How it works

- **One page:** the app is a single self-contained HTML file of about 11.6 MB, in plain JavaScript with no framework. A small Python script builds it from the source modules and curriculum files.
- **Runs as a Claude artifact:** learner records are kept in the artifact's private database, separate from the page.
- **AI only on request:** AI is used to grade a submission, and only after you ask for it.
- **Checked grading:** the AI scores a design against a fixed rubric and must cite evidence from the submission. The app checks those citations and works out the verdict itself.
- **Guided and independent work stay separate:** a guided design session can reveal a weakness, but it can never count as independent evidence or clear one.

## Build and run

These steps are for the owner and anyone with written permission.

You need Python 3. There is nothing to install.

```bash
python3 build.py
```

This writes `build-out/index.html`. For this build its SHA-256 is `06e9a91da898591ccf3cb0b9fd4b96cf4ef023366b65c01c62e8ea244ac7dcbb`.

Open the file in a browser, go to **Content management** and install the bundled content first. Opened locally, the app forgets everything when you close or reload the page, and AI grading is unavailable. Saved records and AI grading need the Claude artifact runtime.

## Repository layout

| Path | Contents |
|---|---|
| `src/` | Application modules and the HTML template |
| `content/` | Curriculum, topic trees, vocabularies, rubrics and design sessions, including the older versions the app still supports |
| `contracts/` | The rules for records, grading and progression |
| `templates/` | The instructions given to the AI design grader, with an example request |
| `tests/` | Targeted browser tests, using simulated storage and AI replies |
| `build.py` | Combines everything into one HTML file |

The answer keys and grading rubrics are in this repository, so reading `content/` will spoil the exercises.

The tests are Node scripts. They need Playwright, and some expect Chrome at `/usr/bin/google-chrome`. For example, after building:

```bash
export OUT=/tmp/tamp-tests LOGS=/tmp/tamp-tests
mkdir -p $OUT && cp tests/fixtures/c30/f29.json $OUT/
git worktree add /tmp/tamp-c30r2 867a24a && python3 /tmp/tamp-c30r2/build.py
TAMP_DIST=/tmp/tamp-c30r2/build-out/index.html ./run31.sh dump
export TAMP_DIST=$PWD/build-out/index.html
./run31r1.sh mk && ./run31r1.sh "new cut bad rev"
```

The first part makes test stores with the previous build. `run31.sh` has more parts, listed at the top of `tests/c31.js`.

Tests named after an earlier build were written for that build and may not pass on this one.

## Known limitations

- **Design grading is provisional.** It has not been calibrated, and its explanations can contain mistakes. It is not a hiring judgment or a measure of interview readiness.
- The app cannot run code. You run it elsewhere and enter the test results.
- Coding weaknesses cannot be fully cleared yet. The current exercises count as practice only, because the app cannot confirm that they were unseen.
- System design practice is limited to two sessions, with pre-written interviewer answers.
- It is meant for one person, on one device, in one tab. Other setups are untested.

## Possible next steps

The order is not decided.

- More learning design improvements and curriculum
- Better grading accuracy, and calibration
- More system design content and scenarios, including low-level design
- SQL and Kafka; containers, build tools and CI/CD; Python and AI/ML
- An end-to-end project and repository exercises
- Behavioral and company-specific interview preparation

## License

Copyright (c) 2026 david088. All rights reserved. No permission is given to use, copy, modify, distribute or train AI models on anything in this repository. See [LICENSE](LICENSE) for the full terms.
