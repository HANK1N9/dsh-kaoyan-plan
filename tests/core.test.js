import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import {
  PlanError,
  applyAction,
  assertValidState,
  createInitialState,
  createPlannerStore,
  scheduleWeekdays,
} from '../core.js';

const SUBJECT_ID = 'subject-politics';

function addSchedule(state, overrides = {}) {
  return applyAction(state, {
    type: 'schedule.add',
    payload: {
      title: '晚间复习', kind: 'study', subjectId: SUBJECT_ID,
      start: '19:00', end: '20:00', location: '', note: '', weekday: 1,
      ...overrides,
    },
  });
}

function planError(action) {
  try {
    action();
  } catch (error) {
    assert.ok(error instanceof PlanError, `expected PlanError, got ${error}`);
    return error;
  }
  assert.fail('expected the operation to be rejected');
}

test('legacy weekly entries stay valid and new recurrence shapes are canonical', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const legacy = addSchedule(initial, { title: '周三晚自习', weekday: 3 });
  assert.equal(legacy.schedule[0].repeat, 'weekly');
  assert.deepEqual(legacy.schedule[0].weekdays, [3]);
  assert.deepEqual(scheduleWeekdays(legacy.schedule[0]), [3]);

  const daily = addSchedule(legacy, { title: '每日晨读', weekday: 5, repeat: 'daily', start: '07:00', end: '08:00' });
  assert.equal(daily.schedule[1].repeat, 'daily');
  assert.deepEqual(daily.schedule[1].weekdays, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(daily.schedule[1].weekday, 1);

  const custom = addSchedule(daily, {
    title: '一三五强化', repeat: 'custom', weekdays: [5, 1, 3], start: '09:00', end: '10:00',
  });
  assert.equal(custom.schedule[2].repeat, 'custom');
  assert.deepEqual(custom.schedule[2].weekdays, [1, 3, 5]);
  assert.equal(custom.schedule[2].weekday, 1);
  assertValidState(custom);
});

test('custom repeat keeps the chosen mode even with one day or all seven days', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const oneDay = addSchedule(initial, { repeat: 'custom', weekdays: [4] });
  assert.equal(oneDay.schedule[0].repeat, 'custom');
  assert.deepEqual(oneDay.schedule[0].weekdays, [4]);
  assert.equal(oneDay.schedule[0].weekday, 4);

  const allDays = addSchedule(initial, { repeat: 'custom', weekdays: [7, 1, 5, 2, 6, 3, 4] });
  assert.equal(allDays.schedule[0].repeat, 'custom');
  assert.deepEqual(allDays.schedule[0].weekdays, [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(allDays.schedule[0].weekday, 1);
});

test('invalid repeat payloads are rejected without changing state', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const invalidPayloads = [
    { repeat: 'none' },
    { repeat: 'custom' },
    { repeat: 'custom', weekdays: [] },
    { repeat: 'custom', weekdays: [1, 1] },
    { repeat: 'custom', weekdays: [0, 2] },
    { repeat: 'custom', weekdays: [1, 8] },
    { repeat: 'custom', weekdays: [1, 2.5] },
    { repeat: 'custom', weekdays: [1, 2, 3, 4, 5, 6, 7, 1] },
    { repeat: 'weekly', weekday: 8 },
  ];
  for (const payload of invalidPayloads) {
    const error = planError(() => addSchedule(initial, payload));
    assert.equal(error.code, 'invalid_input');
  }
  assert.deepEqual(initial.schedule, []);
});

test('durable validation requires consistent, sorted repeat fields', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const daily = addSchedule(initial, { repeat: 'daily' });
  const entry = daily.schedule[0];

  const inconsistent = structuredClone(daily);
  inconsistent.schedule[0].repeat = 'weekly';
  assert.equal(planError(() => assertValidState(inconsistent)).code, 'data_invalid');

  const unsorted = structuredClone(daily);
  unsorted.schedule[0].weekdays = [2, 1, 3, 4, 5, 6, 7];
  assert.equal(planError(() => assertValidState(unsorted)).code, 'data_invalid');

  const mismatched = structuredClone(daily);
  mismatched.schedule[0].weekdays = [1, 2, 3, 4, 5, 6];
  assert.equal(planError(() => assertValidState(mismatched)).code, 'data_invalid');

  const missingDays = structuredClone(daily);
  delete missingDays.schedule[0].weekdays;
  assert.equal(planError(() => assertValidState(missingDays)).code, 'data_invalid');

  const partialSchedule = structuredClone(entry);
  delete partialSchedule.repeat;
  delete partialSchedule.weekdays;
  assert.deepEqual(scheduleWeekdays(partialSchedule), [1]);
  assert.deepEqual(assertValidState({ ...daily, schedule: [partialSchedule] }).schedule, [partialSchedule]);
});

test('overlap checks every repeated day and allows non-overlapping days or adjacent times', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const daily = addSchedule(initial, { title: '每日复习', repeat: 'daily' });

  for (const [overrides, dayLabel] of [
    [{ weekday: 1 }, '周一'],
    [{ weekday: 3 }, '周三'],
    [{ weekday: 7 }, '周日'],
    [{ weekday: 2, repeat: 'custom', weekdays: [2, 4, 6] }, '周二'],
  ]) {
    const error = planError(() => addSchedule(daily, {
      title: '冲突安排', start: '19:30', end: '20:30', ...overrides,
    }));
    assert.equal(error.code, 'schedule_overlap');
    assert.match(error.message, /每日复习/);
    assert.match(error.message, new RegExp(dayLabel));
  }

  const afterDaily = addSchedule(daily, { title: '紧邻安排', start: '20:00', end: '21:00' });
  assert.equal(afterDaily.schedule.length, 2);

  const custom = addSchedule(initial, { title: '一三复习', repeat: 'custom', weekdays: [1, 3] });
  const allowed = addSchedule(custom, { title: '周二复习', weekday: 2 });
  assert.equal(allowed.schedule.length, 2);
  const conflict = planError(() => addSchedule(allowed, {
    title: '二四复习', repeat: 'custom', weekdays: [2, 4],
  }));
  assert.equal(conflict.code, 'schedule_overlap');
  assert.match(conflict.message, /周二复习/);
  assert.match(conflict.message, /周二/);

  const customConflict = planError(() => addSchedule(allowed, {
    title: '一三冲突', repeat: 'custom', weekdays: [3, 5], start: '19:15', end: '19:45',
  }));
  assert.equal(customConflict.code, 'schedule_overlap');
  assert.match(customConflict.message, /周三/);
});

test('updating excludes the series itself and changing its repeat days updates all occurrences', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const daily = addSchedule(initial, { title: '每日复习', repeat: 'daily' });
  const id = daily.schedule[0].id;

  const renamed = applyAction(daily, {
    type: 'schedule.update',
    payload: { ...daily.schedule[0], title: '每日复盘' },
  });
  assert.equal(renamed.schedule.length, 1);
  assert.equal(renamed.schedule[0].id, id);
  assert.equal(renamed.schedule[0].title, '每日复盘');
  assert.deepEqual(renamed.schedule[0].weekdays, [1, 2, 3, 4, 5, 6, 7]);

  const weekly = applyAction(renamed, {
    type: 'schedule.update',
    payload: { ...renamed.schedule[0], repeat: 'weekly', weekday: 2 },
  });
  assert.equal(weekly.schedule.length, 1);
  assert.equal(weekly.schedule[0].id, id);
  assert.equal(weekly.schedule[0].repeat, 'weekly');
  assert.deepEqual(weekly.schedule[0].weekdays, [2]);

  const withMonday = addSchedule(weekly, { title: '周一复习', weekday: 1 });
  assert.equal(withMonday.schedule.length, 2);

  const removed = applyAction(withMonday, { type: 'schedule.remove', payload: { id } });
  assert.deepEqual(removed.schedule.map(entry => entry.title), ['周一复习']);
});

test('updating a legacy entry normalizes it in place', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const legacyEntry = {
    id: 'schedule-legacy', title: '旧安排', kind: 'study', subjectId: SUBJECT_ID, weekday: 3,
    start: '19:00', end: '20:00', location: '', note: '',
  };
  const legacyState = { ...initial, schedule: [legacyEntry] };
  const updated = applyAction(legacyState, {
    type: 'schedule.update',
    payload: { ...legacyEntry, repeat: 'custom', weekdays: [1, 3, 5] },
  });
  assert.equal(updated.schedule.length, 1);
  assert.equal(updated.schedule[0].id, 'schedule-legacy');
  assert.equal(updated.schedule[0].repeat, 'custom');
  assert.deepEqual(updated.schedule[0].weekdays, [1, 3, 5]);
});

test('template skips every repeated day already occupied and is idempotent', () => {
  const initial = createInitialState(new Date(2026, 11, 18));
  const daily = addSchedule(initial, {
    title: '每日晨读', repeat: 'daily', start: '07:00', end: '08:30',
  });
  const once = applyAction(daily, { type: 'schedule.applyTemplate', payload: {} });
  assert.equal(once.schedule.filter(entry => entry.title === '英语晨读').length, 0);
  assert.equal(once.schedule.filter(entry => entry.title === '每日晨读').length, 1);
  assert.ok(once.schedule.length > 1);
  assert.ok(once.schedule.every(entry => entry.repeat === 'weekly' || entry.repeat === 'daily'));

  const twice = applyAction(once, { type: 'schedule.applyTemplate', payload: {} });
  assert.equal(twice.schedule.length, once.schedule.length);

  const customBase = addSchedule(initial, {
    title: '周末强化', repeat: 'custom', weekdays: [6, 7], start: '09:00', end: '10:00',
  });
  const withTemplate = applyAction(customBase, { type: 'schedule.applyTemplate', payload: {} });
  assert.equal(withTemplate.schedule.filter(entry => entry.title === '本周错题复盘').length, 0);
  assert.equal(withTemplate.schedule.filter(entry => entry.title === '英语晨读').length, 5);
  assert.ok(withTemplate.schedule.some(entry => entry.title === '周计划与复盘'));
});

test('the store persists canonical repeat rules and reloads them', async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'kaoyan-plan-test-'));
  const dataFile = path.join(directory, 'state.json');
  try {
    const store = createPlannerStore({ dataFile, now: () => new Date(2026, 11, 18, 10, 0, 0) });
    const saved = await store.mutate('schedule.add', {
      title: '每日单词', kind: 'study', subjectId: 'subject-english', repeat: 'daily',
      start: '07:30', end: '08:00', location: '图书馆', note: '',
    });
    assert.equal(saved.schedule[0].repeat, 'daily');
    assert.deepEqual(saved.schedule[0].weekdays, [1, 2, 3, 4, 5, 6, 7]);

    const raw = JSON.parse(await readFile(dataFile, 'utf8'));
    assert.deepEqual(raw.schedule[0].weekdays, [1, 2, 3, 4, 5, 6, 7]);
    assert.equal(raw.schedule[0].repeat, 'daily');

    const reloaded = await createPlannerStore({ dataFile }).load();
    assert.deepEqual(reloaded.schedule, saved.schedule);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
