import { searchSymbols } from '@/lib/engine';

export const dynamic = 'force-dynamic';

export default async function SymbolsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const params = await searchParams;
  const query = params.q ?? '';
  const results = query ? await searchSymbols(query) : [];

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 24 }}>Symbol Search</h1>

      <form method="get" style={{ marginBottom: 24 }}>
        <input
          name="q"
          defaultValue={query}
          placeholder="Search symbols..."
          style={{
            padding: '8px 16px',
            fontSize: 16,
            width: '100%',
            maxWidth: 500,
            background: '#111',
            border: '1px solid #333',
            borderRadius: 8,
            color: '#ededed',
          }}
        />
      </form>

      {results.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #333', textAlign: 'left' }}>
              <th style={{ padding: '8px 12px', color: '#888' }}>Type</th>
              <th style={{ padding: '8px 12px', color: '#888' }}>Name</th>
              <th style={{ padding: '8px 12px', color: '#888' }}>File</th>
              <th style={{ padding: '8px 12px', color: '#888' }}>Score</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r, i) => (
              <tr key={i} style={{ borderBottom: '1px solid #222' }}>
                <td style={{ padding: '8px 12px' }}>
                  <span style={{
                    padding: '2px 8px',
                    borderRadius: 4,
                    fontSize: 12,
                    background: '#1a1a2e',
                    color: '#8888cc',
                  }}>
                    {r.type}
                  </span>
                </td>
                <td style={{ padding: '8px 12px', fontFamily: 'monospace' }}>{r.name}</td>
                <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: '#888' }}>
                  {r.filePath}
                </td>
                <td style={{ padding: '8px 12px', color: '#666' }}>{r.score}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {query && results.length === 0 && (
        <p style={{ color: '#888' }}>No results for &ldquo;{query}&rdquo;</p>
      )}
    </div>
  );
}
