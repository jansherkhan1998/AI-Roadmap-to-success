import Link from 'next/link';

export default function Home() {
  return (
    <main className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-6xl items-center px-4 py-12">
      <section className="grid w-full items-center gap-10 lg:grid-cols-2">
        <div className="space-y-6">
          <p className="text-sm font-bold uppercase tracking-[0.18em] text-brand">Pakistan exam preparation</p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Plan, practise, and prepare with a clear roadmap.</h1>
          <p className="max-w-xl text-base leading-7 text-slate-600 dark:text-slate-300">Entrance and recruitment preparation with exam-specific catalogues, study resources, MCQ practice, timed mock exams, and progress tracking. Each exam keeps its own verified or provisional configuration.</p>
          <div className="flex flex-wrap gap-3">
            <Link href="/signup" className="btn">Create free account</Link>
            <Link href="/login" className="btn btn-secondary">Sign in</Link>
          </div>
          <p className="text-xs text-slate-500">AI-generated practice and study content is labelled and is not official examination content.</p>
        </div>
        <div className="card grid gap-4 sm:grid-cols-2">
          {[
            ['Study', 'Explore exam and subject resources with completion tracking.'],
            ['Practice', 'Use question-bank or clearly labelled AI practice MCQs.'],
            ['Mock exams', 'Timed tests with immutable configuration snapshots.'],
            ['Progress', 'Review attempts, weighted accuracy, and saved mistakes.'],
          ].map(([title, text]) => <div key={title} className="rounded-xl bg-slate-50 p-4 dark:bg-slate-800/60"><h2 className="font-bold text-brand">{title}</h2><p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{text}</p></div>)}
        </div>
      </section>
    </main>
  );
}
