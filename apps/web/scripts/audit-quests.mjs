import { QUESTS, questProgress } from '../src/lib/quests/index.ts';
import { flatten } from '../src/lib/quests/model.ts';
import { chinese } from '../src/i18n/text.ts';
import { ENDINGS } from '../src/lib/quests/endings.ts';
import {
  matchesSearch,
  beforePhrase,
  lockedPhrase,
  closesPhrase,
  whereText,
} from '../src/lib/quests/view-model.ts';
import { Effect } from 'effect';
import fs from 'node:fs';
import { parseSave } from '../../../packages/save-parser/src/index.ts';
const parsed = Effect.runSync(
  parseSave(
    fs.readFileSync('packages/save-parser/test/fixtures/ER0000.sl2').buffer,
  ),
);
const rewards = new Set(),
  missing = new Map();
let n = 0;
function check(v) {
  if (!v) return;
  const x = chinese(v);
  if (/[A-Za-z]{2}/.test(x)) missing.set(v, x);
}
for (const ending of ENDINGS) {
  check(ending.name);
  check(ending.how);
}
for (const q of QUESTS) {
  if (!matchesSearch(q, chinese(q.npc)) || !matchesSearch(q, q.npc))
    throw Error('NPC search: ' + q.id);
  for (const lock of q.lockedBy ?? []) check(closesPhrase(lock));
  const flat = flatten(q.steps);
  check(q.blurb);
  check(q.npc);
  for (const s of [
    ...flat.steps,
    ...flat.paths,
    ...flat.choices,
    ...flat.detours,
  ]) {
    check(s.label);
    check(s.note);
    check(s.ending);
    check(s.reward);
    check(whereText(s.where));
    for (const r of s.requires ?? []) check(r.label);
    for (const l of s.lockedBy ?? []) check(closesPhrase(l));
    for (const r of s.rewards ?? [])
      if (!/[\u4e00-\u9fff]/.test(chinese(r))) rewards.add(r);
    for (const r of s.unlocks ?? []) check(r);
  }
  n += flat.steps.length;
}
for (const slot of [undefined, ...parsed.slots])
  for (const [, p] of questProgress(slot)) {
    check(p.outcome.reason);
    for (const [, s] of p.states) {
      if (s._tag === 'Locked') check(lockedPhrase(s));
      for (const a of s.needs ?? []) check(a);
    }
    for (const w of p.warnings)
      if (w._tag === 'Deadline') check(beforePhrase(w.before, w.gate));
  }
console.log({
  quests: QUESTS.length,
  endings: ENDINGS.length,
  steps: n,
  missingRewards: [...rewards],
  untranslated: [...missing],
});
if (rewards.size || missing.size) process.exitCode = 1;
