// Local app only: save the editorial desk and approval workflow state.
import { saveAppState } from '@/server/db';
export const dynamic = 'force-dynamic';
const KEYS = new Set(['desk', 'workflow']);
export async function PUT(req: Request) {
  const body = (await req.json()) as { key?: string; value?: unknown };
  if (!body.key || !KEYS.has(body.key)) return Response.json({ error: 'unknown key' }, { status: 400 });
  try { await saveAppState(body.key, body.value); return Response.json({ ok: true }); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 500 }); }
}
