import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'DocView — Universal Document Viewer',
  description: 'Universal, reusable, cross-platform document viewing infrastructure',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="h-screen w-screen overflow-hidden bg-[#323639] dark:bg-[#1e1e1e]">
        {children}
      </body>
    </html>
  );
}

