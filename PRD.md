# Product Requirements Document (PRD)

## Roadmap to Success — AI Exam Preparation Platform

| Field | Value |
|---|---|
| Product | Roadmap to Success |
| Repository | `jansherkhan1998/AI-Roadmap-to-success` |
| Document version | 1.1 |
| Status | Product baseline; implementation and production acceptance are tracked separately |
| Last updated | 26 December 2026 |
| Platform | Responsive web application / PWA |
| Production URL | https://ai-roadmap-to-success.vercel.app |

> This document consolidates the existing repository PRD with the repository README and the product decisions recorded during development. A feature described as implemented or documented is not thereby proven to pass production acceptance tests. See the SRS for testable requirements and verification guidance.

## 1. Product overview

Roadmap to Success is a mobile-first AI-assisted exam preparation platform for learners preparing for competitive recruitment, university-entry, and professional examinations. It brings exam selection, study resources, MCQ practice, timed mock tests, mistake review, progress tracking, and AI-assisted preparation into one application.

The product is multi-exam by design. Each exam must have its own subject catalogue and assessment rules. The TESCO Paid Internship (ETEA) configuration must never be silently applied to another examination.

## 2. Problem and opportunity

Learners commonly rely on disconnected notes, PDFs, question banks, websites, and personal schedules. They need a single place to organize preparation, practise consistently, understand mistakes, simulate an exam, and see progress against a target date.

## 3. Product vision and principles

**Vision:** Make structured, personalized exam preparation accessible from one simple application.

Principles:
1. Exam-specific configuration and content.
2. Learner-owned, private preparation records.
3. Clear explanations and actionable feedback.
4. Mobile-first usability.
5. Clear distinction between verified material and AI-generated content.
6. Honest status reporting: a successful build is not proof of a working end-to-end feature.

## 4. Target users

- Recruitment and public-sector examination candidates, including TESCO Paid Internship (ETEA) candidates.
- University-entry candidates preparing for exams such as MDCAT, ECAT, NUMS, NUST NET, FAST, or NTS NAT.
- Returning learners who want to resume preparation, review mistakes, and inspect previous attempts.

The named examinations are examples of intended catalogue coverage; their inclusion does not imply that each currently has complete verified content or a fully configured exam pattern.

## 5. Goals

- Support account creation, sign-in, sign-out, and onboarding.
- Save each learner's profile, target exam, target date, and daily MCQ goal.
- Support multiple exam catalogues with independent subjects, topics, and test patterns.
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

## 10. Exam configuration rules

- Exam metadata and optional default patterns are stored in the shared exam catalogue.
- Subjects and topics must be associated with the correct exam.
- TESCO Paid Internship (ETEA) is configured for 100 questions and 120 minutes, with subject weights 70/10/5/5/5/5.
- The TESCO blueprint applies only to TESCO.
- Other exams must use their own explicitly supplied exam documents or per-test configuration.
- A learner's custom mock configuration is stored with the attempt and must not overwrite shared exam defaults.
- Scoring, negative marking, unanswered-question rules, and duration must be explicit for each exam; do not assume one universal rule.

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
