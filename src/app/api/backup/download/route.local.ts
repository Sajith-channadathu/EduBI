// Download a backup of the application data as JSON (the same file Backup-Database.bat writes). Restore it with
// Restore-Database.bat on the laptop, or node scripts/local/restore.mjs <file> against any EduBI database.
// Useful on Railway, where files written inside the container are not on your computer. Contains the private
// enquiry inbox, so it is behind the site password like everything else.
import { pool } from '@/server/db';
export const dynamic = 'force-dynamic';
const TABLES = ['app_records', 'app_record_history', 'app_state', 'app_enquiries', 'app_subscribers', 'app_engine_cycles', 'app_exports', 'app_meta'];
export async function GET() {
  try {
    const data: { kind: string; version: number; createdAt: string; tables: Record<string, unknown[]> } = { kind: 'edubi-local-backup', version: 1, createdAt: new Date().toISOString(), tables: {} };
    for (const t of TABLES) data.tables[t] = (await pool().query(`SELECT * FROM ${t}`)).rows;
    const name = `edubi-${data.createdAt.replace(/[:T]/g, '-').slice(0, 19)}-download.json`;
    return new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' } });
  } catch (e) { return Response.json({ error: (e as Error).message }, { status: 500 }); }
}
