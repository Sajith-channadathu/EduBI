// Local app only: everything the browser needs to start, read from PostgreSQL.
import { loadState } from '@/server/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { return Response.json(await loadState()); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 503 }); }
}
