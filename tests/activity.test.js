import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Load the browser artifact without a DOM and use the pure helpers it exposes.
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
let definition;
vm.runInNewContext(source, {
  window: { __ModuleLoader__: { load(value) { definition = value; } } },
}, { filename: 'client.js' });

const fakeReact = {
  createElement() {}, useState() {}, useEffect() {}, useMemo() {}, useRef() {}, useCallback() {},
};
assert.equal(definition.id, '@local/kaoyan-plan');
const plugin = definition.factory(name => {
  assert.equal(name, 'react');
  return fakeReact;
});
const { ACTIVITY_WEEKS, ACTIVITY_LEVELS, activityLevel, buildActivityCalendar, activityMonthLabels } = plugin.activity;

function localDate(year, month, day, hour = 12) {
  return new Date(year, month - 1, day, hour, 0, 0);
}

function keyOf(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

test('activity shades rise across eight bands and the highest band means the daily goal was reached', () => {
  assert.equal(ACTIVITY_LEVELS, 8);
  const cases = [
    [0, 0], [-10, 0], [1, 1], [7, 1], [8, 2], [29, 2], [30, 3], [66, 3],
    [67, 4], [117, 4], [118, 5], [183, 5], [184, 6], [264, 6], [265, 7], [359, 7],
    [360, 8], [720, 8],
  ];
  for (const [minutes, level] of cases) {
    assert.equal(activityLevel(minutes, 360), level, `${minutes} minutes against a 360 minute goal`);
  }
  const sixtyMinuteCases = [
    [1, 1], [2, 2], [4, 2], [5, 3], [11, 3], [12, 4], [19, 4], [20, 5],
    [30, 5], [31, 6], [44, 6], [45, 7], [59, 7], [60, 8],
  ];
  for (const [minutes, level] of sixtyMinuteCases) {
    assert.equal(activityLevel(minutes, 60), level, `${minutes} minutes against a 60 minute goal`);
  }
  assert.equal(activityLevel(8, undefined), 2, 'an invalid goal falls back to six hours');
});

test('high daily goals keep short sessions in visibly different bands', () => {
  assert.equal(activityLevel(30, 720), 2);
  assert.equal(activityLevel(120, 720), 3);
  assert.equal(activityLevel(150, 720), 4);
  assert.equal(activityLevel(240, 720), 5);
  assert.equal(activityLevel(360, 720), 5);
  assert.equal(activityLevel(420, 720), 6);
  assert.equal(activityLevel(600, 720), 7);
  assert.equal(activityLevel(720, 720), 8);

  for (const goal of [60, 120, 240, 360, 480, 720, 1440]) {
    const reached = new Set([activityLevel(0, goal)]);
    let previous = 0;
    for (let minutes = 1; minutes <= goal + 60; minutes += 1) {
      const level = activityLevel(minutes, goal);
      assert.ok(level >= previous && level - previous <= 1, `goal ${goal}: monotonic at ${minutes} minutes`);
      previous = level;
      reached.add(level);
    }
    assert.equal(previous, ACTIVITY_LEVELS, `goal ${goal} should reach its top band at the goal`);
    assert.deepEqual([...reached].sort((a, b) => a - b), [0, 1, 2, 3, 4, 5, 6, 7, 8], `all bands are used for goal ${goal}`);
  }
});

test('calendar aggregates same-day logs, aligns weeks on Monday, and ignores dates outside the year window', () => {
  const now = localDate(2026, 12, 19, 10);
  const logs = [
    { date: '2026-12-19', minutes: 60 },
    { date: '2026-12-19', minutes: 120 },
    { date: '2026-12-18', minutes: 360 },
    { date: '2026-12-05', minutes: 90 },
    { date: '2026-12-04', minutes: 30 },
    { date: '2025-12-15', minutes: 30 },
    { date: '2025-12-14', minutes: 200 },
    { date: '2026-12-20', minutes: 500 },
  ];
  const calendar = buildActivityCalendar(logs, now, 360);
  const days = calendar.weeks.flat();
  const byDate = new Map(days.map(day => [day.key, day]));

  assert.equal(ACTIVITY_WEEKS, 53);
  assert.equal(calendar.weeks.length, 53);
  assert.ok(calendar.weeks.every(week => week.length === 7));
  assert.ok(calendar.weeks.every(week => week[0].date.getDay() === 1));
  assert.ok(calendar.weeks.every(week => week[6].date.getDay() === 0));
  assert.equal(keyOf(calendar.start), '2025-12-15');
  assert.equal(keyOf(calendar.end), '2026-12-19');
  assert.equal(calendar.today, '2026-12-19');
  assert.equal(days.length, 371);
  assert.equal(days.filter(day => day.isToday).length, 1);
  assert.equal(days.filter(day => day.future).length, 1);

  assert.equal(calendar.totalMinutes, 60 + 120 + 360 + 90 + 30 + 30);
  assert.equal(calendar.activeDays, 5);
  assert.equal(byDate.get('2026-12-19').minutes, 180);
  assert.equal(byDate.get('2026-12-19').level, 5);
  assert.equal(byDate.get('2026-12-19').isToday, true);
  assert.equal(byDate.get('2026-12-18').level, 8);
  assert.equal(byDate.get('2026-12-05').level, 4);
  assert.equal(byDate.get('2026-12-04').level, 3);
  assert.equal(byDate.get('2025-12-15').minutes, 30, 'the first visible day is included');
  assert.equal(byDate.has('2025-12-14'), false, 'the day before the visible range is excluded');
  assert.equal(byDate.get('2026-12-20').future, true);
  assert.equal(byDate.get('2026-12-20').minutes, 0, 'future logs never light up a cell');
  assert.equal(byDate.get('2026-12-20').level, -1);
});

test('an empty Monday snapshot stays quiet and leaves the rest of the current week blank', () => {
  const calendar = buildActivityCalendar([], localDate(2026, 12, 14), 360);
  const days = calendar.weeks.flat();
  assert.equal(calendar.totalMinutes, 0);
  assert.equal(calendar.activeDays, 0);
  assert.equal(days[364].key, '2026-12-14');
  assert.equal(days[364].isToday, true);
  assert.equal(days[364].level, 0);
  assert.equal(days.filter(day => day.future).length, 6);
  assert.ok(days.slice(0, 364).every(day => day.level === 0 && day.minutes === 0));
  assert.ok(days.slice(365).every(day => day.future && day.level === -1));
});

test('month labels are well spaced, localized, and keep the final month visible', () => {
  const calendar = buildActivityCalendar([], localDate(2026, 12, 19), 360);
  const english = activityMonthLabels(calendar.weeks, 'en-US');
  assert.equal(english.length, 13);
  assert.equal(english[0].label, 'Dec');
  assert.equal(english[0].column, 0);
  assert.equal(english.at(-1).label, 'Dec');
  assert.equal(english.at(-1).key, '2026-11');
  assert.equal(new Set(english.map(item => item.key)).size, 13);
  for (let index = 1; index < english.length; index += 1) {
    assert.ok(english[index].column - english[index - 1].column >= 2, 'labels must not collide');
  }

  const chinese = activityMonthLabels(calendar.weeks, 'zh-CN');
  assert.equal(chinese.length, 13);
  assert.equal(chinese[0].label, '12月');
  assert.equal(chinese.at(-1).label, '12月');
});

test('a range that begins at a month boundary does not draw overlapping month labels', () => {
  const calendar = buildActivityCalendar([], localDate(2026, 12, 28), 360);
  const labels = activityMonthLabels(calendar.weeks, 'en-US');
  assert.equal(labels.length, 12);
  assert.equal(labels[0].label, 'Jan');
  assert.equal(labels[0].column, 0);
  assert.equal(labels.at(-1).label, 'Dec');
  for (let index = 1; index < labels.length; index += 1) {
    assert.ok(labels[index].column - labels[index - 1].column >= 2);
  }
});

test('the heatmap uses blue theme accents and exposes matching copy', () => {
  for (const key of [
    "'overview.activity'", "'overview.activitySummary'", "'overview.activityHint'",
    "'overview.activityEmptyHint'", "'aria.activityGrid'", "'aria.activityDay'",
  ]) {
    assert.equal(source.split(key).length - 1, 3, `${key} should exist in both locale blocks and the component`);
  }
  const styles = source.slice(source.indexOf('/* Activity calendar */'), source.indexOf('/* Page frames */'));
  const colors = [...styles.matchAll(/(?:color|background|outline|border):[^;]*?(#[0-9a-fA-F]{3,8}|rgba?\(|hsla?\()/g)];
  assert.deepEqual(colors, [], 'activity styles must not introduce literal colors');
  assert.match(styles, /\.kp-activity-level-1 \{ background: color-mix\(in srgb, var\(--dsw-alias-brand-primary\) 26%, var\(--dsw-alias-bg-layer-1\) 74%\);/);
  assert.match(styles, /\.kp-activity-level-5 \{ background: var\(--dsw-alias-brand-primary\);/);
  assert.match(styles, /\.kp-activity-level-8 \{ background: color-mix\(in srgb, var\(--dsw-alias-brand-primary\) 50%, var\(--dsw-alias-label-primary\) 50%\);/);
  for (let level = 1; level <= ACTIVITY_LEVELS; level += 1) {
    assert.match(styles, new RegExp(`\\.kp-activity-level-${level} \\{ background: `), `level ${level} should have a shade`);
  }
  assert.doesNotMatch(styles, /\.kp-activity-level-9\b/, 'there should be exactly eight active bands');
  assert.match(source, /Array\.from\(\{ length: ACTIVITY_LEVELS \+ 1 \}/, 'legend should follow the band count');
  assert.doesNotMatch(styles, /--dsw-alias-state-success-primary/, 'study activity must no longer use the green status token');
  assert.doesNotMatch(source, /Deeper green|Deeper blue|绿色越深|蓝色越深/, 'activity copy should match the multi-level blue scale');
  assert.match(source, /Blue moves through eight levels as study time grows/);
  assert.match(source, /蓝色共分 8 档逐级增强/);
  assert.match(source, /最高一档表示达成了每日目标/);
  assert.doesNotMatch(source, /from ['"]@deepseek-ai\/dsh-client-ui-primitives['"]/);
});

test('timetable today highlight uses the blue accent', () => {
  const styles = source.slice(source.indexOf('/* Timetable */'), source.indexOf('/* Monthly plan */'));
  const column = styles.match(/\.kp-tt-col-today \{[^}]+\}/)?.[0] ?? '';
  const tag = styles.match(/\.kp-tt-today-tag \{[^}]+\}/)?.[0] ?? '';
  assert.match(column, /background-color: color-mix\(in srgb, var\(--dsw-alias-brand-primary\)/);
  assert.match(tag, /background: color-mix\(in srgb, var\(--dsw-alias-brand-primary\)/);
  assert.doesNotMatch(styles, /--dsw-alias-state-success-primary/, 'today highlight must no longer use green');
});

test('buttons use opaque, theme-derived accents instead of the transparent page background as ink', () => {
  const styles = source.slice(source.indexOf('const CSS = `'), source.indexOf('`;', source.indexOf('const CSS = `')));
  assert.doesNotMatch(source, /color:\s*var\(--dsw-alias-bg-base\)/, 'bg-base can be transparent in glass themes and must not be used as text');
  assert.match(source, /--kp-accent-ink: color-mix\(in srgb, var\(--dsw-alias-brand-primary\) 70%, var\(--dsw-alias-label-primary\)\)/);
  assert.match(source, /--kp-accent-solid: color-mix\(in srgb, var\(--dsw-alias-brand-primary\) 86%, var\(--dsw-alias-bg-layer-1\)\)/);
  assert.match(source, /--kp-accent-solid-hover: color-mix\(in srgb, var\(--dsw-alias-brand-primary\) 80%, var\(--dsw-alias-bg-layer-1\)\)/);
  assert.match(styles, /\.kp-btn-primary \{[^}]*color: var\(--dsw-alias-label-primary\);[^}]*background: var\(--kp-accent-solid\);/);
  assert.match(styles, /\.kp-btn-primary:hover:not\(:disabled\) \{[^}]*background: var\(--kp-accent-solid-hover\);/);
  assert.match(styles, /\.kp-btn-soft \{[^}]*color: var\(--kp-accent-ink\);/);
  assert.match(styles, /\.kp-btn-danger \{[^}]*color: var\(--dsw-alias-label-primary\);[^}]*background: var\(--kp-danger-solid\);/);
  assert.match(styles, /\.kp-btn-danger-ghost \{[^}]*color: var\(--kp-danger-ink\);/);
  for (const selector of ['.kp-link-btn', '.kp-text-action', '.kp-hero-edit', '.kp-day-active', '.kp-chip-active']) {
    const escaped = selector.replace('.', '\\.');
    assert.match(styles, new RegExp(`${escaped} \\{[^}]*color: var\\(--kp-accent-ink\\);`), `${selector} should use the readable accent ink`);
  }
});
