import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readTables, pair } from './fmg.mjs';
import {
  category,
  t,
  getLanguage,
  selectLanguage,
  matches,
  matchesRow,
  rowName,
} from '../../apps/web/src/i18n/text.ts';
import {
  BOSSES,
  GRACES,
  REGIONS,
} from '../../packages/data/src/generated/index.ts';
import coverage from './coverage.json' with { type: 'json' };
import unmatched from './unmatched.json' with { type: 'json' };

test('默认中文和用户指定的七项术语', () => {
  assert.equal(getLanguage(), 'zh-CN');
  for (const [en, zh] of Object.entries({
    'Site of Grace': '赐福',
    Limgrave: '宁姆格福',
    'Mimic Tear': '仿身泪滴',
    'Magic Scorpion Charm': '魔力对蝎',
    'Fingerslayer Blade': '猎杀指头刀',
    'Starlight Shards': '星光碎片',
    'Amber Starlight': '琥珀星光',
  })) {
    assert.equal(t(en), zh);
    assert.ok(matches(en, zh));
    assert.ok(matches(en, en.toUpperCase()));
  }
  assert.equal(t(null), null);
});
test('语言切换、英文回显和双语检索', () => {
  globalThis.document = { documentElement: {} };
  try {
    selectLanguage('en');
    assert.equal(t('Ranni'), 'Ranni');
    assert.equal(document.documentElement.lang, 'en');
    assert.ok(matches('Ranni', '菈妮'));
    assert.ok(matches('Ranni’s Rise', "Ranni's"));
    assert.ok(matchesRow('Mimic Tear Ashes', { id: 0 }, '仿身泪滴'));
    assert.equal(
      rowName('Dagger', { attackPhysical: 1, id: 1000000 }),
      'Dagger',
    );
    assert.equal(category('Dagger'), 'Dagger');
    assert.equal(
      t('Before you defeat Godrick the Grafted'),
      'Before you defeat Godrick the Grafted',
    );
  } finally {
    selectLanguage('zh-CN');
    delete globalThis.document;
  }
  assert.equal(category('Dagger'), '短剑');
  assert.equal(rowName('Dagger', { attackPhysical: 1, id: 1000000 }), '匕首');
  assert.equal(
    t('Before you defeat Godrick the Grafted'),
    '在击败“接肢”葛瑞克之前',
  );
  assert.equal(t('2 selected pins on this map'), '此地图有 2 个已选标记');
});
test('不同档案、名称类型与 DLC 后缀分别按文本编号配对', () => {
  function table(json) {
    const out = new Map();
    readTables(json, 'item.msgbnd.dcx.json', (type, dlc, id, value) =>
      out.set(['item', type, dlc, id].join(':'), value),
    );
    return out;
  }
  const en = table({
    'WeaponName.fmg': { 123: 'Same', 456: 'Same' },
    GoodsName: { 123: 'Same' },
    'WeaponName_dlc01.fmg': [[789, 'New']],
    NpcName: { 1: 'Boss', 2: 'Boss' },
  });
  const zh = table([
    {
      Name: 'x\\WeaponName.fmg',
      Entries: [
        { ID: 123, Text: '甲' },
        { ID: 456, Text: '乙' },
      ],
    },
    { name: 'GoodsName', entries: [{ id: 123, text: '丙' }] },
    { fileName: 'WeaponName_dlc01.fmg', Entries: { 789: '丁' } },
    { name: 'NpcName', Entries: { 1: '首领', 2: '首领' } },
  ]);
  const find = pair(en, zh);
  assert.equal(find('WeaponName', 456, 'Same').target, '乙');
  assert.equal(find('GoodsName', 123, 'Same').target, '丙');
  assert.equal(find('WeaponName', 789, 'New').target, '丁');
  assert.equal(find('NpcName', undefined, 'Boss').target, '首领');
  assert.equal(find('WeaponName', undefined, 'Same'), undefined);
  assert.equal(find('GoodsName', 123, 'Other'), undefined);
  assert.equal(find('GoodsName', 456, 'Same'), undefined);
  assert.equal(
    pair(en, table({ 'WeaponName.fmg': { 789: '基础' } }))(
      'WeaponName',
      789,
      'New',
    ),
    undefined,
  );
});
test('本体和 DLC 的首领、赐福、区域有中文显示名和搜索结果', () => {
  for (const row of [...BOSSES, ...GRACES, ...REGIONS]) {
    if (!row.name) continue;
    assert.match(t(row.name), /\p{Script=Han}/u, row.name);
    assert.ok(matches(row.name, t(row.name)));
  }
});
test('地图清单与实际切片数一致', () => {
  const root = new URL(
    '../../packages/data/images/map-tiles/',
    import.meta.url,
  );
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', root)));
  for (const map of manifest.maps)
    for (const layer of map.layers) {
      const dir = new URL(map.id + '/' + layer.id + '/', root);
      // The extractor counts source cells at native zoom. Lower zooms are composites.
      for (let z = 0; z <= manifest.maxNativeZoom; z++) {
        const count = readdirSync(new URL(z + '/', dir), {
          recursive: true,
        }).filter((p) => p.endsWith('.webp')).length;
        assert.ok(count > 0);
        if (z === manifest.maxNativeZoom) assert.equal(count, layer.tileCount);
      }
    }
});
test('统计报告没有漏算未匹配项', () => {
  assert.equal(unmatched.length, coverage.missing);
  assert.equal(
    new Set(unmatched.map((x) => x.en)).size,
    coverage.uniqueMissing,
  );
  assert.equal(coverage.total, coverage.missing + coverage.matched);
  for (const row of Object.values(coverage.counts))
    assert.equal(row.total, row.id + row.pairedName + row.manual + row.missing);
});

test('生成流程区分同名的首领和赐福，支持只读复验', async () => {
  const { mkdtempSync, rmSync, writeFileSync, mkdirSync } =
    await import('node:fs');
  const { execFileSync } = await import('node:child_process');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const { fileURLToPath } = await import('node:url');
  const dir = mkdtempSync(join(tmpdir(), 'compass-test-'));
  try {
    for (const locale of ['engus', 'zhocn']) {
      mkdirSync(join(dir, locale));
      const zh = locale === 'zhocn';
      writeFileSync(
        join(dir, locale, 'item.msgbnd.dcx.json'),
        JSON.stringify({
          'WeaponName.fmg': { 1000000: zh ? '示例物品' : 'Dagger' },
          'NpcName.fmg': { 1: zh ? '首领甲' : 'Godrick the Grafted' },
          'PlaceName.fmg': { 2: zh ? '地点甲' : 'Godrick the Grafted' },
        }),
      );
    }
    const args = [
      fileURLToPath(new URL('./generate.mjs', import.meta.url)),
      dir,
      '--output',
      dir,
    ];
    execFileSync(process.execPath, args);
    execFileSync(process.execPath, [...args, '--check']);
    const read = (file) =>
      JSON.parse(readFileSync(join(dir, 'apps/web/src/i18n', file), 'utf8'));
    assert.equal(read('game.json').Dagger, '示例物品');
    assert.equal(read('game.json')['Godrick the Grafted'], undefined);
    assert.equal(
      read('variants.json')['PlaceName::Godrick the Grafted'],
      '地点甲',
    );
    assert.equal(
      read('variants.json')['NpcName::Godrick the Grafted'],
      '首领甲',
    );
  } finally {
    rmSync(dir, { force: true, recursive: true });
  }
});

test('地图提示、统计与附近物品的动态数值', () => {
  assert.equal(t('1 / 10 used · 3 unused'), '已用 1 / 10 · 未用 3');
  assert.equal(t('3 / 12 - (25% defeated)'), '已击败 3 / 12（25%）');
  assert.equal(
    t('3 items within 200m — click to pin on the map.'),
    '200 米内有 3 件物品，点击即可在地图上标记。',
  );
  assert.equal(
    t('2 pins on Land of Shadow — switch'),
    '幽影之地有 2 个标记，点击切换',
  );
  assert.equal(
    t('20m NE · Drop · approx. area 50% · owned'),
    '20 米 东北 · 掉落 · 大致范围 50% · 已持有',
  );
});
