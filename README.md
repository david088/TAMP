# Tamp

A SWE excellency platform providing fundamental knowledge improvement, system design practice, AI powered interview, and a comprehensive roadmap/learning navigation/grading/reinforcement system.

> **Status:** build `sim-p4-c39`, curriculum 1.43.0 (2 January 2027). It adds 10 lessons, 16 practice and study sheets and 74 knowledge checks for the worked system design cases and low-level design, and revises 10 sheets. The 74 checks replace earlier ones. Answers to the earlier checks stay in the history and do not count for the new ones.
> This repository holds the source code, curriculum, contracts and tests for that build.

> **All rights reserved.** This code is public to view, but it is not open source. You may not use, copy, modify or share it. See [LICENSE](LICENSE).

## What it is

Tamp is a single-user app for learning software engineering and preparing for SWE II, SWE III and senior interviews. It connects studying a topic, practicing it, getting graded and finding out what to work on next.

One rule shapes the whole app: reading, guided work and unverified code runs are never presented as mastery.

## What it does

| Area | What you get |
|---|---|
| **Today** | A daily plan that fits your study time, reviews that are due, and suggested next topics |
| **Roadmap** | All 101 topics and how they build on each other |
| **Learn** | Foundations, data structures, algorithms, engineering, systems and system design, with lessons, reference sheets, external links and knowledge checks |
| **Practice** | Guided and timed coding exercises in Java, C and C++, with AI grading when you ask for it. After a guided submission, most exercises offer a worked solution |
| **System design interviews** | Two seven-stage sessions, one guided and one independent, with clarifying questions, changing requirements, automatic checks and an optional AI review |
| **Progress** | Evidence by skill, plus coding and design review history |
| **Weaknesses** | Problems found by grading, with what to study and, for many coding problems, an exercise or drill to try next |
| **Settings** | Study time, interview timing, backup and restore |

## Curriculum

| Content | Count |
|---|---:|
| Topics | 101 |
| Learning cards | 425 |
| Sheets | 270 |
| Knowledge checks | 775 |
| Guided coding exercises | 130 |
| Timed coding questions | 5 |
| System design sessions | 2 |
| External resource links | 364 |
| External practice problems (title and link only) | 458 |

## How it works

- **One page:** the app is a single self-contained HTML file of about 12 MB, in plain JavaScript with no framework. A small Python script builds it from the source modules and curriculum files.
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

This writes `build-out/index.html`. For this build its SHA-256 is `710ef9971894e1b81da54321cfbf3cec17b70bb965d84443c9a5aee79632e807`. The build prints the page size, warns above 13,000,000 bytes, and stops above 16,777,216 bytes. When a build fails, a page from an earlier build stays in the folder, so check the exit code.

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
TAMP_DIST=$PWD/build-out/index.html node tests/c32.js
```

The tests for curriculum 1.38.0 are in `tests/c33.js` (run by `run33.sh`) and `tests/tamper33.py`. `c33.js` needs prepared test stores that are not in this repository; the top of the file lists them.

The tests for curriculum 1.39.0 are in `tests/c34.js`, `tests/c34r1.js`, `tests/c34r2.js` and `tests/c34r3.js` (run by the `run34` scripts with the same names) and `tests/tamper34.py`. They need prepared test stores too, which are not in this repository.

The tests for the page size and the embedded content are in `tests/c35.py`, `tests/c35same.js` (run by `run35.sh`) and `tests/c35back.js`. They compare build `sim-eng1-c35` with `sim-sd4-c34r3`, so they need those pages, and the last two need prepared test stores.

The tests for curriculum 1.40.0 are in `tests/c36.js` (run by `tests/run36.sh`) and `tests/tamper36.py`. The first needs prepared test stores and a file with the expected values, which are not in this repository.

The tests for curriculum 1.41.0 are in `tests/c37.js` (run by `tests/run37.sh`) and `tests/tamper37.py`. The first needs the same kind of stores and file, which are not in this repository.

The tests for curriculum 1.42.0 are in `tests/c38.js` (run by `tests/run38.sh`) and `tests/tamper38.py`. The first needs the same kind of stores and file, which are not in this repository.

The tests for curriculum 1.43.0 are in `tests/c39.js` (run by `tests/run39.sh`) and `tests/tamper39.py`. The first needs the same kind of stores and file, which are not in this repository.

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
- SQL, and hands-on Kafka exercises; containers, build tools and CI/CD; Python and AI/ML
- An end-to-end project and repository exercises
- Behavioral and company-specific interview preparation

## License

Copyright (c) 2026 david088. All rights reserved. No permission is given to use, copy, modify, distribute or train AI models on anything in this repository. See [LICENSE](LICENSE) for the full terms.
