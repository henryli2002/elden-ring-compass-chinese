// Explicit local import. The frontend never fetches remote translations.
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const ref = process.argv[2] ?? 'main';
if (!/^(main|[0-9a-f]{40})$/.test(ref))
  throw Error('Use main or a full commit SHA');
const temp = mkdtempSync(join(tmpdir(), 'compass-zh-'));
try {
  for (const locale of ['engus', 'zhocn']) {
    mkdirSync(join(temp, locale));
    for (const name of [
      'item',
      'menu',
      'item_dlc01',
      'item_dlc02',
      'menu_dlc01',
      'menu_dlc02',
    ]) {
      const file = name + '.msgbnd.dcx.json';
      const res = await fetch(
        'https://raw.githubusercontent.com/elden-ring-data/msg/' +
          ref +
          '/' +
          locale +
          '/' +
          file,
        { signal: AbortSignal.timeout(90000) },
      );
      if (res.status === 404 && name.includes('_dlc')) {
        console.warn('Absent:', locale, file);
        continue;
      }
      if (!res.ok) throw Error(file + ': HTTP ' + res.status);
      writeFileSync(
        join(temp, locale, file),
        new Uint8Array(await res.arrayBuffer()),
      );
    }
  }
  const child = spawnSync(
    process.execPath,
    [fileURLToPath(new URL('./generate.mjs', import.meta.url)), temp],
    { stdio: 'inherit' },
  );
  if (child.error) throw child.error;
  process.exitCode = child.status ?? 1;
} finally {
  rmSync(temp, { recursive: true, force: true });
}
