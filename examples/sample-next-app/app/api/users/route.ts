import { getDb } from '../../../lib/db';

export async function GET() {
  const db = getDb();
  return Response.json({ users: [] });
}

export async function POST(request: Request) {
  return Response.json({ created: true });
}
