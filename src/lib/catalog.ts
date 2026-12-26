import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import type { PatternInput } from './exam-pattern';

export type ExamCategory = 'entrance' | 'recruitment';
export type Subject = { id: string; name: string; weight?: number; topics?: string[] };
export type Exam = {
  id: string;
  name: string;
  provider?: string;
  description?: string;
  category: ExamCategory;
  subcategory?: string;
  active?: boolean;
  subjects: Subject[];
  defaultPattern?: PatternInput | null;
};

export const EXAM_CATEGORIES: Array<{ id: ExamCategory; label: string }> = [
  { id: 'entrance', label: 'Entrance Test Preparation' },
  { id: 'recruitment', label: 'Job & Recruitment Test Preparation' },
];

const tescoSubjects: Subject[] = [
  { id: 'electrical-electronics', name: 'Electrical / Electronics Engineering', weight: 70, topics: ['Power distribution (11kV/132kV feeders, line losses, power factor)', 'Transformers', 'Induction and synchronous motors', 'Switchgear and protection', 'Circuit analysis', 'Basic electronics'] },
  { id: 'information-technology', name: 'Information Technology', weight: 10, topics: ['MS Excel formulas and shortcuts', 'MS Word', 'Networking basics', 'Operating systems and hardware'] },
  { id: 'pakistan-studies', name: 'Pakistan Studies', weight: 5, topics: ['Post-1947 history', 'KP and merged districts geography', 'Major hydro and power projects'] },
  { id: 'general-knowledge', name: 'General Knowledge', weight: 5, topics: ['NEPRA, NTDC, WAPDA, PEPCO and DISCOs', 'Capitals and currencies', 'World organizations'] },
  { id: 'islamic-studies', name: 'Islamic Studies', weight: 5, topics: ['Seerah', 'Ghazwat', 'Pillars of Islam', 'Quranic basics'] },
  { id: 'current-affairs', name: 'Current Affairs', weight: 5, topics: ['Pakistan energy sector updates', 'Major global and national events'] },
];

export const TESCO: Exam = {
  id: 'tesco-etea',
  name: 'TESCO Paid Internship (ETEA)',
  provider: 'ETEA',
  category: 'recruitment',
  subcategory: 'ETEA recruitment',
  description: 'TESCO recruitment test preparation. This pattern is not shared with ETEA Engineering admission.',
  subjects: tescoSubjects,
  defaultPattern: {
    questionCount: 100, durationMinutes: 120, negativeMarking: 0,
    weights: { 'electrical-electronics': 70, 'information-technology': 10, 'pakistan-studies': 5, 'general-knowledge': 5, 'islamic-studies': 5, 'current-affairs': 5 },
    correctMarks: 1, unansweredPolicy: 'zero', unansweredPenalty: 0,
  },
};

const subjects = (values: string[]): Subject[] => values.map((name) => ({
  id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name,
}));

function exam(id: string, name: string, provider: string, category: ExamCategory, subcategory: string, subjectNames: string[], description?: string): Exam {
  return {
    id, name, provider, category, subcategory, active: true,
    description: description || 'Subjects are listed for syllabus review. Verify the official pattern before mock use.',
    subjects: subjects(subjectNames), defaultPattern: null,
  };
}

export const STARTER_EXAMS: Exam[] = [
  TESCO,
  exam('nust-net', 'NUST NET', 'NUST', 'entrance', 'University admission', ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English']),
  exam('fast', 'FAST-NUCES Admission Test', 'FAST-NUCES', 'entrance', 'University admission', ['Mathematics', 'Analytical Reasoning', 'English', 'IQ']),
  exam('giki', 'GIKI Admission Test', 'GIKI', 'entrance', 'University admission', ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English']),
  exam('pieas', 'PIEAS Admission Test', 'PIEAS', 'entrance', 'University admission', ['Mathematics', 'Physics', 'Chemistry', 'English']),
  exam('nts-nat', 'NTS NAT', 'NTS', 'entrance', 'University admission', ['Verbal', 'Analytical', 'Quantitative', 'Subject Knowledge']),
  exam('mdcat', 'MDCAT', 'PMDC', 'entrance', 'Medical and dental admission', ['Biology', 'Chemistry', 'Physics', 'English', 'Logical Reasoning']),
  exam('nums', 'NUMS', 'NUMS', 'entrance', 'Medical and dental admission', ['Biology', 'Chemistry', 'Physics', 'English', 'Logical Reasoning']),
  exam('kmu-cat', 'KMU-CAT', 'KMU', 'entrance', 'Medical and dental admission', ['Biology', 'Chemistry', 'Physics', 'English']),
  exam('etea-engineering', 'ETEA Engineering (KPK)', 'ETEA', 'entrance', 'Engineering admission', ['Mathematics', 'Physics', 'Chemistry', 'English'], 'Engineering admission test—separate from TESCO Paid Internship recruitment.'),
  exam('ecat', 'ECAT/UET Admission Test', 'ECAT/UET', 'entrance', 'Engineering admission', ['Mathematics', 'Physics', 'Chemistry', 'Computer Science', 'English']),
  exam('kppsc', 'KPPSC Recruitment Examinations', 'KPPSC', 'recruitment', 'Public service commissions', ['General Knowledge', 'English', 'Pakistan Studies', 'Islamic Studies', 'Post-specific Subjects']),
  exam('custom', 'Custom Entrance Test', 'User-defined', 'entrance', 'Other university-specific tests', [], 'Create a personal practice configuration for a named examination.'),
];

const starterById = new Map(STARTER_EXAMS.map((item) => [item.id, item]));

function normalizeExam(raw: Record<string, unknown>, fallback: Exam | undefined, id: string): Exam {
  const defaultPattern = raw.defaultPattern && typeof raw.defaultPattern === 'object' ? raw.defaultPattern as PatternInput : null;
  return {
    id,
    name: typeof raw.name === 'string' ? raw.name : fallback?.name || id,
    provider: typeof raw.provider === 'string' ? raw.provider : fallback?.provider,
    description: typeof raw.description === 'string' ? raw.description : fallback?.description,
    category: raw.category === 'recruitment' ? 'recruitment' : raw.category === 'entrance' ? 'entrance' : fallback?.category || 'entrance',
    subcategory: typeof raw.subcategory === 'string' ? raw.subcategory : fallback?.subcategory,
    active: raw.active !== false,
    subjects: Array.isArray(raw.subjects) ? raw.subjects as Subject[] : fallback?.subjects || [],
    defaultPattern,
  };
}

export async function getExamCatalog(): Promise<Exam[]> {
  try {
    const [examSnapshot, subjectSnapshot] = await Promise.all([
      getDocs(collection(db, 'exams')),
      getDocs(collection(db, 'subjects')),
    ]);
    if (examSnapshot.empty) return STARTER_EXAMS;

    const subjectsByExam = new Map<string, Subject[]>();
    for (const item of subjectSnapshot.docs) {
      const data = item.data() as Record<string, unknown>;
      if (typeof data.examId !== 'string') continue;
      const subject: Subject = {
        id: typeof data.id === 'string' ? data.id : item.id.split('_').slice(1).join('_') || item.id,
        name: typeof data.name === 'string' ? data.name : item.id,
        weight: typeof data.weight === 'number' ? data.weight : undefined,
        topics: Array.isArray(data.topics) ? data.topics.filter((topic): topic is string => typeof topic === 'string') : [],
      };
      subjectsByExam.set(data.examId, [...(subjectsByExam.get(data.examId) || []), subject]);
    }

    const merged = examSnapshot.docs.map((item) => {
      const fallback = starterById.get(item.id);
      const raw = item.data() as Record<string, unknown>;
      const normalized = normalizeExam(raw, fallback, item.id);
      const remoteSubjects = subjectsByExam.get(item.id);
      if (remoteSubjects?.length) normalized.subjects = remoteSubjects;
      else if (fallback && !normalized.subjects.some((subject) => subject.topics?.length)) normalized.subjects = fallback.subjects;
      return normalized;
    }).filter((item) => item.active);

    for (const starter of STARTER_EXAMS) {
      if (!merged.some((item) => item.id === starter.id)) merged.push(starter);
    }
    return merged;
  } catch (error) {
    console.error('Exam catalog could not be loaded; using starter catalog.', error);
    return STARTER_EXAMS;
  }
}
