// Runs one of the local scripts (scripts/local/*.mjs) as a child process and returns its JSON result.
// The Next.js server runs from the project folder, so paths are relative to process.cwd().
import { spawn } from 'node:child_process';
import { join } from 'node:path';

export function runScript(script: string, args: string[], timeoutMs = 15 * 60_000): Promise<Record<string, unknown>> {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [join(process.cwd(), 'scripts', 'local', script), ...args, '--json'], { cwd: process.cwd(), env: process.env });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    p.stderr.on('data', (d) => { out += d; });
    const t = setTimeout(() => p.kill(), timeoutMs);
    p.on('close', (code) => {
      clearTimeout(t);
      const m = out.match(/@@RESULT (.*)\s*$/);
      if (m) { try { resolve(JSON.parse(m[1])); return; } catch { /* fall through */ } }
      resolve({ ok: false, message: `The script stopped (exit code ${code}).`, log: out.slice(-4000) });
    });
  });
}
