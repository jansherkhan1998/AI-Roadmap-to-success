import type { Metadata, Viewport } from 'next';
import './globals.css';
import { AuthProvider } from '@/components/AuthProvider';
import RouteGuard from '@/components/RouteGuard';
import Navigation from '@/components/Navigation';

export const metadata: Metadata = {
  title: 'Roadmap to Success — AI Exam Preparation',
  description: 'Your personalized workspace for competitive exam preparation, practice and progress tracking.',
  manifest: '/manifest.json',
  appleWebApp: { capable: true, statusBarStyle: 'default', title: 'Roadmap to Success' },
  icons: { icon: '/icon.svg', apple: '/icon.svg' },
};
export const viewport: Viewport = { themeColor: '#635bff', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="pb-20 md:pb-0">
        <AuthProvider>
          <RouteGuard>{children}</RouteGuard>
          <Navigation />
        </AuthProvider>
        <script dangerouslySetInnerHTML={{ __html: "if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(console.error));" }} />
      </body>
    </html>
  );
}
