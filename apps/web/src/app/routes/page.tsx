import { getRoutes } from '@/lib/engine';

export const dynamic = 'force-dynamic';

export default async function RoutesPage() {
  const routes = await getRoutes();

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 24 }}>Routes ({routes.length})</h1>

      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ borderBottom: '1px solid #333', textAlign: 'left' }}>
            <th style={{ padding: '8px 12px', color: '#888' }}>Path</th>
            <th style={{ padding: '8px 12px', color: '#888' }}>Type</th>
            <th style={{ padding: '8px 12px', color: '#888' }}>Methods</th>
            <th style={{ padding: '8px 12px', color: '#888' }}>File</th>
          </tr>
        </thead>
        <tbody>
          {routes.map((route) => (
            <tr key={route.path} style={{ borderBottom: '1px solid #222' }}>
              <td style={{ padding: '8px 12px', fontFamily: 'monospace' }}>{route.path}</td>
              <td style={{ padding: '8px 12px' }}>
                <span style={{
                  padding: '2px 8px',
                  borderRadius: 4,
                  fontSize: 12,
                  background: route.type === 'api' ? '#1a1a2e' : '#1a2e1a',
                  color: route.type === 'api' ? '#6688cc' : '#66cc88',
                }}>
                  {route.type}
                </span>
              </td>
              <td style={{ padding: '8px 12px', color: '#888' }}>
                {route.httpMethods?.join(', ') ?? '-'}
              </td>
              <td style={{ padding: '8px 12px', fontFamily: 'monospace', color: '#888' }}>
                {route.filePath}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
