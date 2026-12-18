'use client';

import { useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/components/AuthProvider';

const OPEN_ROUTES = ['/login', '/signup', '/setup'];

export default function RouteGuard({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  const path = usePathname();
  const router = useRouter();
  const isOpenRoute = OPEN_ROUTES.includes(path);

  useEffect(() => {
    if (loading) return;

    if (!user && !isOpenRoute) {
      router.replace('/login');
    } else if (user && (path === '/login' || path === '/signup')) {
      router.replace('/dashboard');
    }
  }, [user, loading, isOpenRoute, path, router]);

  if (loading || (!user && !isOpenRoute)) {
    return (
      <div className="grid min-h-screen place-items-center text-sm text-slate-500">
        Loading your workspace…
      </div>
    );
  }

  return <>{children}</>;
}
