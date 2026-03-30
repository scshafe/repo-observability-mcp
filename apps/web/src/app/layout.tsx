import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Code Insight',
  description: 'Codebase intelligence dashboard',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, fontFamily: 'system-ui, sans-serif', background: '#0a0a0a', color: '#ededed' }}>
        <nav style={{ padding: '16px 24px', borderBottom: '1px solid #222', display: 'flex', gap: 24, alignItems: 'center' }}>
          <strong style={{ fontSize: 18 }}>Code Insight</strong>
          <a href="/" style={{ color: '#888', textDecoration: 'none' }}>Dashboard</a>
          <a href="/graph" style={{ color: '#888', textDecoration: 'none' }}>Graph</a>
          <a href="/routes" style={{ color: '#888', textDecoration: 'none' }}>Routes</a>
          <a href="/symbols" style={{ color: '#888', textDecoration: 'none' }}>Symbols</a>
        </nav>
        <main style={{ padding: '24px' }}>{children}</main>
      </body>
    </html>
  );
}
