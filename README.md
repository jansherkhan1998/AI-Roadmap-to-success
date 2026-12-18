# PrepPilot — AI Exam Preparation Platform

A mobile-first Next.js PWA for multi-exam preparation, powered by Firebase Authentication, Cloud Firestore and Groq.

## Exam pattern rules
- TESCO Paid Internship (ETEA) is the only exam with a preconfigured 100-question, 120-minute, 70/10/5/5/5/5 blueprint.
- MDCAT, ECAT, NUMS, NUST NET, FAST, NTS NAT and custom exams do not inherit the TESCO pattern. Their subjects and weights must be supplied in their own Firestore exam documents or configured per test.
- A user's mock-test configuration is saved as a snapshot with the attempt and does not modify the shared exam catalog.

## Stack
Next.js App Router, TypeScript, Tailwind CSS, Firebase Auth, Firestore, Groq API using openai/gpt-oss-120b, Vercel and PWA manifest/service worker.

## Local setup
1. Install Node.js 20.9+.
2. Copy .env.example to .env.local and fill in the Firebase Web App config values.
3. In Firebase Console, enable Email/Password and Google providers, create Firestore, and publish firestore.rules.
4. Create a Firebase service account for server-side token verification and Firestore seeding. Keep its private key server-side.
5. Set GROQ_API_KEY, FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY.
6. Run npm install, npm run seed, then npm run dev.

## Environment variables
Browser Firebase config must use the NEXT_PUBLIC_FIREBASE_ prefix. GROQ_API_KEY and FIREBASE_ADMIN_* must never use NEXT_PUBLIC_ and must never be committed. The exact variable names are in .env.example.

## Firestore schema
- exams/{examId}: shared exam metadata, subjects and optional defaultPattern.
- subjects/{subjectId}: shared subject catalog records with examId and topic list.
- studyMaterials/{materialId}: shared notes/formula sheets with examId and subjectId.
- questions/{questionId}: exam MCQ content.
- users/{uid}: private learner profile and preferences.
- users/{uid}/attempts/{attemptId}: learner's test history.
- users/{uid}/mistakes/{questionId}: learner's incorrect-answer bank.
- users/{uid}/materialProgress/{materialId}: completion status.

Catalog documents are client read-only. The included seed script creates the TESCO blueprint and starter exam documents; it does not create a complete, verified question bank or study library.

## Current implemented modules
Email/password and Google sign-in, password reset, onboarding, private route guard, Firestore-backed exam catalog, study material viewer/completion, practice question retrieval, AI-generated practice MCQs, timed mock test, per-user attempts/mistake bank, basic analytics, five-stage AI roadmap generator, settings and mobile PWA navigation.

## Important production work still required
- Add the new Firebase Web App values and Firebase Admin service account values to Vercel.
- Run the Firestore seed script using a service account and add verified study materials and questions.
- Complete secure question-answer separation: do not store answer keys in client-readable question documents for high-stakes or proctored exams. The current practice/mock client flow reads answerIndex from the question document and is suitable only for a trusted MVP question bank.
- Improve readiness scoring, subject-level analytics, daily streak calculation, scheduled tests, PDF exports and full five-stage workflow orchestration before calling this a feature-complete production release.
- Run a clean Vercel build after environment setup and test all Auth/Firestore flows on mobile devices.
