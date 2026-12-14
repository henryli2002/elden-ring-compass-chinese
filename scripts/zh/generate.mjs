import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { collect, pair } from './fmg.mjs';
import manual from './manual.json' with { type: 'json' };
import * as data from '../../packages/data/src/generated/index.ts';
const destination = process.argv.indexOf('--output');
const root =
  destination === -1
    ? fileURLToPath(new URL('../..', import.meta.url))
    : path.resolve(process.argv[destination + 1]);
const out = path.join(root, 'apps/web/src/i18n');
const messages = process.argv[2];
if (!messages)
  throw Error(
    'Usage: node scripts/zh/generate.mjs <msg directory or --manual>',
  );
const lookup =
  messages === '--manual'
    ? () => undefined
    : pair(
        await collect(path.join(messages, 'engus')),
        await collect(path.join(messages, 'zhocn')),
      );
const entries = [],
  dictionary = new Map(),
  variants = {},
  collision = new Set();
const counts = {};
function add(type, en, id, scope, isDlc) {
  if (!en || /^\[ERROR\]|^DLC dummy$/.test(en)) return;
  const row = lookup(type, id, en);
  const key = type + ':' + id;
  const override =
    (id === undefined ? undefined : manual[key]) ?? manual[type + '|' + en];
  const cn = override ?? row?.target ?? manual[en];
  const method = override
    ? 'manual'
    : row
      ? id !== undefined && String(id) === row.id
        ? 'id'
        : 'pairedName'
      : cn
        ? 'manual'
        : 'missing';
  const result = (counts[scope] ??= {
    total: 0,
    id: 0,
    pairedName: 0,
    manual: 0,
    missing: 0,
  });
  result.total++;
  result[method]++;
  entries.push({ scope, type, id, en, cn, method, fmgId: row?.id, isDlc });
  if (cn) {
    if (dictionary.has(en) && dictionary.get(en) !== cn) collision.add(en);
    dictionary.set(en, cn);
  }
}
for (const [type, rows] of Object.entries({
  WeaponName: data.WEAPONS,
  ProtectorName: data.ARMOR,
  AccessoryName: data.TALISMANS,
  GoodsName: data.GOODS,
  GemName: data.ASHES_OF_WAR,
  ArtsName: data.ARTS,
}))
  for (const r of rows) add(type, r.name, r.id, type, r.isDlc);
for (const r of data.SPIRIT_ASHES)
  add('GoodsInfo2', r.summonName, r.id, 'summons', r.isDlc);
for (const r of data.BOSSES)
  add('NpcName', r.name, undefined, 'bosses', r.isDlc);
for (const r of data.GRACES)
  add('PlaceName', r.name, undefined, 'graces', r.isDlc);
for (const name of new Set([
  ...data.GRACES.map((r) => r.region),
  ...data.REGIONS.map((r) => r.area),
]))
  add('GR_MenuText', name, undefined, 'areas');
for (const r of data.REGIONS) add('PlaceName', r.name, undefined, 'regions');
for (const r of data.MAP_FRAGMENTS)
  add('PlaceName', r.name, undefined, 'fragments');
for (const r of data.ARCHETYPES)
  add('GR_MenuText', r.name, 288100 + r.id, 'classes');
for (const en of collision) {
  dictionary.delete(en);
  for (const x of entries.filter((e) => e.en === en && e.cn))
    variants[x.type + ':' + (x.id ?? '') + ':' + en] = x.cn;
}
const aliases = Object.fromEntries(
  Object.entries(manual).filter(
    ([k]) => !collision.has(k) && !k.includes('|') && !/^\w+:\d+$/.test(k),
  ),
);
const write = (file, object) => {
  const expected = JSON.stringify(object, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== expected)
      throw Error('Stale translation data: ' + file);
  } else {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, expected);
  }
};
const missing = entries.filter((x) => !x.cn);
const unresolved = [...new Set(missing.map((x) => x.en))].sort();
const matched = entries.length - missing.length;
const summary = {
  fmgPairs: entries.filter(
    (x) => x.method === 'id' || x.method === 'pairedName',
  ).length,
  total: entries.length,
  matched,
  percent: +((matched * 100) / entries.length).toFixed(2),
  missing: missing.length,
  uniqueMissing: unresolved.length,
  collisions: [...collision],
  counts,
};
if (messages !== '--manual' && !entries.some((x) => x.method === 'id'))
  throw Error('No ID pairs validated. Existing translations were preserved.');
write(
  path.join(root, 'scripts/zh/paired.json'),
  entries
    .filter((x) => x.method === 'id' || x.method === 'pairedName')
    .map(({ scope, type, id, en, fmgId }) => ({ scope, type, id, en, fmgId })),
);
write(path.join(out, 'game.json'), {
  ...aliases,
  ...Object.fromEntries(dictionary),
});
write(path.join(out, 'variants.json'), variants);
write(path.join(root, 'scripts/zh/coverage.json'), summary);
write(path.join(root, 'scripts/zh/unmatched.json'), missing);
console.log(summary);
if (
  process.argv.includes('--strict') &&
  (missing.length || collision.size || !summary.fmgPairs)
)
  process.exitCode = 1;
