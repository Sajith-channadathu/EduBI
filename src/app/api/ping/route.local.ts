// Hosted application only: health check for Railway and Docker (no password, no data in the answer).
import { pool } from '@/server/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  try { await pool().query('SELECT 1'); return Response.json({ ok: true }); }
  catch { return Response.json({ ok: false }, { status: 503 }); }
}
