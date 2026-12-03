// Local app only: export approved content to a Bluehost package (update by default, full on request).
import { runScript } from '@/server/spawn';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { full?: boolean };
  const r = await runScript('export-bluehost.mjs', body.full ? ['--full'] : []);
  return Response.json(r, { status: r.ok ? 200 : 500 });
}
