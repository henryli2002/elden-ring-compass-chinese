import variants from './variants.json' with { type: 'json' };
import ui from './ui.json' with { type: 'json' };
import quests from './quests.json' with { type: 'json' };
import game from './game.json' with { type: 'json' };

export type Language = 'zh-CN' | 'en';
export const storageKey = 'compass-language';
let language: Language = 'zh-CN';
export const getLanguage = () => language;
export function selectLanguage(next: Language) {
  if (typeof document === 'undefined') return;
  language = next;
  document.documentElement.lang = next;
  document.title = t('Elden Ring Compass');
}

const catalog = new Map(Object.entries<string>({ ...ui, ...quests, ...game }));
const folded = new Map(Array.from(catalog, ([k, v]) => [k.toLowerCase(), v]));
const exact = (s: string) => catalog.get(s) ?? folded.get(s.toLowerCase());

// Match complete display messages only. Variable portions are independent labels,
// including quest decisions and their prerequisites. IDs never go through this layer.
const patterns: [RegExp, string][] = [
  [/^([\d.]+)% complete$/, '完成度 $1%'],
  [/^(\d+)h (\d+)m$/, '$1 小时 $2 分钟'],
  [/^([\d /]+) used · (\d+) unused$/, '已用 $1 · 未用 $2'],
  [/^(\d+) \/ (\d+) - \((\d+)% defeated\)$/, '已击败 $1 / $2（$3%）'],
  [
    /^Nothing (placeable|uncollected) within (\d+)m\. Try a wider radius\.$/,
    '$2 米内没有$1，请扩大搜索范围。',
  ],
  [
    /^(\d+) items? within (\d+)m — click to pin on the map\.$/,
    '$2 米内有 $1 件物品，点击即可在地图上标记。',
  ],
  [/^(\d+) pins? on (.+) — switch$/, '$2有 $1 个标记，点击切换'],
  [/^(.+) is hostile$/, '$1已敌对'],
  [/^(.+) \+(\d+)$/, '$1 +$2'],
  [/^(\d+)s$/, '$1 秒'],
  [/^(.+?) ([+*-].*\d.*)$/, '$1 $2'],
  [/^Defeat (.+)$/i, '击败$1'],
  [/^Before you (.+)$/i, '在$1之前'],
  [/^Before: (.+)$/i, '在$1之前'],
  [/^After: (.+)$/, '前提：$1'],
  [/^Waiting on: (.+)$/, '尚需：$1'],
  [/^Closes if: (.+)$/, '失效条件：$1'],
  [/^Closes once you (.+)$/, '一旦$1便无法继续'],
  [/^Closed by: (.+) \(already done\)\.$/, '已锁定，已完成：$1。'],
  [/^Closed: (.+)\.$/, '已锁定：$1。'],
  [/^Not taken — you (.+)\.$/, '未选择此路线，$1。'],
  [/^This ended the questline\. (.+)$/, '支线在此结束。$1'],
  [/^Questline ended: (.+)$/, '支线已结束：$1'],
  [/^Unreachable: “(.+)” is locked$/, '无法继续：“$1”已锁定'],
  [/^Chose “(.+)”(?: \((.+)\))?$/i, '已选择“$1”$2'],
  [/^Choose “(.+)” \((.+)\)$/i, '选择“$1”（$2）'],
  [/^(.+) is dead$/, '$1已死亡'],
  [/^(.+) is permanently hostile$/, '$1已永久敌对'],
  [/^Missed: (.+?)\. (.+)$/, '已错过：$1。$2'],
  [/^(.+) The questline continues\.$/, '$1 支线仍可继续。'],
  [
    /^Do it before you (.+?), or you’ll miss it\.(?: (.+))?$/,
    '请在$1之前完成，以免错过。$2',
  ],
  [/^,? ?or you’ll miss: (.+?)\.?$/, '否则将错过：$1'],
  [/^— “(.+)” can no longer happen\.$/, '——已无法完成“$1”。'],
  [/^— closes off (.+)$/, '——将无法继续：$1'],
  [/^Unlocks (.+)$/, '解锁$1'],
  [/^In progress — (\d+\/\d+)(?:, next: (.+))?$/, '进行中 · $1 $2'],
  [/^Not started — follow (.+)’s questline$/, '未开始，请推进$1的支线'],
  [/^Follow (.+)’s questline$/, '推进$1的支线'],
  [/^Locked out — (.+)$/, '已锁定：$1'],
  [/^How to get (.+)$/, '如何达成$1'],
  [/^(.+) wiki$/, '$1百科'],
  [/^(.+) — Elden Ring Wiki$/, '$1 — 艾尔登法环百科'],
  [/^(.+) — by (.+)$/, '$1 — 作者 $2'],
  [/^(.+) \(from your save\)$/, '$1（根据存档）'],
  [
    /^Game data extracted from eldenring.exe v(.+) \(executable build version\)$/,
    '游戏数据提取自 eldenring.exe v$1（程序版本）',
  ],
  [/^Game data · v(.+)$/, '游戏数据 · v$1'],
  [/^(\d+) bosses in the game$/, '游戏中共有 $1 位首领'],
  [/^(.+)% defeated\)$/, '$1% 已击败）'],
  [/^(\d+) items?, hidden by your other filters$/, '$1 项已被其他条件隐藏'],
  [/^(\d+) items?$/, '$1 项'],
  [/^(\d+) selected pins? on this map$/, '此地图有 $1 个已选标记'],
  [/^Failed to load map: (.+)$/, '加载地图失败：$1'],
  [/^([\d,]+) runes on the ground$/, '遗失了 $1 卢恩'],
  [/^([\d,]+) runes waiting to be recovered$/, '有 $1 卢恩待取回'],
  [/^(\d+)m ([NESW]+)$/, '$1 米 $2'],
  [/^(.+) (\d+)%$/, '$1 $2%'],
  [/^(.+) charges$/, '$1 次'],
  [/^(.+) flask level$/, '圣杯瓶等级 $1'],
  [/^from boss (.+)$/, '击败$1获得'],
  [/^in (.+)$/, '位于$1'],
  [/^base (.+)$/, '基础值 $1'],
  [/^(.+) load$/, '负重（$1）'],
  [
    /^Max (.+) as saved \(base (.+) before equipment and buffs\)$/,
    '存档中的$1上限（不计装备和增益时为 $2）',
  ],
  [/^Best (.+) weapon you own$/, '已持有的最佳$1武器'],
  [/^best fit at a (.+) stat spread$/, '最适合$1配点'],
  [/^Aim for \((.+)\)$/, '目标武器（$1）'],
  [/^\+(\d+) AR over your best owned$/, '比已持有的最佳武器高 $1 攻击力'],
  [/^Seeded from the (.+) build\.$/, '以$1流派为初始配点。'],
  [/^Reset to the (.+) build$/, '重置为$1流派'],
  [/^Soft cap at (\d+)$/, '收益递减节点：$1'],
  [
    /^your main damage stat \((\d+) to target\)$/,
    '主要输出能力值（距目标还差 $1）',
  ],
  [/^· fits (.+)$/, '· 适合$1'],
  [/^· (\d+) unlabeled$/, '· $1 项未知效果'],
  [/^(.+) \(([^()]+)\)$/, '$1（$2）'],
  [/^(.+)\.$/, '$1。'],
];
export function chinese(source: string, depth = 0): string {
  const s = source.trim();
  if (!s || depth > 9) return source;
  const known = exact(s);
  if (known !== undefined) return known;
  const translate = (part: string) => chinese(part, depth + 1);
  if (s.includes(' · ') && !s.includes(' used · '))
    return s.split(' · ').map(translate).join(' · ');
  if (s.includes('\n')) return s.split('\n').map(translate).join('\n');
  for (const [pattern, format] of patterns) {
    const m = pattern.exec(s);
    if (m)
      return format.replace(/\$(\d)/g, (_, i: string) =>
        translate(m[Number(i)] ?? ''),
      );
  }
  for (const sep of [' · ', '; ', ' & ', ', ', ': ']) {
    if (s.includes(sep))
      return s
        .split(sep)
        .map(translate)
        .join(sep === '; ' ? '；' : sep === ', ' ? '、' : sep);
  }
  if (s.startsWith('· ')) return '· ' + translate(s.slice(2));
  return source;
}
const byRow: Readonly<Record<string, string>> = variants;
function variant(name: string, row: unknown, summon: boolean) {
  if (
    !row ||
    typeof row !== 'object' ||
    !('id' in row) ||
    typeof row.id !== 'number'
  )
    return;
  if ('type' in row && row.type === 'grace') return byRow['PlaceName::' + name];
  if (('type' in row && row.type === 'boss') || 'defeated' in row)
    return byRow['NpcName::' + name];
  if ('isDungeon' in row) return byRow['PlaceName::' + name];
  const type = summon
    ? 'GoodsInfo2'
    : 'attackPhysical' in row || 'affinity' in row
      ? 'WeaponName'
      : 'negationPhysical' in row
        ? 'ProtectorName'
        : 'conflicts' in row
          ? 'AccessoryName'
          : 'armamentCategories' in row
            ? 'GemName'
            : 'GoodsName';
  return byRow[type + ':' + String(row.id) + ':' + name];
}
export function rowName(name: string, row: unknown, summon = false) {
  return language === 'en'
    ? name
    : (variant(name, row, summon) ?? chinese(name));
}
export function matchesRow(
  value: unknown,
  row: unknown,
  query: string,
  summon = false,
) {
  const name = String(value ?? '');
  const translated = variant(name, row, summon);
  return translated
    ? normalize(name).includes(normalize(query)) ||
        normalize(translated).includes(normalize(query))
    : matches(name, query);
}
export function category(value: string) {
  const labels: Record<string, string> = ui;
  return language === 'en' ? value : (labels[value] ?? chinese(value));
}
export function t<T>(value: T): T extends string ? string : T {
  return (
    language === 'zh-CN' && typeof value === 'string' ? chinese(value) : value
  ) as T extends string ? string : T;
}

const normalize = (s: string) =>
  s
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s‘’'“”"·「」【】]/gu, '');
const index = new Map<string, string>();
export function matches(value: unknown, query: string) {
  const name = String(value ?? '');
  let terms = index.get(name);
  if (terms === undefined) {
    terms = normalize(name) + '\n' + normalize(chinese(name));
    index.set(name, terms);
  }
  return terms.includes(normalize(query));
}
