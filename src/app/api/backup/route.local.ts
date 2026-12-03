// Local app only: back up the database into the backups folder on this computer.
import { runScript } from '@/server/spawn';
export const dynamic = 'force-dynamic';
export async function POST() {
  const r = await runScript('backup.mjs', ['--label', 'admin'], 5 * 60_000);
  return Response.json(r, { status: r.ok ? 200 : 500 });
}
