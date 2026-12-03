// Local app only: database status for the admin's Local app page.
import { health } from '@/server/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { return Response.json(await health()); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 503 }); }
}
