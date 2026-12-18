# PrepPilot — AI Exam Preparation Platform

Mobile-first multi-exam preparation PWA built with Next.js App Router, Firebase Authentication, Cloud Firestore and Groq.

TESCO Paid Internship (ETEA) is the only preconfigured exam pattern (70/10/5/5/5/5). MDCAT, ECAT and other exams must have their own independently configured pattern; the TESCO distribution is never reused for them.

## Setup
1. Use Node.js 20.9 or later and run npm install.
2. Copy .env.example to .env.local and fill the Firebase Web App values.
3. Enable Email/Password and Google sign-in in Firebase Authentication.
4. Create Firestore and publish firestore.rules.
5. Set GROQ_API_KEY and Firebase Admin credentials for authenticated AI endpoints.
6. Run npm run dev; deploy the connected GitHub repository through Vercel.

Firebase web configuration values use NEXT_PUBLIC_FIREBASE_ names. GROQ_API_KEY and Firebase Admin credentials are server-only. Do not commit secrets.

## Firestore collections
exams, subjects, studyMaterials and questions are shared read-only catalog collections. users/{uid} stores the learner profile. attempts, mistakes and materialProgress are private subcollections under users/{uid}.

Other exams should be added with their own subject list and pattern. Custom test settings are stored with the user's attempt snapshot and never mutate shared exam defaults.

## Current status
The repository is being scaffolded. A live Firebase project still needs its own web app credentials, enabled sign-in providers, Firestore database and deployed rules. Exam question and study content must be populated before tests can be taken.