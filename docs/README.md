# Every document, and when to open it

Start with [AGENTS.md](../AGENTS.md) (how to work here) and [MEMORY.md](../MEMORY.md) (what is true, wanted and open).
A document that is not listed here does not exist: `tests/unit/project-docs.test.mjs` fails until it has its row.

## Rules, by area

One file each, short lines, every line with the test or the reason that holds it. `npm run rules -- <paths>` picks them for you.

| File | Open it when you touch |
|---|---|
| [rules/shipping.md](rules/shipping.md) | branches, CI, releases, scripts |
| [rules/testing.md](rules/testing.md) | tests, or a red run |
| [rules/design.md](rules/design.md) | anything a student sees |
| [rules/pieces.md](rules/pieces.md) | any component: is there already one? |
| [rules/content.md](rules/content.md) | questions, notes, VetWiki, pictures |
| [rules/exam-scope.md](rules/exam-scope.md) | midterm, final, the timetable |
| [rules/library.md](rules/library.md) | documents, sync, stored data |
| [rules/accounts.md](rules/accounts.md) | sign-in, admin, what only the owner can do |
| [rules/ai.md](rules/ai.md) | the assistant, voices |
| [rules/performance.md](rules/performance.md) | sizes, chunks, speed |
| [rules/android.md](rules/android.md) | the Android app |
| [rules/code-map.md](rules/code-map.md) | "where does this live?" |

## Shipping and working together

| File | What it answers |
|---|---|
| [DELIVERY.md](DELIVERY.md) | How a fix reaches students, how to roll back, how to add a page or a site |
| [CONTRIBUTING-CI.md](CONTRIBUTING-CI.md) | What to run before a push, what CI runs, why a run goes red |
| [GITFLOW.md](GITFLOW.md) | Branches, worktrees, merges, dependency updates |
| [WORKING-LANES.md](WORKING-LANES.md) | Several people at once |
| [CONTINUOUS-IMPROVEMENT.md](CONTINUOUS-IMPROVEMENT.md) | The one claim record and how a loop of improvements is run |
| [TECH-DEBT.md](TECH-DEBT.md) | What costs us most, ranked |
| [releases/](releases/) | The proof of each release: what was wrong, what changed, what was measured, what was not checked |

## Content

| File | What it answers |
|---|---|
| [QUESTION-STANDARD.md](QUESTION-STANDARD.md) | What a good question, option and explanation is |
| [EXAM-SUBJECT-PIPELINE.md](EXAM-SUBJECT-PIPELINE.md) | One subject, from timetable to release |
| [SUMMARY-CHECK-STANDARD.md](SUMMARY-CHECK-STANDARD.md) | Checking a lecture summary against its recording |
| [LECTURE_TRANSCRIPT_BRIEF.md](LECTURE_TRANSCRIPT_BRIEF.md) | Making a transcript |
| [DATA-INTEGRITY-ROADMAP.md](DATA-INTEGRITY-ROADMAP.md) | Provenance, citations, counts and the gate |
| [PROVENANCE-CROPS.md](PROVENANCE-CROPS.md) | Proof pictures of where a question came from |
| [ANSWER-EVIDENCE.md](ANSWER-EVIDENCE.md) | The slide shown under an answer |
| [PAGE-LAYERS.md](PAGE-LAYERS.md) | Any page of any document as a picture, its lines and its figures |
| [MEDIA.md](MEDIA.md) | Every picture: where it lives, how it is checked |
| [VIDEO-LIBRARY.md](VIDEO-LIBRARY.md) | Lecture videos and their copies |
| [STUDY_LIBRARY.md](STUDY_LIBRARY.md) | The document library |
| [library/open-sources.md](library/open-sources.md) | Documents from outside Chula |
| [vca-archive.md](vca-archive.md) | The VCA sources and how to restore them |
| [SYLLABUS-2569-1-Y5.md](SYLLABUS-2569-1-Y5.md) | Year 5, first term of 2569: which lecture sits which paper |
| [vet-standards/README.md](vet-standards/README.md) | Published standards we cite |
| [content-inventory.md](content-inventory.md) | Counts, written by `npm run stats -- --write` |

## Screens

| File | What it answers |
|---|---|
| [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) | Tokens, type, components, stylesheets |
| [ux/journeys.md](ux/journeys.md) | What students come to do, and where it hurts |
| [DECIDE-FOR-STUDENT.md](DECIDE-FOR-STUDENT.md) | Choices the app makes for the student |
| [UPDATE-AND-FLOW-CONTRACT.md](UPDATE-AND-FLOW-CONTRACT.md) | Updates that never disturb an open page |
| [motion-kit-integration.md](motion-kit-integration.md), [motion-kit-real-usage.md](motion-kit-real-usage.md) | Mochi and motion, and where they are used |
| [squad-3d-blueprints.md](squad-3d-blueprints.md) | The 3D characters |
| [WRITING-STUDIO.md](WRITING-STUDIO.md) | The plan for writing on documents |
| [veterinary-atlas-pilot.md](veterinary-atlas-pilot.md), [veterinary-atlas-full-body.md](veterinary-atlas-full-body.md), [designs/atlas-labels.md](designs/atlas-labels.md) | The 3D atlas |
| [IMAGING-LAB.md](IMAGING-LAB.md) | Why there are two imaging products |

## System

| File | What it answers |
|---|---|
| [PROJECT_KNOWLEDGE_BASE.md](PROJECT_KNOWLEDGE_BASE.md) | The architecture, long form |
| [HANDOVER.md](HANDOVER.md) | What runs by itself, what can stop, and what a student then sees |
| [ENV.md](ENV.md) | Every environment variable |
| [CHULA-SIGNIN.md](CHULA-SIGNIN.md) | The sign-in wall |
| [FAMILY-SIGNIN.md](FAMILY-SIGNIN.md) | One sign-in for the four sites, designed and not built |
| [OAUTH-SETUP.md](OAUTH-SETUP.md) | Setting up a sign-in provider |
| [data-durability-and-operations.md](data-durability-and-operations.md) | How an answer survives a lost network, a switch of account, a full disk |
| [ADR-android-app.md](ADR-android-app.md) | Why the Android app is built the way it is |
| [research/M1-DESIGN.md](research/M1-DESIGN.md), [research/M2-DESIGN.md](research/M2-DESIGN.md), [research/M3-DESIGN.md](research/M3-DESIGN.md) | The contracts of research.vetmock.com |

In the root: [DECISIONS.md](../DECISIONS.md), [RISKS.md](../RISKS.md), [STABILITY.md](../STABILITY.md) (bugs that came back, and what stops them), [SECURITY.md](../SECURITY.md), [SETUP.md](../SETUP.md), [ADDING-QUESTIONS.md](../ADDING-QUESTIONS.md).

## History

[history/](history/) and [handoff/](handoff/) hold what is over: dated audits, plans, handoffs and session notes, as they were written. They explain how we got here. They are never the source of a rule, a count or a release state of today.
