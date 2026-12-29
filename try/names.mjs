// Everyone who signed up, as a file that Excel and Google Sheets open:   node names.mjs   ->  names.csv
// (add --local to read the local test database). The file holds personal details: do not share it, and delete it after use.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const where = process.argv.includes('--local') ? process.argv.slice(process.argv.indexOf('--local')) : ['--remote'];
const sql = 'SELECT p.name, p.phone, p.source, p.created, count(s.id) AS sets, count(s.video) AS videos FROM people p LEFT JOIN sets s ON s.person = p.id GROUP BY p.id ORDER BY p.created DESC';
const out = execFileSync('npx', ['wrangler', 'd1', 'execute', 'factive-try', ...where, '--json', '--command', process.platform === 'win32' ? `"${sql}"` : sql], { encoding: 'utf8', stdio: ['inherit', 'pipe', 'inherit'], shell: process.platform === 'win32', maxBuffer: 1 << 28 });
const rows = JSON.parse(out.slice(out.indexOf('[')))[0].results;
// a name that starts like a formula must stay text
const cell = v => '"' + String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
const lines = rows.map(r => [cell(r.name), `"=""${String(r.phone).replace(/\D/g, '')}"""`, cell('https://wa.me/' + r.phone), cell(r.source), cell(r.created), r.sets, r.videos].join(','));
writeFileSync('names.csv', '\ufeff' + ['الاسم,الواتساب,رابط المحادثة,المصدر,تاريخ التسجيل (UTC),عدد التحليلات,عدد الفيديوهات', ...lines].join('\r\n') + '\r\n');
console.log(rows.length + ' in names.csv');
