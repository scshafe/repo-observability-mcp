import { getGraphStats } from '@/lib/engine';

export const dynamic = 'force-dynamic';

export default async function GraphPage() {
  const stats = await getGraphStats();

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 24 }}>Graph Explorer</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16, marginBottom: 32 }}>
        <div style={{ background: '#111', border: '1px solid #222', borderRadius: 8, padding: 16 }}>
          <h3 style={{ margin: '0 0 12px 0', color: '#888', fontSize: 14 }}>Nodes by Kind</h3>
          {stats.nodesByKind.map(({ kind, count }) => (
            <div key={kind} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span style={{ fontFamily: 'monospace' }}>{kind}</span>
              <span style={{ color: '#888' }}>{count}</span>
            </div>
          ))}
        </div>

        <div style={{ background: '#111', border: '1px solid #222', borderRadius: 8, padding: 16 }}>
          <h3 style={{ margin: '0 0 12px 0', color: '#888', fontSize: 14 }}>Edges by Kind</h3>
          {stats.edgesByKind.map(({ kind, count }) => (
            <div key={kind} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0' }}>
              <span style={{ fontFamily: 'monospace' }}>{kind}</span>
              <span style={{ color: '#888' }}>{count}</span>
            </div>
          ))}
        </div>

        <div style={{ background: '#111', border: '1px solid #222', borderRadius: 8, padding: 16 }}>
          <h3 style={{ margin: '0 0 12px 0', color: '#888', fontSize: 14 }}>Top Files by Symbol Count</h3>
          {stats.topFiles.map(({ file, count }) => (
            <div key={file} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', gap: 8 }}>
              <span style={{ fontFamily: 'monospace', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis' }}>{file}</span>
              <span style={{ color: '#888', flexShrink: 0 }}>{count}</span>
            </div>
          ))}
        </div>
      </div>

      <p style={{ color: '#666', fontSize: 14 }}>
        Full interactive graph visualization will be available in a future update.
        For now, use the CLI or MCP tools to explore the graph.
      </p>
    </div>
  );
}
