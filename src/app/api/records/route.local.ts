// Local app only: save portal records (organisations, projects, articles, ...) after an admin change.
import { saveCollections } from '@/server/db';
import type { Snapshot } from '@/lib/repo';
export const dynamic = 'force-dynamic';
export async function PUT(req: Request) {
  const body = (await req.json()) as { collections?: Snapshot; by?: string };
  if (!body.collections) return Response.json({ error: 'collections missing' }, { status: 400 });
  try { return Response.json(await saveCollections(body.collections, body.by ?? 'local admin')); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 500 }); }
}
