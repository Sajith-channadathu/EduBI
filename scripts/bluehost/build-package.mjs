// Builds the Bluehost test-site package: a static export of the whole portal, with the
// configuration files Bluehost (Apache) needs, zipped so it can be extracted straight into
// the site's document root. No Node.js or database is needed on Bluehost.
//
//   node scripts/bluehost/build-package.mjs                 -> dist/EduBI-Bluehost-Test.zip (first upload, includes .htaccess)
//   node scripts/bluehost/build-package.mjs --update        -> dist/EduBI-Bluehost-Update.zip (no .htaccess, so password protection is kept)
//   node scripts/bluehost/build-package.mjs --skip-build    -> reuse the existing ./out folder
//
// The local application calls this after writing approved content to src/data/live/exported-state.json.
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import AdmZip from 'adm-zip';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = new Set(process.argv.slice(2));
const update = args.has('--update');
const name = update ? 'EduBI-Bluehost-Update' : 'EduBI-Bluehost-Test';
const dist = join(root, 'dist');
const stage = join(dist, name);

if (!args.has('--skip-build')) {
  console.log('Building the static site…');
  execSync('npx next build', { cwd: root, stdio: 'inherit', env: { ...process.env, EDUBI_TARGET: 'static', NEXT_PUBLIC_EDUBI_MODE: 'static', NEXT_PUBLIC_EDUBI_PAID_APIS: '', NEXT_TELEMETRY_DISABLED: '1' } });
}

mkdirSync(dist, { recursive: true });
if (existsSync(stage)) renameSync(stage, `${stage}-old-${Date.now()}`);
cpSync(join(root, 'out'), stage, { recursive: true });
for (const f of ['index.txt']) if (existsSync(join(stage, f))) renameSync(join(stage, f), join(dist, `${name}-${f}.unused`));

const builtAt = new Date().toISOString();
writeFileSync(join(stage, 'robots.txt'), 'User-agent: *\nDisallow: /\n');
writeFileSync(join(stage, 'edubi-build.json'), JSON.stringify({ name: 'EduBI test site', mode: 'static demonstration', builtAt, paidApis: 'disabled', indexing: 'blocked' }, null, 1));
if (!update) writeFileSync(join(stage, '.htaccess'), readFileSync(join(root, 'scripts', 'bluehost', 'htaccess.txt'), 'utf8'));

// Safety check: nothing secret or private may leave the laptop.
const SECRET = [/sk-ant-[A-Za-z0-9_-]{10,}/, /tvly-[A-Za-z0-9]{10,}/, /BSA[A-Za-z0-9_-]{20,}/, /ANTHROPIC_API_KEY\s*=\s*\S+/, /BRAVE_API_KEY\s*=\s*\S+/, /TAVILY_API_KEY\s*=\s*\S+/, /DATABASE_URL\s*=\s*postgres/i, /postgres(ql)?:\/\/[^\s"']+:[^\s"']+@/];
const files = [];
const walk = (d) => readdirSync(d).forEach((f) => { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : files.push(p); });
walk(stage);
const problems = [];
for (const f of files) {
  const rel = relative(stage, f);
  if (/(^|\/)\.env|\.dump$|\.sql$|\.pem$|\.key$/.test(rel)) problems.push(`${rel}: file type not allowed`);
  if (!/\.(js|html|css|json|txt|htaccess)$|^\.htaccess$/.test(rel)) continue;
  const t = readFileSync(f, 'utf8');
  SECRET.forEach((re) => { if (re.test(t)) problems.push(`${rel}: matches ${re}`); });
}
const exported = JSON.parse(readFileSync(join(root, 'src', 'data', 'live', 'exported-state.json'), 'utf8'));
if (exported.enquiries || exported.subscribers || exported.collections?.enquiries) problems.push('exported-state.json contains enquiry or subscriber records');
if (problems.length) { console.error('Refusing to package:\n  ' + problems.join('\n  ')); process.exit(1); }

const zip = new AdmZip();
zip.addLocalFolder(stage);
const zipPath = join(dist, `${name}.zip`);
zip.writeZip(zipPath);
const size = (statSync(zipPath).size / 1024 / 1024).toFixed(1);
console.log(`\n${zipPath}\n${files.length} files, ${size} MB. Checked: no keys, no database credentials, no enquiry or subscriber records. Indexing blocked (robots.txt, meta robots${update ? '' : ', X-Robots-Tag'}).`);
