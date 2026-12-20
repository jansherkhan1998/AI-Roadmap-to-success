# Product Requirements Document (PRD)

## Roadmap to Success — AI Exam Preparation Platform

| Document field | Value |
|---|---|
| Product | Roadmap to Success (repository/project: AI Roadmap to Success) |
| Document | Product Requirements Document |
| Version | 1.0 |
| Status | Initial product baseline |
| Last updated | 20 December 2026 |
| Product owner | Project owner |
| Primary platform | Responsive web application / Progressive Web App (PWA) |
| Production URL | https://ai-roadmap-to-success.vercel.app |
| Repository | https://github.com/jansherkhan1998/AI-Roadmap-to-success |

> **Document note:** This PRD describes the product based on the repository README, project configuration, and the product scope established during development. “Implemented” means documented as present in the project; it does not mean every workflow has passed production acceptance testing. Items marked “Planned” or “Needs validation” must not be represented as completed.

---

## 1. Executive summary

Roadmap to Success is a mobile-first, AI-assisted exam preparation platform. It helps learners prepare for multiple competitive, university-entry, and professional examinations through a personalized study experience.

A learner can create an account, choose a target exam and exam date, set a daily MCQ goal, access exam-related study materials, practise questions, take timed mock examinations, review mistakes, monitor performance, and receive an AI-generated study roadmap.

The initial product is designed around learners preparing for examinations such as TESCO Paid Internship (ETEA), MDCAT, ECAT, NUMS, NUST NET, FAST, and NTS NAT. The exam catalogue must support different exam structures; the TESCO exam blueprint must not automatically be applied to other examinations.

The product uses Firebase for authentication and learner data, Groq for AI-powered generation using the `openai/gpt-oss-120b` model, and Vercel for deployment.

## 2. Problem statement

Exam candidates commonly prepare using disconnected resources: books, PDFs, websites, coaching notes, question banks, and personal schedules. This makes it difficult to:

- Identify what to study next and how to prioritize it.
- Follow a consistent daily preparation routine.
- Practise questions in an exam-like environment.
- Understand weak subjects and recurring mistakes.
- Measure progress against a target examination and date.
- Turn performance data into a realistic study plan.

Roadmap to Success aims to bring these activities into one learner-focused application and use AI to make preparation more structured and adaptive.

## 3. Product vision and value proposition

**Vision:** Make structured, personalized exam preparation accessible from one simple application.

**Value proposition:** One place to plan, study, practise, test, review, and track progress for multiple examinations.

### Product principles

1. **Exam-specific:** Each exam has its own subjects, syllabus, question distribution, and mock-test rules.
2. **Learner-centred:** The learner's selected exam, target date, daily goal, and performance guide the experience.
3. **Actionable feedback:** Results should explain what to improve, not only display a score.
4. **Mobile-first:** Core study and practice workflows must work on small screens.
5. **Trustworthy content:** AI-generated questions and supplied study materials must be distinguishable from verified examination content.
6. **Privacy and security:** A learner may access only their own private profile, attempts, mistakes, and progress.

## 4. Goals and non-goals

### 4.1 Goals

- Let learners register, sign in, and securely maintain a preparation profile.
- Support multiple exams and exam-specific subject catalogues.
- Provide a useful study-material library and progress tracking.
- Provide practice sessions using available questions and AI-generated MCQs.
- Provide timed mock tests with exam-specific configuration.
- Save attempts and incorrect answers for later review.
- Show understandable performance analytics.
- Generate a personalized, staged AI study roadmap.
- Provide an installable, responsive PWA experience.

### 4.2 Non-goals for the current product scope

The following are not promised by the current release:

- Official affiliation, endorsement, or partnership with any examination authority.
- A guarantee that AI-generated questions will appear in a real examination.
- A complete or officially verified question bank for every supported exam.
- Live online classes, teacher marketplaces, or one-to-one tutoring.
- Payments, subscriptions, or paid course delivery.
- Remote proctoring, identity verification, or anti-cheating surveillance.
- Guaranteed prediction of examination results or admission outcomes.
- A fully automated notification and calendar system unless separately specified.

## 5. Target users and personas

### Persona A — Competitive-exam candidate

A learner preparing for a recruitment or public-sector examination, such as TESCO Paid Internship (ETEA). Needs a clear syllabus, daily MCQ target, timed mock tests, and focused revision.

### Persona B — University-entry candidate

A learner preparing for MDCAT, ECAT, NUMS, NUST NET, FAST, or NTS NAT. Needs exam-specific subjects, topic-wise practice, and progress insights.

### Persona C — Returning learner

A learner who has already practised or taken mock tests and wants to resume preparation, review mistakes, and understand weak areas.

## 6. Main user journey

1. Visitor opens the application.
2. Visitor creates an account or signs in using an available authentication method.
3. First-time learner completes account setup:
   - Full name
   - Target examination
   - Target examination date
   - Daily MCQ goal
4. Learner reaches the dashboard.
5. Learner chooses a study activity:
   - Study materials
   - Practice MCQs
   - Timed mock examination
   - AI study roadmap
   - Analytics and mistake review
6. The application saves learner activity and progress.
7. Learner returns to the dashboard to review progress and continue preparation.

**Primary success path:** A new learner can register, save their profile, open the dashboard, complete a practice or mock session, and see that activity reflected in their history or analytics.

## 7. Functional requirements

Priority definitions: **P0** = essential for a usable and safe core product; **P1** = important; **P2** = enhancement.

| ID | Requirement | Priority | Current status |
|---|---|---:|---|
| FR-001 | The system shall allow a visitor to create an account using supported authentication methods. | P0 | Implemented as documented |
| FR-002 | The system shall allow an existing learner to sign in and sign out. | P0 | Implemented as documented |
| FR-003 | The system shall provide password reset for supported email/password accounts. | P1 | Implemented as documented |
| FR-004 | The system shall protect learner-only pages from unauthenticated access. | P0 | Implemented as documented |
| FR-005 | The system shall collect and save the learner's name, target exam, target date, and daily MCQ goal during onboarding. | P0 | Implemented; production save flow needs validation |
| FR-006 | The system shall display an exam catalogue to signed-in learners. | P0 | Implemented as documented |
| FR-007 | The system shall support exam-specific subjects and topics. | P0 | Implemented as documented |
| FR-008 | The system shall display available study materials associated with an exam and subject. | P1 | Implemented as documented; content coverage needs validation |
| FR-009 | The system shall allow learners to mark study materials as completed and retain their progress. | P1 | Implemented as documented |
| FR-010 | The system shall provide practice sessions using available question-bank content. | P0 | Implemented as documented; security and content validation required |
| FR-011 | The system shall support AI-generated practice MCQs. | P1 | Implemented as documented |
| FR-012 | The system shall provide timed mock examinations. | P0 | Implemented as documented |
| FR-013 | Mock-test configuration shall respect the selected exam's own pattern and shall not inherit another exam's pattern by default. | P0 | Implemented as documented |
| FR-014 | The TESCO Paid Internship (ETEA) blueprint shall support 100 questions, 120 minutes, and subject weights of 70/10/5/5/5/5. | P0 | Implemented as documented |
| FR-015 | The system shall save a learner's mock-test configuration as an attempt snapshot without changing shared exam defaults. | P0 | Implemented as documented |
| FR-016 | The system shall save learner attempts and provide access to the learner's own attempt history. | P0 | Implemented as documented |
| FR-017 | The system shall maintain a learner-specific incorrect-answer or mistake bank. | P1 | Implemented as documented |
| FR-018 | The system shall present basic preparation analytics. | P1 | Implemented as documented; metric accuracy needs validation |
| FR-019 | The system shall generate a personalized, five-stage AI study roadmap. | P1 | Partially implemented; full workflow orchestration needs completion |
| FR-020 | The system shall provide learner settings and profile-related controls. | P1 | Implemented as documented |
| FR-021 | The application shall support installation and mobile navigation as a PWA. | P1 | Implemented as documented |
| FR-022 | The system shall display understandable loading, empty, success, and error states for key user actions. | P0 | Needs end-to-end validation |
| FR-023 | The system shall prevent one learner from reading or modifying another learner's private records. | P0 | Rules and access flows require production verification |
| FR-024 | Protected question answer keys shall not be exposed to untrusted clients for secure/high-stakes question-bank flows. | P0 | Security work in progress; release gate |

### 7.1 Exam catalogue and exam rules

- The application shall support multiple examinations.
- Each exam shall have its own subjects and optional default mock-test pattern.
- Exam-specific configuration must be explicit and isolated.
- The TESCO 100-question / 120-minute / 70-10-5-5-5-5 blueprint applies only to TESCO Paid Internship (ETEA).
- MDCAT, ECAT, NUMS, NUST NET, FAST, NTS NAT, and custom exams must use their own supplied or configured patterns.
- A learner's custom mock configuration must be stored with that attempt and must not overwrite the shared exam catalogue.

### 7.2 AI-generated content

- AI-generated MCQs shall use the configured Groq model `openai/gpt-oss-120b`.
- AI output shall be validated before being presented as a question.
- The user interface should identify AI-generated content where appropriate.
- AI-generated questions must not be described as official, verified, or guaranteed examination questions.
- The system should handle provider errors, timeouts, malformed output, and rate limits with a clear user-facing message.
- API credentials must remain server-side and must never be exposed through public browser variables.

### 7.3 Analytics and roadmap

Analytics should help the learner understand preparation activity and performance. At minimum, the product should aim to report:

- Practice and mock-test activity.
- Scores and completion history.
- Subject-level performance where sufficient data exists.
- Repeated mistakes and revision opportunities.
- Progress toward the learner's daily MCQ goal.

The roadmap should translate the learner's target exam, target date, daily goal, and available performance data into manageable study stages. The system must not claim that a roadmap is fully adaptive until its data inputs and update behaviour are verified.

## 8. Non-functional requirements

| ID | Area | Requirement |
|---|---|---|
| NFR-001 | Usability | Core flows shall be understandable to a first-time, non-technical learner. |
| NFR-002 | Responsive design | Pages shall work on common mobile, tablet, and desktop screen sizes. |
| NFR-003 | Performance | Core pages should render promptly under normal network conditions; performance must be measured before setting a formal SLA. |
| NFR-004 | Availability | Production availability and error rates should be monitored. No uptime guarantee is currently defined. |
| NFR-005 | Security | Authentication and authorization shall be enforced for private learner data. |
| NFR-006 | Data isolation | Learners shall only access their own profiles, attempts, mistakes, and material progress. |
| NFR-007 | Secret management | Firebase Admin credentials and Groq API keys shall be stored only in server-side environment variables. |
| NFR-008 | AI safety | AI responses shall be validated and failures handled without exposing secrets or internal stack traces. |
| NFR-009 | Accessibility | Controls shall have clear labels, visible focus states, and readable contrast; accessibility testing is required. |
| NFR-010 | Reliability | Failed saves and requests shall show useful errors and shall not falsely report success. |
| NFR-011 | Maintainability | Requirements, exam-specific rules, and data structures shall be documented and testable. |
| NFR-012 | PWA | The application shall provide an installable PWA experience on supported browsers. |

## 9. Data and privacy requirements

The documented Firestore data model includes:

| Collection / path | Purpose | Data classification |
|---|---|---|
| `exams/{examId}` | Shared exam metadata and optional exam pattern | Shared catalogue |
| `subjects/{subjectId}` | Subject and topic catalogue | Shared catalogue |
| `studyMaterials/{materialId}` | Study notes and learning resources | Shared learning content |
| `questions/{questionId}` | MCQ question-bank records | Protected content |
| `users/{uid}` | Learner profile and preferences | Private learner data |
| `users/{uid}/attempts/{attemptId}` | Mock/practice attempt history | Private learner data |
| `users/{uid}/mistakes/{questionId}` | Learner's incorrect-answer records | Private learner data |
| `users/{uid}/materialProgress/{materialId}` | Learner material completion state | Private learner data |

Requirements:

- Access to private learner documents must be restricted to the authenticated owner.
- Shared catalogue writes must be restricted to trusted administrative processes.
- Question answer keys must be protected from unauthorized client access.
- Server-side Firebase Admin operations must verify the requesting user's Firebase ID token and enforce ownership.
- The application shall not expose Firebase Admin credentials, Groq keys, or other secrets to the browser.
- Only data required for the learner-facing feature should be collected.
- A privacy policy and data-retention policy should be published before broad public release.

## 10. Technical context and integrations

The current repository documents the following technical foundation:

| Layer | Technology / service | Responsibility |
|---|---|---|
| Web application | Next.js App Router, React, TypeScript | User interface and application routes |
| Styling | Tailwind CSS | Responsive interface |
| Authentication | Firebase Authentication | Learner identity and sign-in |
| Database | Cloud Firestore | Exam catalogue and learner data |
| Trusted server operations | Firebase Admin SDK | Server-side verification and protected database operations |
| AI generation | Groq API — `openai/gpt-oss-120b` | AI-generated practice content and roadmap assistance |
| Hosting | Vercel | Application deployment |
| Installability | PWA manifest / service worker | Installable web application |

### Environment and security constraints

- Browser Firebase configuration uses the `NEXT_PUBLIC_FIREBASE_*` variables.
- `GROQ_API_KEY` and `FIREBASE_ADMIN_*` variables must remain server-only.
- Secrets must never be committed to the Git repository.
- Production and preview deployments must each have the required environment configuration.
- Firebase Firestore rules published in Firebase Console must match the intended, reviewed security policy.

## 11. Acceptance criteria and release gates

A release shall not be considered ready solely because a deployment build succeeds. The following end-to-end checks are required:

### Account and onboarding
- A new user can register and authenticate.
- A new user can save their profile and reach the dashboard.
- The saved exam, date, and daily goal remain correct after signing out and signing in.
- Invalid or unauthorized profile writes are rejected safely.
- A profile-save failure displays a useful message and does not pretend that onboarding succeeded.

### Study and practice
- The learner can open an available study material.
- Material completion is saved to the correct learner account.
- The learner can start a practice session and submit answers.
- AI generation failures are handled clearly.
- Question content and answer keys follow the approved security design.

### Mock examinations
- The timer starts, updates, and ends correctly.
- The learner can submit a test with unanswered questions.
- The displayed result matches the submitted answers.
- TESCO uses its documented blueprint.
- Other exams do not silently inherit the TESCO blueprint.
- The attempt and its configuration are saved to the correct learner.

### Analytics and roadmap
- Analytics use saved learner records and do not display fabricated activity.
- Empty states are shown when the learner has no history.
- The roadmap reflects the selected exam and learner profile.
- Roadmap limitations are communicated honestly when data is unavailable.

### Security and deployment
- A learner cannot read another learner's private records.
- Protected answer keys are not returned to unauthorized clients.
- Server-only secrets are not present in browser bundles or public responses.
- Production deployment is verified as healthy after release.
- Critical flows are tested on a mobile browser.

## 12. Success metrics

The following are proposed product metrics. Baselines and numeric targets must be set after collecting real usage data; they are not claims about current performance.

| Metric | What it measures |
|---|---|
| Registration completion rate | Percentage of users who complete onboarding after starting registration |
| First-practice activation | Percentage of new learners who complete their first practice session |
| Weekly active learners | Learners who perform at least one meaningful study action in a week |
| Daily goal completion | Percentage of active learner-days where the MCQ goal is achieved |
| Mock completion rate | Percentage of started mock tests that are submitted |
| Learning engagement | Practice questions answered and study materials completed |
| Return rate | Learners who return to study after their first session |
| Reliability | Failed authentication, profile-save, practice, and mock-test requests |
| AI quality | Valid AI response rate and learner-reported usefulness |

Metrics should be collected in a privacy-conscious way and should not expose one learner's activity to another.

## 13. Risks and mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| Incorrect or incomplete question-bank content | Learners may prepare using misleading material | Label content sources, review questions, and maintain a verified-content process |
| AI-generated errors | Incorrect explanations or answers can harm preparation | Validate output, label AI content, and allow content review/reporting |
| Answer-key exposure | Exam integrity and product trust are compromised | Keep protected answer keys server-side and test authorization |
| Firestore rules mismatch | Learners may be unable to save profiles or access permitted data | Keep deployed rules aligned with reviewed repository rules and test with authenticated users |
| Missing exam-specific configuration | Mock tests may use an incorrect pattern | Require explicit exam configuration and test each supported exam independently |
| AI provider downtime or rate limits | AI features may become unavailable | Add graceful errors, retry limits, and a non-AI fallback where practical |
| Incomplete study library | Learners may see empty or limited content | Track content coverage by exam, subject, and topic |
| Misleading analytics | Learners may make poor study decisions | Derive metrics from persisted records and test calculations |
| Mobile usability issues | Learners may abandon core flows | Test on real mobile devices and prioritize responsive layouts |

## 14. Release plan

| Phase | Deliverables | Exit condition |
|---|---|---|
| Phase 1 — Core foundation | Authentication, onboarding, exam catalogue, profile persistence | New learner can register and save profile |
| Phase 2 — Learning workflows | Study materials, practice MCQs, mistake review | Learner can study, practise, and review |
| Phase 3 — Assessment | Timed mock tests, exam-specific patterns, attempt history | Mock tests pass exam-rule and scoring tests |
| Phase 4 — Personalization | Analytics and AI roadmap | Outputs are based on valid learner data |
| Phase 5 — Production hardening | Security review, content review, mobile QA, monitoring | All P0 acceptance criteria pass |

Dates should be assigned after the current production issues and test results are reviewed.

## 15. Open decisions

1. Which examinations are officially supported for the first public release?
2. Who will create, verify, and maintain the question bank and study materials?
3. Should AI-generated MCQs be stored for reuse, or generated on demand?
4. What exact scoring, negative-marking, and unanswered-question rules apply to each exam?
5. What is the expected retention period for attempts and learner records?
6. Which analytics events are necessary, and what privacy notice will explain them?
7. What are the measurable performance, availability, and accessibility targets?
8. Should roadmap stages be regenerated automatically after each mock test or only when requested?

## 16. Current known limitations

Based on the repository's documented project status:

- The seed script creates starter exam/catalogue data; it does not provide a complete, verified question bank or study library.
- Full five-stage roadmap workflow orchestration needs further completion.
- Readiness scoring, subject-level analytics, daily streak calculation, scheduled tests, and PDF exports are identified as future improvements.
- Secure separation of question text and answer keys must be completed and verified for protected question-bank flows.
- Firebase production rules and profile-save behaviour require end-to-end verification in the deployed Firebase project.
- A successful Vercel build alone does not prove that authentication, Firestore permissions, AI generation, and learner workflows work correctly in production.

## 17. Change history

| Version | Date | Description |
|---|---|---|
| 1.0 | 20 December 2026 | Initial PRD created from the documented product scope and repository baseline |

---

## Appendix A — Product terminology

- **MCQ:** Multiple-choice question.
- **PWA:** Progressive Web App; a web application that can be installed on supported devices.
- **Mock test:** A timed practice examination intended to simulate an exam.
- **Mistake bank:** A learner-specific collection of questions they answered incorrectly or need to revise.
- **Study roadmap:** A staged preparation plan based on the learner's exam goal, target date, and available progress data.
- **Verified question:** A question reviewed against a trusted source or by an authorized content reviewer.
- **AI-generated question:** A question produced by the AI service; it is not automatically an official or verified exam question.
