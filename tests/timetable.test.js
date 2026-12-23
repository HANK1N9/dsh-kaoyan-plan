import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
let definition;
vm.runInNewContext(source, {
  window: { __ModuleLoader__: { load(value) { definition = value; } } },
}, { filename: 'client.js' });

const fakeReact = {
  createElement() {}, useState() {}, useEffect() {}, useMemo() {}, useRef() {}, useCallback() {},
};
const plugin = definition.factory(name => {
  assert.equal(name, 'react');
  return fakeReact;
});
const { TIMETABLE_HOUR_HEIGHT, timetableRange } = plugin.timetable;
const styles = source.slice(source.indexOf('/* Timetable */'), source.indexOf('/* Monthly plan */'));

function rangeOf(...entries) {
  return timetableRange(entries.map(([start, end]) => ({ start, end })));
}

test('timetable opens on a daytime window and expands to include early or late plans', () => {
  assert.equal(TIMETABLE_HOUR_HEIGHT, 74, 'larger hourly spacing gives every course room to breathe');
  assert.deepEqual({ ...rangeOf() }, { startHour: 7, endHour: 17 });
  assert.deepEqual({ ...rangeOf(['08:30', '16:30']) }, { startHour: 7, endHour: 17 });
  assert.deepEqual({ ...rangeOf(['07:00', '17:00']) }, { startHour: 7, endHour: 17 });
  assert.deepEqual({ ...rangeOf(['06:05', '06:50']) }, { startHour: 6, endHour: 17 });
  assert.deepEqual({ ...rangeOf(['22:15', '23:45']) }, { startHour: 7, endHour: 24 });
  assert.deepEqual({ ...rangeOf(['06:05', '06:50'], ['22:15', '23:45']) }, { startHour: 6, endHour: 24 });
});

test('timetable gives short sessions a dedicated compact card without shrinking the grid', () => {
  assert.match(source, /const height = Math\.max\(35, \(\(endMinutes - startMinutes\) \/ 60\) \* TIMETABLE_HOUR_HEIGHT - 4\);/);
  assert.match(source, /const isCompact = height < 48;/);
  assert.match(source, /\$\{isCompact \? ' kp-tt-event-compact' : ''\}/);
  assert.match(styles, /\.kp-tt-event-compact \{[\s\S]*?gap: 0;[\s\S]*?justify-content: center;/);
  assert.match(styles, /\.kp-tt-event-compact \.kp-tt-event-title \{[\s\S]*?font-size: 13px;/);
  assert.match(styles, /\.kp-tt-event-compact \.kp-tt-event-meta \{[^}]*font-size: 10\.5px;/);
  assert.match(source, /className: 'kp-tt-event-time' \}, `\$\{entry\.start\}–\$\{entry\.end\}`/);
});

test('timetable cards use larger type and theme-derived colors only', () => {
  assert.doesNotMatch(styles, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  assert.match(styles, /\.kp-tt-event \{[\s\S]*?--kp-event-ink: color-mix\(in srgb, var\(--kp-accent\) 62%, var\(--dsw-alias-label-primary\)\);/);
  assert.match(styles, /\.kp-tt-event \{[\s\S]*?background: linear-gradient\(150deg,[\s\S]*?var\(--dsw-alias-bg-layer-1\)/);
  assert.match(styles, /\.kp-tt-event-title \{[\s\S]*?font-size: 13\.5px;[\s\S]*?font-weight: 630;/);
  assert.match(styles, /\.kp-tt-event-meta \{[\s\S]*?font-size: 11\.25px;/);
  assert.match(styles, /\.kp-tt-event-repeat \{[\s\S]*?color: var\(--kp-event-ink\);[\s\S]*?font-size: 11px;/);
  assert.match(styles, /\.kp-tt-event::after \{[\s\S]*?background: radial-gradient\(circle,/);
  assert.match(styles, /\.kp-tt-event-compact::after \{ display: none; \}/);
});
