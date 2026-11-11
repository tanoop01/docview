import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'DocView Next.js Integration Demo',
  description: 'Demonstrating @docview/react SDK',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, fontFamily: 'sans-serif', background: '#0f172a', color: '#fff' }}>
        {children}
      </body>
    </html>
  );
}
