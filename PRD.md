# Product Requirements Document (PRD)

## AI-Roadmap-to-success — Pakistan Exam Preparation Platform

| Field | Value |
|---|---|
| Product | AI-Roadmap-to-success |
| Repository | `jansherkhan1998/AI-Roadmap-to-success` |
| Document version | 1.3 |
| Status | Product baseline; implementation and production acceptance are tracked separately |
| Last updated | 26 December 2026 |
| Platform | Responsive web application / PWA |
| Production URL | https://ai-roadmap-to-success.vercel.app |

> This document consolidates the existing repository PRD with the repository README and the product decisions recorded during development. A feature described as implemented or documented is not thereby proven to pass production acceptance tests. See the SRS for testable requirements and verification guidance.

## 1. Product overview

AI-Roadmap-to-success is a mobile-first AI-assisted preparation platform for learners preparing for Pakistan's university-entry, medical, engineering, and recruitment examinations, with particular attention to Khyber Pakhtunkhwa (KPK). It brings exam selection, exam-specific syllabus and study resources, MCQ practice, timed mock tests, mistake review, progress tracking, and AI-assisted preparation into one application.

The product is multi-exam by design. Each exam must have its own subject catalogue and assessment rules. The TESCO Paid Internship (ETEA) configuration must never be silently applied to another examination.

## 2. Problem and opportunity

Learners commonly rely on disconnected notes, PDFs, question banks, websites, and personal schedules. They need a single place to organize preparation, practise consistently, understand mistakes, simulate an exam, and see progress against a target date.

## 3. Product vision and principles

**Vision:** Make structured, personalized preparation for Pakistan's major entrance and recruitment examinations accessible from one application, with especially useful coverage for KPK learners.

Principles:
1. Exam-specific configuration and content.
2. Learner-owned, private preparation records.
3. Clear explanations and actionable feedback.
4. Mobile-first usability.
5. Clear distinction between verified material and AI-generated content.
6. Honest status reporting: a successful build is not proof of a working end-to-end feature.

## 4. Target users

- **Entrance-test candidates** preparing for university admission tests (NUST NET, FAST-NUCES, GIKI, PIEAS, NTS NAT), medical/dental admission tests (MDCAT, NUMS, KMU-CAT), and engineering admission tests (ETEA Engineering for KPK, ECAT/UET), plus other institution-specific entrance tests.
- **Job/recruitment-test candidates** preparing for TESCO Paid Internship (ETEA), other ETEA recruitment tests, KPPSC recruitment examinations, and other public-sector or employer-specific recruitment tests.
- Returning learners who want to resume preparation, review mistakes, and inspect previous attempts.

The named examinations define the intended product coverage and catalogue roadmap; their inclusion does not imply that each currently has complete verified content or a fully configured exam pattern. The catalogue must remain extensible for additional Pakistani universities, provincial testing agencies, and recruitment bodies.

## 5. Goals

- Support account creation, sign-in, sign-out, and onboarding.
- Save each learner's profile, target exam, target date, and daily MCQ goal.
- Support a broad, extensible catalogue of Pakistan entrance and recruitment examinations, with independent syllabi, subjects, topics, question banks, timing, scoring, and test patterns.
- Provide study material access and learner completion tracking.
- Provide MCQ practice from available question-bank content and supported AI generation.
- Provide timed mock examinations and save attempt history.
- Retain learner-specific mistakes for revision.
- Present progress summaries and AI-assisted study-roadmap functionality.
- Provide settings for profile, preparation preferences, appearance, security, and account actions.
- Deliver responsive mobile navigation and PWA installability.

## 6. Out of scope / not promised

- Official affiliation with an examination authority.
- Guarantee that AI-generated questions will appear in a real examination.
- Complete, officially verified question banks for every exam.
- Guaranteed admission, employment, or examination outcomes.
- Remote proctoring, identity surveillance, or anti-cheating monitoring.
- Payments, subscriptions, live classes, or tutoring marketplace unless separately approved.
- Automated notifications or calendar integrations unless separately specified.

## 7. Primary user journey

1. A visitor opens the application and registers or signs in.
2. A first-time learner completes account setup with name, target exam, exam date, and daily MCQ goal.
3. The learner opens the dashboard.
4. The learner studies material, practises MCQs, takes a mock test, reviews mistakes, or checks progress.
5. The application saves permitted learner activity under that learner's account.
6. The learner returns later and resumes preparation.

**Core success path:** A new learner can authenticate, save onboarding data, complete a practice or mock activity, and see the saved activity in their own history.

## 8. Application areas

| Area | Product responsibility | Documented scope |
|---|---|---|
| Home | Preparation dashboard | Learner overview and navigation to preparation tasks |
| Study | Learning resources | Exam/subject materials and completion progress |
| Practice | MCQ practice | Select exam/subject, configure question count/difficulty, answer questions, review results |
| Mock | Exam simulation | Timed tests using exam-specific pattern, scoring, and saved attempt snapshots |
| Progress | Performance overview | Attempts, activity, and basic performance summaries |
| Settings | Learner preferences and account | Profile, exam/date, daily goal, appearance, security, sign-out, account deletion |

The detailed and testable requirements are in `SRS.md`.

## 9. Functional requirements

Priorities: P0 = core/release-blocking; P1 = important; P2 = later enhancement.

| ID | Requirement | Priority |
|---|---|---:|
| PR-001 | Users can register, sign in, and sign out using supported authentication methods. | P0 |
| PR-002 | Protected learner routes require authentication. | P0 |
| PR-003 | Onboarding captures and persists learner name, target exam, target date, and daily MCQ goal. | P0 |
| PR-004 | Learners can view the exam catalogue and exam-specific subjects/topics. | P0 |
| PR-005 | Learners can view available study materials and save completion progress. | P1 |
| PR-006 | Learners can create practice sessions using available question-bank MCQs. | P0 |
| PR-007 | The system can generate AI-assisted practice MCQs through the server-side AI integration. | P1 |
| PR-008 | Learners can take timed mock tests configured for the selected exam. | P0 |
| PR-009 | Each mock attempt retains a snapshot of the configuration used for that attempt. | P0 |
| PR-010 | The system saves learner attempts and makes the learner's own history available. | P0 |
| PR-011 | The system maintains a learner-specific mistake bank. | P1 |
| PR-012 | Learners can view basic preparation and performance summaries based on persisted data. | P1 |
| PR-013 | The application provides a five-stage AI-assisted study-roadmap experience. | P1 |
| PR-014 | Learners can update profile and preparation settings, appearance, and account security. | P1 |
| PR-015 | Learners can sign out and request account deletion with appropriate confirmation and reauthentication. | P1 |
| PR-016 | Private learner data is isolated by authenticated user identity. | P0 |
| PR-017 | Protected answer keys are not exposed to untrusted clients. | P0 |
| PR-018 | Key workflows show useful loading, empty, success, and error states. | P0 |
| PR-019 | The web application supports responsive layouts and PWA installation on supported browsers. | P1 |
| PR-020 | Learners can request an AI-assisted latest-pattern proposal for a selected exam, review its source evidence, and confirm or reject it before use. | P1 |
| PR-021 | Learners can manually customize their own exam/mock configuration without overwriting shared defaults. | P1 |
| PR-022 | Accepted, rejected, and custom patterns retain provenance, status, version, and applicable-cycle metadata. | P0 |

## 10. Pakistan exam catalogue and configuration rules

The learner-facing catalogue has **two separate top-level preparation categories**. These categories must remain distinct in navigation, filtering, onboarding, and catalogue presentation:

### A. Entrance Test Preparation

| Subcategory | Initial tests to list | Purpose |
|---|---|---|
| University admission | NUST NET; FAST-NUCES admission test; GIKI admission test; PIEAS admission test; NTS NAT; other university-specific entry tests | Undergraduate/university admission |
| Medical and dental admission | MDCAT; NUMS; KMU-CAT; other provincial or university medical admission tests | MBBS/BDS and related medical/dental admissions |
| Engineering admission | ETEA Engineering (KPK); ECAT/UET; other engineering university entry tests | Engineering degree admission |

### B. Job & Recruitment Test Preparation

| Subcategory | Initial tests to list | Purpose |
|---|---|---|
| ETEA recruitment | TESCO Paid Internship (ETEA); other ETEA recruitment tests | Government, department, and project-based recruitment |
| Public service commission | KPPSC recruitment examinations; other provincial/federal public service commission tests when added | Post-specific public-sector recruitment |
| Other public-sector/employer tests | Other named government department, authority, and employer recruitment tests | Role/post-specific hiring and screening |

The catalogue is expandable. Add a named test only when its identity and source can be established; do not imply that every possible test is already supported.

Rules:
- Every examination must have a unique, stable catalogue identity and its own subjects, topics, syllabus version, question bank, study resources, duration, question count, section distribution, scoring, negative-marking policy, and unanswered-question policy where applicable.
- **TESCO Paid Internship (ETEA recruitment test)** and **ETEA Engineering admission test** are separate exams. Never combine their content or configuration because both may involve ETEA.
- TESCO Paid Internship (ETEA) retains the documented default of 100 questions, 120 minutes, and section weights 70/10/5/5/5/5. This default applies only to that exam.
- Do not hardcode patterns for MDCAT, NUST NET, ETEA Engineering, ECAT, NUMS, or any other exam based on assumptions. Verify each cycle's latest official prospectus, notification, or testing-agency instructions before activating a pattern.
- Store the source URL/document, applicable admission/recruitment cycle, verification date, and reviewer/status for each published syllabus or exam pattern.
- Support multiple versions over time. A pattern update for a new cycle must not alter historical attempt snapshots.
- A learner's custom mock configuration is stored with the attempt and must not overwrite shared exam defaults.
- Where official information is unavailable or not yet reviewed, label the configuration provisional and tell the learner rather than presenting it as official.



### AI-assisted latest-pattern discovery and learner customization

For every catalogue exam, the learner may use either the latest-pattern discovery flow or manually customize an available test configuration. On request, the server shall retrieve current information using an approved web-search/retrieval source, prioritize the relevant examination authority's official prospectus/notification, and pass the retrieved evidence to Groq (`openai/gpt-oss-120b`) to extract a structured proposed pattern. Groq alone must not be treated as a live web-search engine or as proof that a pattern is current.

The proposed pattern shall show the exam name, applicable cycle/date, question count, duration, sections/subject distribution, marks/scoring, negative marking, unanswered-question handling, source links/documents, retrieval date, and confidence/verification status. The learner must be asked to confirm **“Is this pattern correct?”** with clear **Correct / Incorrect** choices before it is applied. If Correct, the proposed pattern becomes the learner's selected configuration for subsequent practice/mock use, subject to validation and the provenance/status rules below. If Incorrect, it must not be applied; the learner may edit/customize the fields or request another lookup. A learner's correction must be stored as a personal custom configuration, not silently overwrite the shared official default.

A learner confirmation is not equivalent to official verification. Patterns without a reliable official source must remain visibly provisional/unverified, even if the learner accepts them. The UI must distinguish official-source verified, AI-extracted pending learner confirmation, learner-confirmed but unverified, and manually customized patterns. Never silently replace a previously selected pattern when a new cycle is discovered. Show the change and request confirmation. Preserve a versioned configuration snapshot with every mock attempt so future updates do not change historical results.

Pattern discovery must be server-side, validate and normalize retrieved data, retain source evidence and retrieval timestamps, handle search/provider failures, and never fabricate a source or claim freshness when retrieval fails. Apply rate limits and cache by exam/cycle where appropriate. The learner can always choose manual customization when discovery is unavailable.

## 11. AI and content requirements

- The documented Groq model is `openai/gpt-oss-120b`.
- AI requests and API credentials must be handled server-side.
- AI output must be validated before display; malformed or failed responses must produce a clear error or safe fallback.
- AI-generated questions and explanations must be labelled appropriately and must not be represented as official or verified questions.
- The starter seed script does not represent a complete verified question bank or study library.
- High-stakes or protected question banks require server-side answer-key handling and grading.

## 12. Data and privacy

The README documents these Firestore paths:

| Path | Purpose |
|---|---|
| `exams/{examId}` | Shared exam metadata and optional default pattern |
| `subjects/{subjectId}` | Shared subject catalogue and topics |
| `studyMaterials/{materialId}` | Shared study resources |
| `questions/{questionId}` | Question-bank records |
| `users/{uid}` | Private learner profile and preferences |
| `users/{uid}/attempts/{attemptId}` | Learner attempt history |
| `users/{uid}/mistakes/{questionId}` | Learner mistake records |
| `users/{uid}/materialProgress/{materialId}` | Learner material completion |

Private data must be owner-scoped. Shared catalogue writes must be restricted to trusted administrative processes. Firebase Admin and Groq credentials must never be exposed to browser code or committed to source control. Data retention and privacy-policy details remain decisions to finalize before broad public release.

## 13. Technology context

| Layer | Technology |
|---|---|
| Web | Next.js App Router, React, TypeScript |
| Styling | Tailwind CSS |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| Trusted server operations | Firebase Admin SDK |
| AI | Groq API, `openai/gpt-oss-120b` |
| Hosting | Vercel |
| Installability | PWA manifest/service worker |

## 14. Non-functional requirements

- Responsive and usable on common mobile, tablet, and desktop screen sizes.
- Authentication and authorization enforced for all private learner data.
- Secrets kept server-side and out of browser bundles.
- Useful error handling; failed writes must not report success.
- Accessible labels, keyboard focus, and readable contrast.
- Performance and availability measured before formal service-level targets are promised.
- Core flows tested on real mobile browsers before release.

## 15. Acceptance and release gates

A release is not accepted solely because Vercel reports a successful build. Verify:
- Registration, sign-in, sign-out, password reset, and route protection.
- Onboarding/profile save and persistence across sessions.
- Exam selection and exam-specific catalogue correctness.
- Study-material loading and completion persistence.
- Practice question retrieval, answer submission, scoring, explanations, and error handling.
- AI generation validation, provider failure handling, and secret protection.
- Mock timer, submission, unanswered questions, scoring, attempt persistence, and configuration snapshots.
- Progress calculations use real saved records and correct empty states.
- Settings updates, provider-aware security actions, sign-out, and account deletion.
- Cross-user data isolation and protected answer-key handling.
- Responsive usability on mobile.

## 16. Success measures

Measure registration completion, first practice completion, weekly active learners, daily-goal completion, mock completion, learner return rate, request failures, AI response validity, and learner-reported usefulness. Numeric targets should be set only after baseline data is available.

## 17. Risks

| Risk | Mitigation |
|---|---|
| Incorrect or unverified content | Track provenance and introduce a content review process |
| AI-generated errors | Validate output, label generated content, and allow review |
| Answer-key exposure | Move protected grading to trusted server-side code |
| Firestore rules mismatch | Review deployed rules and test authenticated ownership |
| Wrong exam pattern | Isolate configuration by exam and test each supported exam |
| Provider outage/rate limits | Handle failures and provide safe fallback behaviour |
| Misleading analytics | Derive metrics from persisted records and test calculations |
| Incomplete mobile QA | Test core workflows on real devices |

## 18. Current known limitations / verification status

The repository README identifies the following as production work:
- Add/verify Firebase web-app and Firebase Admin values in Vercel.
- Seed starter catalogue and supply reviewed study materials/questions.
- Secure answer-key separation; the documented current client flow reads `answerIndex` from question documents and is suitable only for a trusted MVP question bank.
- Improve readiness scoring, subject-level analytics, daily streaks, scheduled tests, PDF exports, and complete roadmap orchestration.
- Verify Firestore rules and all authentication/data workflows in production.

These are repository-documented caveats, not a fresh independent audit of the live deployment. Build success is not end-to-end acceptance.

## 19. Open product decisions

1. Which exams have complete, reviewed content for the first public release?
2. Who reviews and maintains question banks and study materials?
3. What are the scoring and negative-marking rules for each exam?
4. What data-retention period applies to attempts and learner records?
5. Which analytics events are necessary and disclosed in the privacy notice?
6. What measurable performance, availability, and accessibility targets should apply?
7. When should roadmap stages be regenerated?

## 20. Change history

| Version | Date | Description |
|---|---|---|
| 1.0 | 20 Dec 2026 | Initial product requirements baseline |
| 1.1 | 26 Dec 2026 | Reconciled with repository README, application areas, Firestore paths, technology stack, and documented production limitations |
| 1.2 | 26 Dec 2026 | Expanded product scope to Pakistan entrance/recruitment exams with KPK priority; clarified separate ETEA Engineering and TESCO recruitment tracks and cycle-specific pattern verification |
| 1.3 | 26 Dec 2026 | Separated the learner-facing catalogue into Entrance Test Preparation and Job & Recruitment Test Preparation, with clear subcategories and named tests |
| 1.4 | 26 Dec 2026 | Added AI-assisted latest-pattern discovery, learner confirmation/rejection, manual customization, provenance labels, and immutable attempt snapshots |
