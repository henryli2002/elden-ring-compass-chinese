// Run with Bun on Windows. Read only text resources and archive indices.
// No writes to the game installation. No save or process access.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { resolve, join, relative, isAbsolute } from 'node:path';
import {
  ER_ARCHIVE_KEYS,
  ER_GAME_INFO,
} from '@elden-ring-compass/vendored-data';
import { parseBhd5, decryptAesRanges } from './src/formats/bhd5.ts';
import { erPathHash } from './src/formats/path-hash.ts';
import { decryptBhdHeader } from './src/crypto/rsa.ts';
import { Effect } from 'effect';
import { dcxDecompress } from './src/formats/dcx.ts';
import { parseBnd4 } from './src/formats/bnd4.ts';
import { parseFmg } from './src/formats/fmg.ts';
import { ITEM_MSGBNDS, MENU_MSGBNDS } from './src/game/fmg-tables.ts';
import { tableOf } from '../../scripts/zh/fmg.mjs';

if (process.argv.length !== 4)
  throw Error(
    'bun packages/extractor/export-zh.mjs <Game> <new outside directory>',
  );
const game = resolve(process.argv[2]),
  out = resolve(process.argv[3]);
const rel = relative(game, out);
if (existsSync(out) || !(isAbsolute(rel) || /^\.\.[\\/]/.test(rel)))
  throw Error('Choose a new directory outside the game.');
const dll = readdirSync(game).find((f) => /^oo2core_\d+_win64\.dll$/i.test(f));
if (!dll) throw Error('Game Oodle DLL not found');
// Reuse the extractor's archive readers without running its in-place unpack stage.
const files = [...ITEM_MSGBNDS, ...MENU_MSGBNDS];
const wanted = new Set(
  ['engus', 'zhocn'].flatMap((locale) =>
    files.map((file) => erPathHash('/msg/' + locale + '/' + file)),
  ),
);
const locations = new Map();
for (const archive of ER_GAME_INFO.archives) {
  if (!/^(Data[0-9]+|DLC[0-9]*)$/i.test(archive)) continue;
  const header = join(game, archive + '.bhd');
  if (!existsSync(header)) continue;
  const raw = new Uint8Array(readFileSync(header));
  const plain = new TextDecoder().decode(raw.subarray(0, 4)) === 'BHD5';
  const entries = parseBhd5(
    plain ? raw : decryptBhdHeader(raw, ER_ARCHIVE_KEYS[archive]),
  );
  for (const entry of entries)
    if (wanted.has(entry.hash)) locations.set(entry.hash, { entry, archive });
  if (locations.size === wanted.size) break;
}
async function readMessages(locale, file) {
  const hit = locations.get(erPathHash('/msg/' + locale + '/' + file));
  if (hit) {
    const { entry, archive } = hit;
    const slab = Bun.file(join(game, archive + '.bdt')).slice(
      entry.offset,
      entry.offset + entry.paddedSize,
    );
    const bytes = new Uint8Array(await slab.arrayBuffer());
    if (entry.aes) decryptAesRanges(bytes, entry.aes);
    return bytes;
  }
  const path = join(game, 'msg', locale, file);
  if (existsSync(path)) return new Uint8Array(readFileSync(path));
  if (!file.includes('_dlc')) throw Error('Missing message archive ' + path);
}
const result = [];
for (const locale of ['engus', 'zhocn']) {
  for (const file of files) {
    const src = await readMessages(locale, file);
    if (!src) continue;
    const bytes = await Effect.runPromise(dcxDecompress(src, join(game, dll)));
    const tables = {};
    for (const part of Effect.runSync(parseBnd4(bytes))) {
      const name = part.name?.split(/[\\/]/).pop();
      if (!name || !tableOf(name)) continue;
      tables[name] = Object.fromEntries(Effect.runSync(parseFmg(part.bytes)));
    }
    if (!Object.keys(tables).length)
      throw Error('No supported tables in ' + file);
    result.push({ locale, file, tables });
  }
}
mkdirSync(out);
for (const { locale, file, tables } of result) {
  mkdirSync(join(out, locale), { recursive: true });
  writeFileSync(join(out, locale, file + '.json'), JSON.stringify(tables), {
    flag: 'wx',
  });
}
console.log('Exported', result.length, 'local message archives to', out);
