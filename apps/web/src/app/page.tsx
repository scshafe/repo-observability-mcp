import { getWorkspaceStatus } from '@/lib/engine';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const status = await getWorkspaceStatus();

  return (
    <div>
      <h1 style={{ fontSize: 24, marginBottom: 24 }}>Workspace Dashboard</h1>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
        <StatCard label="Files" value={status.fileCount} />
        <StatCard label="Symbols" value={status.symbolCount} />
        <StatCard label="Edges" value={status.edgeCount} />
        <StatCard label="Routes" value={status.routeCount} />
        <StatCard label="Projects" value={status.projectCount} />
        <StatCard label="Monorepo" value={status.isMonorepo ? 'Yes' : 'No'} />
      </div>

      <div style={{ marginTop: 32 }}>
        <h2 style={{ fontSize: 18, marginBottom: 12 }}>Index Status</h2>
        <p style={{ color: '#888' }}>
          Root: <code>{status.rootPath}</code>
        </p>
        <p style={{ color: '#888' }}>
          Last indexed: {status.lastIndexedAt ?? 'Never'}
        </p>
        <p style={{ color: '#888' }}>
          Cache: <code>{status.cacheDir}</code>
        </p>
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={{ background: '#111', border: '1px solid #222', borderRadius: 8, padding: 16 }}>
      <div style={{ color: '#888', fontSize: 14, marginBottom: 4 }}>{label}</div>
      <div style={{ fontSize: 28, fontWeight: 600 }}>{value}</div>
    </div>
  );
}
