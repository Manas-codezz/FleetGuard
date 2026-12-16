import type { Metadata, Viewport } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import '@/styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
  weight: ['300', '400', '500', '600', '700', '800'],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
  weight: ['400', '500', '600'],
});

export const metadata: Metadata = {
  title: 'ROADGUARD 360',
  description: 'AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform',
  keywords: ['road safety', 'AI', 'hazard detection', 'V2V', 'speed intelligence', 'driver safety'],
  authors: [{ name: 'ROADGUARD 360 Team' }],
  creator: 'ROADGUARD 360',
  publisher: 'ROADGUARD 360',
  robots: 'index, follow',
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://roadguard360.com',
    siteName: 'ROADGUARD 360',
    title: 'ROADGUARD 360 - Intelligent Road Safety Platform',
    description: 'AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'ROADGUARD 360 Dashboard',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ROADGUARD 360',
    description: 'AI-Powered Intelligent Road Safety and Predictive Hazard Management Platform',
    images: ['/og-image.png'],
  },
  verification: {
    google: 'google-site-verification-code',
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
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.json" />
      </head>
      <body className="min-h-screen bg-background text-text-primary antialiased">
        {children}
      </body>
    </html>
  );
}



