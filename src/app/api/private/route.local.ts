// Local app only: enquiries and newsletter subscribers. Private: never exported to the Bluehost site.
import { savePrivate } from '@/server/db';
export const dynamic = 'force-dynamic';
export async function PUT(req: Request) {
  const body = (await req.json()) as { enquiries?: { ref: string }[]; subscribers?: { email: string }[] };
  try { await savePrivate(body.enquiries, body.subscribers); return Response.json({ ok: true }); }
  catch (e) { return Response.json({ error: (e as Error).message }, { status: 500 }); }
}
