import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/jetbrains-mono';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: { default: 'Fleet Guard', template: '%s | Fleet Guard' },
  description: 'AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform',
  keywords: ['road safety', 'AI', 'hazard detection', 'V2V', 'speed intelligence', 'driver safety'],
  authors: [{ name: 'Fleet Guard Team' }],
  icons: { icon: '/fleet-guard.png', apple: '/fleet-guard.png' },
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    siteName: 'Fleet Guard',
    title: 'Fleet Guard - Intelligent Road Safety Platform',
    description: 'AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform',
  },
  twitter: {
    card: 'summary',
    title: 'Fleet Guard',
    description: 'AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform',
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#0a0f1a' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0f1a' },
  ],
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-text-primary antialiased">
        {children}
      </body>
    </html>
  );
}



