import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Topic Hub',
  description: 'SEO blog topic tracker for delegating content to writers',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
