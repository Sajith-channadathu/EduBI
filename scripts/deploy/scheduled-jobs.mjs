// Scheduled jobs for hosted EduBI: daily research cycles and a daily database backup.
//
//   node scripts/deploy/scheduled-jobs.mjs cycle [--slot morning|midday|evening]
//       One research cycle, then exit. Without --slot, the slot follows the time in EDUBI_TIMEZONE
//       (default Asia/Dubai). This is the command the Railway cron service runs.
//   node scripts/deploy/scheduled-jobs.mjs backup
//       One backup (pg_dump + JSON) into EDUBI_BACKUP_DIR, keeping the newest EDUBI_BACKUP_KEEP (default 14).
//   node scripts/deploy/scheduled-jobs.mjs loop
//       Stays running and does both on a timetable (Docker Compose "scheduler" service): cycles at
//       EDUBI_CYCLE_TIMES (default 07:00,12:30,18:30) and a backup at EDUBI_BACKUP_TIME (default 02:00),
//       all in EDUBI_TIMEZONE.
//
// Cycles run in simulation mode (no cost) unless EDUBI_PAID_APIS=approved and EDUBI_CYCLE_PROVIDER names a paid
// provider. They are skipped when "Pause automation" is on in the admin, exactly as on the laptop.
import { backup, prune } from '../local/backup.mjs';
import { runLocalCycle } from '../local/run-cycle.mjs';
import { migrate } from './migrate.mjs';

const tz = process.env.EDUBI_TIMEZONE || 'Asia/Dubai';
const provider = process.env.EDUBI_CYCLE_PROVIDER || 'simulation';
const keep = Number(process.env.EDUBI_BACKUP_KEEP || 14);
const cycleTimes = (process.env.EDUBI_CYCLE_TIMES || '07:00,12:30,18:30').split(',').map((s) => s.trim()).filter(Boolean);
const backupTime = process.env.EDUBI_BACKUP_TIME || '02:00';

/** The current time in the editorial time zone as HH:MM. */
function localHHMM(d = new Date()) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
}
function slotFor(hhmm) {
  const h = Number(hhmm.slice(0, 2));
  return h < 11 ? 'morning' : h < 16 ? 'midday' : 'evening';
}
const log = (m) => console.log(`[${new Date().toISOString()}] ${m}`);

async function cycle(slot) {
  slot ??= slotFor(localHHMM());
  log(`research cycle: slot ${slot}, provider ${provider}`);
  const r = await runLocalCycle({ provider, slot });
  if (r.log) console.log(String(r.log).trim().split('\n').slice(-15).join('\n'));
  log(r.ok ? (r.skipped ? r.message : `saved ${r.id}: ${r.candidates} candidates, ${r.featured} featured recommendations`) : `failed: ${r.message}`);
  return r.ok;
}

async function dailyBackup() {
  log('database backup');
  const files = await backup('scheduled');
  prune(keep);
  log(`backup done: ${files.join(', ')}`);
}

async function loop() {
  log(`scheduler started: cycles at ${cycleTimes.join(', ')}, backup at ${backupTime} (${tz}), provider ${provider}`);
  let last = '';
  for (;;) {
    const now = localHHMM();
    if (now !== last) {
      last = now;
      try {
        if (cycleTimes.includes(now)) await cycle(slotFor(now));
        if (now === backupTime) await dailyBackup();
      } catch (e) { log(`job failed: ${e.message}`); }
    }
    await new Promise((r) => setTimeout(r, 20_000));
  }
}

const [cmd = 'cycle', ...rest] = process.argv.slice(2);
const slotArg = rest.includes('--slot') ? rest[rest.indexOf('--slot') + 1] : undefined;
try {
  await migrate({ quiet: true });
  if (cmd === 'cycle') process.exit((await cycle(slotArg)) ? 0 : 1);
  else if (cmd === 'backup') { await dailyBackup(); process.exit(0); }
  else if (cmd === 'loop') await loop();
  else { console.error(`Unknown command "${cmd}". Use cycle, backup or loop.`); process.exit(2); }
} catch (e) {
  log(`failed: ${e.message}`);
  process.exit(1);
}
