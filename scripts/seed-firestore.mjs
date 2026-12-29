import { initializeApp, cert, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const projectId = process.env.FIREBASE_ADMIN_PROJECT_ID;
const clientEmail = process.env.FIREBASE_ADMIN_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY?.replace(/\\n/g, '\n');
if (!projectId || !clientEmail || !privateKey) {
  throw new Error('Set FIREBASE_ADMIN_PROJECT_ID, FIREBASE_ADMIN_CLIENT_EMAIL and FIREBASE_ADMIN_PRIVATE_KEY before seeding.');
}
if (!getApps().length) initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
const db = getFirestore();

const subjectList = (values) => values.map((name) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name, topics: [],
}));
const tescoSubjects = [
  { id: 'electrical-electronics', name: 'Electrical / Electronics Engineering', weight: 70, topics: ['Power distribution (11kV/132kV feeders, line losses, power factor)', 'Transformers', 'Induction and synchronous motors', 'Switchgear and protection', 'Circuit analysis', 'Basic electronics'] },
  { id: 'information-technology', name: 'Information Technology', weight: 10, topics: ['MS Excel formulas and shortcuts', 'MS Word', 'Networking basics', 'Operating systems and hardware'] },
  { id: 'pakistan-studies', name: 'Pakistan Studies', weight: 5, topics: ['Post-1947 history', 'KP and merged districts geography', 'Major hydro and power projects'] },
  { id: 'general-knowledge', name: 'General Knowledge', weight: 5, topics: ['NEPRA, NTDC, WAPDA, PEPCO and DISCOs', 'Capitals and currencies', 'World organizations'] },
  { id: 'islamic-studies', name: 'Islamic Studies', weight: 5, topics: ['Seerah', 'Ghazwat', 'Pillars of Islam', 'Quranic basics'] },
  { id: 'current-affairs', name: 'Current Affairs', weight: 5, topics: ['Pakistan energy sector updates', 'Major global and national events'] },
];

const entries = [
  { id: 'tesco-etea', name: 'TESCO Paid Internship (ETEA)', provider: 'ETEA', category: 'recruitment', subcategory: 'ETEA recruitment', subjects: tescoSubjects, defaultPattern: { questionCount: 100, durationMinutes: 120, negativeMarking: 0, weights: { 'electrical-electronics': 70, 'information-technology': 10, 'pakistan-studies': 5, 'general-knowledge': 5, 'islamic-studies': 5, 'current-affairs': 5 }, correctMarks: 1, unansweredPolicy: 'zero', unansweredPenalty: 0 } },
  ['nust-net', 'NUST NET', 'NUST', 'entrance', 'University admission', ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English']],
  ['fast', 'FAST-NUCES Admission Test', 'FAST-NUCES', 'entrance', 'University admission', ['Mathematics', 'Analytical Reasoning', 'English', 'IQ']],
  ['giki', 'GIKI Admission Test', 'GIKI', 'entrance', 'University admission', ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English']],
  ['pieas', 'PIEAS Admission Test', 'PIEAS', 'entrance', 'University admission', ['Mathematics', 'Physics', 'Chemistry', 'English']],
  ['nts-nat', 'NTS NAT', 'NTS', 'entrance', 'University admission', ['Verbal', 'Analytical', 'Quantitative', 'Subject Knowledge']],
  ['mdcat', 'MDCAT', 'PMDC', 'entrance', 'Medical and dental admission', ['Biology', 'Chemistry', 'Physics', 'English', 'Logical Reasoning']],
  ['nums', 'NUMS', 'NUMS', 'entrance', 'Medical and dental admission', ['Biology', 'Chemistry', 'Physics', 'English', 'Logical Reasoning']],
  ['kmu-cat', 'KMU-CAT', 'KMU', 'entrance', 'Medical and dental admission', ['Biology', 'Chemistry', 'Physics', 'English']],
  ['etea-engineering', 'ETEA Engineering (KPK)', 'ETEA', 'entrance', 'Engineering admission', ['Mathematics', 'Physics', 'Chemistry', 'English']],
  ['ecat', 'ECAT/UET Admission Test', 'ECAT/UET', 'entrance', 'Engineering admission', ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English']],
  ['kppsc', 'KPPSC Recruitment Examinations', 'KPPSC', 'recruitment', 'Public service commissions', ['General Knowledge', 'English', 'Pakistan Studies', 'Islamic Studies', 'Post-specific Subjects']],
].map((entry) => Array.isArray(entry)
  ? { id: entry[0], name: entry[1], provider: entry[2], category: entry[3], subcategory: entry[4], subjects: subjectList(entry[5]), defaultPattern: null }
  : entry);

const operations = [];
for (const exam of entries) {
  operations.push({
    ref: db.collection('exams').doc(exam.id),
    data: { ...exam, active: true, requiresPatternConfiguration: !exam.defaultPattern, patternMetadata: null, updatedAt: new Date() },
  });
  for (const subject of exam.subjects) {
    operations.push({
      ref: db.collection('subjects').doc(`${exam.id}_${subject.id}`),
      data: { ...subject, id: subject.id, examId: exam.id, syllabusStatus: 'catalogue-starter', updatedAt: new Date() },
    });
  }
}

for (let start = 0; start < operations.length; start += 400) {
  const batch = db.batch();
  for (const operation of operations.slice(start, start + 400)) batch.set(operation.ref, operation.data, { merge: true });
  await batch.commit();
}
console.log(`Seeded ${entries.length} starter exam identities and subject records. Patterns other than TESCO remain unconfigured.`);
