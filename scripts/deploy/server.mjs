// Starts hosted EduBI (Railway, Docker Compose, any Linux VPS): runs the migrations, then the Next.js server
// on 0.0.0.0:$PORT. The image is built with EDUBI_TARGET=local, so it is the same full application as the
// Windows laptop app, with the same PostgreSQL store, admin, engine and API routes.
//   node scripts/deploy/server.mjs
// Required: DATABASE_URL, EDUBI_SITE_PASSWORD (the whole site sits behind a password; see src/middleware.local.ts).
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { root } from '../local/lib.mjs';
import { migrate } from './migrate.mjs';

if (!process.env.EDUBI_SITE_PASSWORD && process.env.EDUBI_ALLOW_NO_PASSWORD !== 'yes') {
  console.error('EDUBI_SITE_PASSWORD is not set. The hosted portal and its admin are protected by this password; set it before starting.');
  process.exit(1);
}
await migrate();
const port = process.env.PORT || '3000';
const next = join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
console.log(`[server] starting EduBI on 0.0.0.0:${port} (paid APIs: ${process.env.EDUBI_PAID_APIS === 'approved' ? 'approved' : 'disabled'})`);
const srv = spawn(process.execPath, [next, 'start', '-H', '0.0.0.0', '-p', port], { cwd: root, env: { ...process.env, EDUBI_TARGET: 'local', NEXT_TELEMETRY_DISABLED: '1' }, stdio: 'inherit' });
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => srv.kill(sig));
srv.on('exit', (code) => process.exit(code ?? 0));
