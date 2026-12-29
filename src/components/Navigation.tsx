'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';
import { Home, BookOpen, Brain, ClipboardList, ChartNoAxesCombined, Settings } from 'lucide-react';

const links = [
  { href: '/dashboard', label: 'Home', Icon: Home },
  { href: '/study', label: 'Study', Icon: BookOpen },
  { href: '/practice', label: 'Practice', Icon: Brain },
  { href: '/mock', label: 'Mock', Icon: ClipboardList },
  { href: '/analytics', label: 'Progress', Icon: ChartNoAxesCombined },
  { href: '/settings', label: 'Settings', Icon: Settings },
];

export default function Navigation() {
  const path = usePathname();
  const { user } = useAuth();
  if (!user || ['/login', '/signup', '/setup'].includes(path) || path === '/') return null;
  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-40 hidden h-16 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 md:block">
        <nav aria-label="Main navigation" className="mx-auto flex h-full max-w-7xl items-center justify-between gap-4 px-6">
          <Link href="/dashboard" className="font-bold text-brand">AI-Roadmap-to-success</Link>
          <div className="flex items-center gap-1">
            {links.map(({ href, label }) => <Link key={href} href={href} className={`rounded-lg px-3 py-2 text-sm font-semibold ${path === href ? 'bg-brand/10 text-brand' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'}`}>{label}</Link>)}
          </div>
        </nav>
      </header>
      <nav aria-label="Mobile navigation" className="fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200 bg-white/95 px-1 pb-[env(safe-area-inset-bottom)] pt-2 backdrop-blur-xl dark:border-slate-800 dark:bg-slate-950/95 md:hidden">
        <div className="mx-auto flex max-w-lg justify-around">
          {links.map(({ href, label, Icon }) => <Link key={href} href={href} className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-2 py-1.5 text-[10px] font-semibold ${path === href ? 'text-brand' : 'text-slate-500'}`}><Icon size={19}/>{label}</Link>)}
        </div>
      </nav>
    </>
  );
}
