import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import RouteGuard from '@/components/RouteGuard';
import Navigation from '@/components/Navigation';

export const metadata: Metadata = {
  title: 'AI-Roadmap-to-success — Pakistan Exam Preparation',
  description: 'Personalized Pakistan entrance and recruitment exam preparation, practice, mock tests, and progress tracking.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'AI-Roadmap-to-success' },
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};
export const viewport: Viewport = { themeColor: '#635bff', width: 'device-width', initialScale: 1 };

const themeScript = "try{var t=localStorage.getItem('theme')||'light';if(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}";

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="pb-20 md:pb-0 md:pt-16">
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <AuthProvider>
          <RouteGuard>{children}</RouteGuard>
          <Navigation />
        </AuthProvider>
        <script dangerouslySetInnerHTML={{ __html: "if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));" }} />
      </body>
    </html>
  );
}
