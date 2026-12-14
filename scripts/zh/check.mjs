import assert from 'node:assert/strict';
import summary from './coverage.json' with { type: 'json' };
import paired from './paired.json' with { type: 'json' };
import missing from './unmatched.json' with { type: 'json' };
import game from '../../apps/web/src/i18n/game.json' with { type: 'json' };
import ui from '../../apps/web/src/i18n/ui.json' with { type: 'json' };
import quests from '../../apps/web/src/i18n/quests.json' with { type: 'json' };
import { chinese } from '../../apps/web/src/i18n/text.ts';
import {
  SPELLS,
  SPIRIT_ASHES,
  GOODS,
} from '../../packages/data/src/generated/index.ts';
const unique = [...new Set(missing.map((x) => x.en))];
const ascii = (s) => /[a-zA-Z]{2}/.test(s);
const untranslated = unique.filter((en) => ascii(chinese(en)));
const unknownQuests = Object.keys(quests).filter((k) => ascii(quests[k]));
assert.equal(summary.fmgPairs, paired.length);
assert.equal(summary.missing, missing.length);
assert.equal(summary.uniqueMissing, unique.length);
assert.equal(summary.total, summary.matched + summary.missing);
for (const [key, value] of Object.entries({ ...ui, ...quests, ...game }))
  assert.ok(value.trim(), key);
for (const row of [...SPELLS, ...SPIRIT_ASHES])
  assert.ok(
    GOODS.some((x) => x.id === row.id && x.name === row.name),
    row.name,
  );
console.table(summary.counts);
console.log({
  uiKeys: Object.keys(ui).length,
  questKeys: Object.keys(quests).length,
  total: summary.total,
  matched: summary.matched,
  percent: summary.percent,
  fmgPairs: paired.length,
  missing: missing.length,
  explicitDlc: missing.filter((x) => x.isDlc === true).length,
  uniqueMissing: unique.length,
  englishAfterFallback: untranslated.length,
  unchanged: unique.filter((en) => chinese(en) === en).length,
  collisions: summary.collisions,
  unknownQuests,
});
if (
  unknownQuests.length ||
  (process.argv.includes('--strict') &&
    (missing.length || !paired.length || summary.collisions.length))
)
  process.exitCode = 1;
