// Local app only: run one research cycle. Simulation unless paid APIs have been approved (EDUBI_PAID_APIS=approved).
import { runScript } from '@/server/spawn';
export const dynamic = 'force-dynamic';
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { provider?: string; note?: string };
  const provider = (body.provider ?? 'simulation').replace(/[^a-z,]/g, '');
  const r = await runScript('run-cycle.mjs', ['--provider', provider, '--slot', 'manual', ...(body.note ? ['--note', body.note.slice(0, 200)] : [])]);
  return Response.json(r, { status: r.ok ? 200 : r.code === 3 ? 403 : 500 });
}
