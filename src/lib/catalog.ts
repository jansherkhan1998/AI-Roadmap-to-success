export type Subject = { id: string; name: string; weight?: number; topics?: string[] };
export type Exam = { id: string; name: string; provider?: string; description?: string; subjects: Subject[]; defaultPattern?: { questionCount: number; durationMinutes: number; negativeMarking: number; weights: Record<string, number> } | null };
export const TESCO: Exam = { id: 'tesco-etea', name: 'TESCO Paid Internship (ETEA)', provider: 'ETEA', description: 'Electrical/Electronics engineering internship test preparation.', subjects: [
 { id: 'electrical-electronics', name: 'Electrical / Electronics Engineering', weight: 70, topics: ['Power distribution (11kV/132kV feeders, line losses, power factor)', 'Transformers', 'Induction and synchronous motors', 'Switchgear and protection', 'Circuit analysis', 'Basic electronics'] },
 { id: 'information-technology', name: 'Information Technology', weight: 10, topics: ['MS Excel formulas and shortcuts', 'MS Word', 'Networking basics', 'Operating systems and hardware'] },
 { id: 'pakistan-studies', name: 'Pakistan Studies', weight: 5, topics: ['Post-1947 history', 'KP and merged districts geography', 'Major hydro and power projects'] },
 { id: 'general-knowledge', name: 'General Knowledge', weight: 5, topics: ['NEPRA, NTDC, WAPDA, PEPCO and DISCOs', 'Capitals and currencies', 'World organizations'] },
 { id: 'islamic-studies', name: 'Islamic Studies', weight: 5, topics: ['Seerah', 'Ghazwat', 'Pillars of Islam', 'Quranic basics'] },
 { id: 'current-affairs', name: 'Current Affairs', weight: 5, topics: ['Pakistan energy sector updates 2025–2026', 'Major global and national events'] }
], defaultPattern: { questionCount: 100, durationMinutes: 120, negativeMarking: 0, weights: { 'electrical-electronics':70, 'information-technology':10, 'pakistan-studies':5, 'general-knowledge':5, 'islamic-studies':5, 'current-affairs':5 } } };
export const STARTER_EXAMS: Exam[] = [TESCO, { id: 'mdcat', name: 'MDCAT', provider: 'PMDC', description: 'Configure the latest official pattern before taking a mock test.', subjects: [], defaultPattern: null }, { id: 'ecat', name: 'ECAT', description: 'Configure the pattern for the selected ECAT authority.', subjects: [], defaultPattern: null }, { id: 'custom', name: 'Custom Entrance Test', subjects: [], defaultPattern: null }];

import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';

// Keep onboarding usable when the catalog has not yet been seeded or Firebase
// temporarily rejects the read. The UI can still offer the built-in starter exams.
export async function getExamCatalog(): Promise<Exam[]> {
  try {
    const snap = await getDocs(collection(db, 'exams'));
    if (snap.empty) return STARTER_EXAMS;
    const remote = snap.docs.map((d) => ({ id: d.id, ...d.data() } as Exam));
    const byId = new Map(remote.map((exam) => [exam.id, exam]));
    return STARTER_EXAMS.map((starter) => byId.get(starter.id) || starter)
      .concat(remote.filter((exam) => !STARTER_EXAMS.some((starter) => starter.id === exam.id)));
  } catch (error) {
    console.error('Exam catalog could not be loaded; using starter catalog.', error);
    return STARTER_EXAMS;
  }
}
