// Keep archive, FMG type and text ID separate. Never interpret a save flag as a text ID.
import { readFileSync, readdirSync } from 'node:fs';
import { join, basename } from 'node:path';
const types = [
  'GoodsName',
  'GoodsInfo2',
  'WeaponName',
  'ProtectorName',
  'AccessoryName',
  'GemName',
  'ArtsName',
  'NpcName',
  'PlaceName',
  'GR_MenuText',
  'MagicName',
];
export const tableOf = (name) => {
  const stem = String(name)
    .split(/[\\/]/)
    .pop()
    .replace(/(?:\.json|\.fmg)+$/i, '');
  const type = types.find(
    (t) => t.toLowerCase() === stem.replace(/_dlc\d+$/i, '').toLowerCase(),
  );
  return type && [type, stem.match(/_dlc\d+$/i)?.[0].toLowerCase() ?? ''];
};
export function readTables(data, file, put) {
  function visit(value, table, id) {
    if (typeof value === 'string') {
      if (
        table &&
        /^\d+$/.test(String(id)) &&
        value.trim() &&
        !value.startsWith('[ERROR]')
      )
        put(...table, Number(id), value.trim());
      return;
    }
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      if (
        value.length === 2 &&
        typeof value[0] === 'number' &&
        typeof value[1] === 'string'
      )
        visit(value[1], table, value[0]);
      else for (const item of value) visit(item, table);
      return;
    }
    const type =
      tableOf(
        value.Name ??
          value.name ??
          value.FileName ??
          value.fileName ??
          value.filename ??
          value.Path ??
          value.path ??
          value.FMGName,
      ) ?? table;
    const key =
      value.ID ??
      value.TextID ??
      value.textId ??
      value.Id ??
      value.id ??
      value.Key ??
      id;
    const label = value.Text ?? value.text ?? value.Value ?? value.value;
    if (typeof label === 'string' && key !== undefined) visit(label, type, key);
    for (const [k, v] of Object.entries(value)) {
      if (typeof v === 'object' || /^\d+$/.test(k))
        visit(v, tableOf(k) ?? type, k);
    }
  }
  visit(data, tableOf(file));
}
export async function collect(dir) {
  const out = new Map();
  for (const rel of readdirSync(dir, { recursive: true }).sort()) {
    if (!/\.(json|fmg)$/i.test(rel)) continue;
    if (/^(menu|item)/i.test(rel) === false && !tableOf(basename(rel)))
      continue;
    const pack =
      rel.match(/(?:menu|item)(?:_dlc\d+)?/i)?.[0].toLowerCase() ?? '';
    function add(type, dlc, id, text) {
      const key = [pack, type, dlc, id].join(':');
      if (out.has(key) && out.get(key) !== text)
        throw Error('Conflicting FMG entry ' + key);
      out.set(key, text);
    }
    const bytes = readFileSync(join(dir, rel));
    if (/\.json$/i.test(rel))
      readTables(
        JSON.parse(bytes.toString('utf8').replace(/^\uFEFF/, '')),
        rel,
        add,
      );
    else {
      const table = tableOf(rel);
      if (!table) continue;
      const { parseFmg } =
        await import('../../packages/extractor/src/formats/fmg.ts');
      const { createRequire } = await import('node:module');
      const { pathToFileURL } = await import('node:url');
      const resolveExtractor = createRequire(
        new URL('../../packages/extractor/package.json', import.meta.url),
      );
      const { Effect } = await import(
        pathToFileURL(resolveExtractor.resolve('effect')).href
      );
      for (const [id, text] of Effect.runSync(parseFmg(bytes)))
        if (text?.trim()) add(...table, id, text.trim());
    }
  }
  if (!out.size) throw Error('No supported FMG records in ' + dir);
  return out;
}
export function pair(en, zh) {
  const byId = new Map(),
    byName = new Map();
  for (const [key, source] of en) {
    const target = zh.get(key);
    if (!target || !/\p{Script=Han}/u.test(target)) continue;
    const [pack, type, dlc, id] = key.split(':');
    const row = { source, target, pack, dlc, type, id };
    byId.set(type + ':' + id, row);
  }
  for (const row of byId.values()) {
    const k = row.type + ':' + row.source;
    if (!byName.has(k)) byName.set(k, []);
    byName.get(k).push(row);
  }
  return function lookup(type, id, en) {
    if (id !== undefined) {
      const m = byId.get(type + ':' + id);
      return m?.source === en ? m : undefined;
    }
    const candidates = byName.get(type + ':' + en) ?? [];
    if (new Set(candidates.map((x) => x.target)).size === 1)
      return candidates[0];
  };
}
