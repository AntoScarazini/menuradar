import { readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const dir = new URL('.', import.meta.url).pathname;
let failed = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.e2e.mjs')).sort()) {
  console.log(`\n▶ ${f}`);
  try { execFileSync('node', [dir + f], { stdio: 'inherit', timeout: 180000 }); } catch { failed++; }
}
console.log(failed ? `\n${failed} archivo(s) e2e fallaron` : '\nTodos los e2e pasaron');
process.exit(failed ? 1 : 0);
