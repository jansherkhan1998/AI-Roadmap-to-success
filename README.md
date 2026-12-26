# Roadmap to Success — AI Exam Preparation Platform

A mobile-first, multi-exam preparation web application built with Next.js. It combines learner accounts, exam-specific study and practice workflows, timed mock tests, progress tracking, and AI-assisted preparation.

**Production:** https://ai-roadmap-to-success.vercel.app  
**Repository:** https://github.com/jansherkhan1998/AI-Roadmap-to-success

## Product documentation

- [Product Requirements Document](PRD.md) — product goals, scope, user journeys, functional requirements, release criteria.
- [Software Requirements Specification](SRS.md) — detailed functional, interface, data, security, and verification requirements.

## Exam pattern rules

- TESCO Paid Internship (ETEA) is the only exam with the preconfigured 100-question, 120-minute blueprint and section weights of 70/10/5/5/5/5.
- MDCAT, ECAT, NUMS, NUST NET, FAST, NTS NAT, and custom exams must use their own exam documents or per-test configuration. They must not inherit the TESCO pattern.
- A learner's mock-test configuration is saved as a snapshot with the attempt and must not modify the shared exam catalogue.

## Technology stack

- Next.js App Router, React, TypeScript
- Tailwind CSS
- Firebase Authentication (Email/Password and Google)
- Cloud Firestore
- Firebase Admin SDK for trusted server operations
- Groq API using `openai/gpt-oss-120b`
- Vercel hosting
- PWA manifest and service worker

## Main application areas

The application navigation is organized around:

1. **Home** — learner dashboard and preparation overview.
2. **Study** — exam-related study materials and completion progress.
3. **Practice** — topic/subject-based MCQ practice, including supported AI-generated questions.
4. **Mock** — timed exam simulations using exam-specific configuration.
5. **Progress** — learner activity, attempts, and performance summaries.
6. **Settings** — profile, exam and preparation preferences, appearance, security, and account actions.

The repository documents authentication, onboarding, private route protection, exam catalogue access, study material viewing/completion, practice, timed mock tests, learner attempts and mistakes, basic analytics, AI roadmap generation, settings, and mobile PWA navigation. The presence of a module in this list is not a claim that every production workflow has passed end-to-end acceptance testing.

## Local setup

1. Install Node.js 20.9 or later.
2. Copy `.env.example` to `.env.local` and provide the Firebase web-app configuration.
3. In Firebase Console, enable Email/Password and Google sign-in, create Firestore, and publish the reviewed `firestore.rules`.
4. Configure a Firebase service account for trusted server-side operations and Firestore seeding. Keep its private key secret.
5. Set the Groq API key and Firebase Admin environment variables listed below.
6. Install dependencies, seed the starter catalogue, and start the development server:

```bash
npm install
npm run seed
npm run dev
```

The seed script creates starter exam/catalogue data. It does not create a complete, verified question bank or study-material library.

## Environment variables

- Browser Firebase configuration uses the `NEXT_PUBLIC_FIREBASE_*` variables.
- `GROQ_API_KEY`, `FIREBASE_ADMIN_PROJECT_ID`, `FIREBASE_ADMIN_CLIENT_EMAIL`, and `FIREBASE_ADMIN_PRIVATE_KEY` are server-side secrets.
- Never prefix server secrets with `NEXT_PUBLIC_`, commit them, or expose them in browser responses.
- The exact variable names are documented in `.env.example`.

## Firestore data model

- `exams/{examId}` — shared exam metadata and optional default pattern.
- `subjects/{subjectId}` — subject catalogue records, exam association, and topic list.
- `studyMaterials/{materialId}` — shared notes and learning resources.
- `questions/{questionId}` — MCQ question-bank records.
- `users/{uid}` — private learner profile and preferences.
- `users/{uid}/attempts/{attemptId}` — learner's practice/mock history.
- `users/{uid}/mistakes/{questionId}` — learner's incorrect-answer records.
- `users/{uid}/materialProgress/{materialId}` — learner's material completion state.

Shared catalogue writes must be restricted to trusted administrative processes. Private learner records must be isolated by authenticated user identity.

## Known limitations and production-readiness work

- Starter seed data is not a complete or verified question bank or study library.
- The README's documented practice/mock client flow reads `answerIndex` from question documents. This is acceptable only for a trusted MVP question bank; protected or high-stakes exams require answer-key separation and server-side grading before release.
- Improve and verify readiness scoring, subject-level analytics, daily streak calculation, scheduled tests, PDF exports, and complete five-stage roadmap orchestration.
- Confirm deployed Firestore rules match the intended ownership and question-security policy.
- Verify onboarding/profile persistence, practice, mock scoring/timing, attempts, AI error handling, and settings/account actions against the deployed Firebase and Vercel environments.
- A successful build or deployment does not by itself prove that these workflows work correctly in production.

## Useful scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the local development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server locally |
| `npm run seed` | Seed starter Firestore catalogue data |

