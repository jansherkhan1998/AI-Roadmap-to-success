'use client';

import { EXAM_CATEGORIES, type Exam, type ExamCategory } from '@/lib/catalog';

export default function ExamSelector({
  exams,
  value,
  onChange,
  label = 'Target exam',
  id = 'exam-selector',
}: {
  exams: Exam[];
  value: string;
  onChange: (examId: string) => void;
  label?: string;
  id?: string;
}) {
  const selected = exams.find((exam) => exam.id === value) || exams[0];
  const category: ExamCategory = selected?.category || 'entrance';
  const visible = exams.filter((exam) => exam.category === category);

  function chooseCategory(next: ExamCategory) {
    const first = exams.find((exam) => exam.category === next);
    if (first) onChange(first.id);
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="label">Preparation category</p>
        <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label="Preparation category">
          {EXAM_CATEGORIES.map((item) => (
            <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => chooseCategory(item.id)} className={`rounded-xl border px-3 py-3 text-left text-xs font-semibold ${category === item.id ? 'border-brand bg-brand/10 text-brand' : 'border-slate-200 dark:border-slate-700'}`}>
              {item.label}
            </button>
          ))}
        </div>
      </div>
      <div>
        <label className="label" htmlFor={id}>{label}</label>
        <select id={id} className="input" value={selected?.id || ''} onChange={(event) => onChange(event.target.value)}>
          {Array.from(new Set(visible.map((exam) => exam.subcategory || 'Other tests'))).map((subcategory) => (
            <optgroup key={subcategory} label={subcategory}>
              {visible.filter((exam) => (exam.subcategory || 'Other tests') === subcategory).map((exam) => (
                <option key={exam.id} value={exam.id}>{exam.name}{exam.defaultPattern ? '' : ' — pattern unverified'}</option>
              ))}
            </optgroup>
          ))}
        </select>
        {selected && !selected.defaultPattern && (
          <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">Provisional exam entry: verify or customize its pattern. It does not use the TESCO blueprint.</p>
        )}
      </div>
    </div>
  );
}
