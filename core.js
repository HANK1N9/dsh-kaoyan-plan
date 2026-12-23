import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

export const COLORS = ['blue', 'green', 'amber', 'red', 'violet', 'cyan'];
export const MAX_LOG_MINUTES = 1440;
export const WEEKDAY_NAMES = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7];
export const REPEAT_MODES = ['weekly', 'daily', 'custom'];

export class PlanError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'PlanError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new PlanError(code, message);
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

export function dateKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function monthKey(date) {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function isValidDateKey(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (year < 2000 || year > 2100) return false;
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function isValidMonthKey(value) {
  return typeof value === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(value)
    && Number(value.slice(0, 4)) >= 2000 && Number(value.slice(0, 4)) <= 2100;
}

/**
 * A neutral, editable placeholder for the first-run countdown. The official
 * examination date is announced each year, so this is never presented as one.
 * When less than a month remains in the current cycle, start from next year's
 * placeholder instead of showing a countdown that is about to expire.
 */
export function initialExamDate(now = new Date()) {
  const year = now.getFullYear();
  const thisYear = new Date(year, 11, 25);
  const candidate = thisYear.getTime() - now.getTime() >= 30 * 86400000 ? thisYear : new Date(year + 1, 11, 25);
  return dateKey(candidate);
}

export function createInitialState(now = new Date()) {
  return {
    version: 1,
    settings: {
      examDate: initialExamDate(now),
      target: '',
      dailyGoalMinutes: 360,
    },
    subjects: [
      { id: 'subject-politics', name: '政治', color: 'amber' },
      { id: 'subject-english', name: '英语', color: 'blue' },
      { id: 'subject-math', name: '数学', color: 'violet' },
      { id: 'subject-major', name: '专业课', color: 'green' },
    ],
    schedule: [],
    months: {},
    logs: [],
  };
}

function text(value, field, max, { required = false, fallback = '' } = {}) {
  if (value === undefined || value === null) {
    if (required) fail('invalid_input', `${field}不能为空`);
    return fallback;
  }
  if (typeof value !== 'string') fail('invalid_input', `${field}格式不正确`);
  const trimmed = value.trim();
  if (required && trimmed.length === 0) fail('invalid_input', `${field}不能为空`);
  if (Array.from(trimmed).length > max) fail('invalid_input', `${field}不能超过 ${max} 个字符`);
  return trimmed;
}

function timeValue(value, field) {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) {
    fail('invalid_input', `${field}需要是 HH:MM 格式的时间`);
  }
  return value;
}

function minutesOfTime(value) {
  const [hour, minute] = value.split(':').map(Number);
  return hour * 60 + minute;
}

function isWeekday(value) {
  return Number.isInteger(value) && value >= 1 && value <= 7;
}

/** Legacy weekly entries only carry `weekday`; new entries also carry `weekdays`. */
export function scheduleWeekdays(entry) {
  return Array.isArray(entry.weekdays) ? [...entry.weekdays] : [entry.weekday];
}

function assertSettings(settings) {
  if (!isObject(settings)) fail('data_invalid', '数据文件中的考试设置无效');
  if (typeof settings.examDate !== 'string' || (settings.examDate !== '' && !isValidDateKey(settings.examDate))) {
    fail('data_invalid', '数据文件中的初试日期无效');
  }
  if (typeof settings.target !== 'string' || Array.from(settings.target).length > 60) {
    fail('data_invalid', '数据文件中的目标院校信息无效');
  }
  if (!Number.isInteger(settings.dailyGoalMinutes) || settings.dailyGoalMinutes < 30 || settings.dailyGoalMinutes > 1440) {
    fail('data_invalid', '数据文件中的每日学习目标无效');
  }
}

function assertScheduleEntry(entry, subjectIds, seenIds) {
  if (!isObject(entry)) fail('data_invalid', '数据文件中的课程安排无效');
  if (typeof entry.id !== 'string' || entry.id.length === 0 || seenIds.has(entry.id)) {
    fail('data_invalid', '数据文件中的课程安排标识无效');
  }
  seenIds.add(entry.id);
  if (typeof entry.title !== 'string' || entry.title.trim().length === 0 || Array.from(entry.title).length > 50) {
    fail('data_invalid', '数据文件中的课程名称无效');
  }
  if (!subjectIds.has(entry.subjectId)) fail('data_invalid', '数据文件中的课程科目无效');
  if (entry.kind !== 'class' && entry.kind !== 'study') fail('data_invalid', '数据文件中的安排类型无效');
  if (!isWeekday(entry.weekday)) {
    fail('data_invalid', '数据文件中的星期无效');
  }
  if (entry.repeat !== undefined || entry.weekdays !== undefined) {
    if (!REPEAT_MODES.includes(entry.repeat) || !Array.isArray(entry.weekdays)
      || entry.weekdays.length < 1 || entry.weekdays.length > WEEKDAYS.length) {
      fail('data_invalid', '数据文件中的重复规则无效');
    }
    for (let index = 0; index < entry.weekdays.length; index += 1) {
      if (!isWeekday(entry.weekdays[index]) || (index > 0 && entry.weekdays[index] <= entry.weekdays[index - 1])) {
        fail('data_invalid', '数据文件中的重复日期无效');
      }
    }
    const matchesMode = entry.repeat === 'daily' ? entry.weekdays.length === WEEKDAYS.length
      : entry.repeat === 'weekly' ? entry.weekdays.length === 1 : true;
    if (entry.weekday !== entry.weekdays[0] || !matchesMode) {
      fail('data_invalid', '数据文件中的重复规则不一致');
    }
  }
  if (typeof entry.start !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.start)
    || typeof entry.end !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.end)
    || entry.start >= entry.end) {
    fail('data_invalid', '数据文件中的课程时间无效');
  }
  if (typeof entry.location !== 'string' || Array.from(entry.location).length > 40
    || typeof entry.note !== 'string' || Array.from(entry.note).length > 100) {
    fail('data_invalid', '数据文件中的课程备注无效');
  }
}

function assertGoal(goal, subjectIds) {
  if (!isObject(goal) || !subjectIds.has(goal.subjectId)) fail('data_invalid', '数据文件中的月度目标无效');
  if (typeof goal.targetHours !== 'number' || !Number.isFinite(goal.targetHours)
    || goal.targetHours < 0.5 || goal.targetHours > 500
    || Math.abs(goal.targetHours * 2 - Math.round(goal.targetHours * 2)) > 1e-9) {
    fail('data_invalid', '数据文件中的目标时长无效');
  }
  if (typeof goal.note !== 'string' || Array.from(goal.note).length > 120) {
    fail('data_invalid', '数据文件中的目标备注无效');
  }
}

function assertLog(entry, subjectIds, seenIds) {
  if (!isObject(entry)) fail('data_invalid', '数据文件中的学习记录无效');
  if (typeof entry.id !== 'string' || entry.id.length === 0 || seenIds.has(entry.id)) {
    fail('data_invalid', '数据文件中的学习记录标识无效');
  }
  seenIds.add(entry.id);
  if (!isValidDateKey(entry.date)) fail('data_invalid', '数据文件中的学习日期无效');
  if (!subjectIds.has(entry.subjectId)) fail('data_invalid', '数据文件中的学习科目无效');
  if (!Number.isInteger(entry.minutes) || entry.minutes < 1 || entry.minutes > MAX_LOG_MINUTES) {
    fail('data_invalid', '数据文件中的学习时长无效');
  }
  if (typeof entry.content !== 'string' || Array.from(entry.content).length > 100) {
    fail('data_invalid', '数据文件中的学习内容无效');
  }
  if (typeof entry.createdAt !== 'string' || Number.isNaN(Date.parse(entry.createdAt))) {
    fail('data_invalid', '数据文件中的学习记录时间无效');
  }
}

/** Validate the complete durable shape before it reaches any consumer. */
export function assertValidState(state) {
  if (!isObject(state) || state.version !== 1) fail('data_invalid', '数据文件版本不受支持');
  assertSettings(state.settings);
  if (!Array.isArray(state.subjects) || state.subjects.length < 1 || state.subjects.length > 12) {
    fail('data_invalid', '数据文件中的科目列表无效');
  }
  const subjectIds = new Set();
  const subjectNames = new Set();
  for (const subject of state.subjects) {
    if (!isObject(subject) || typeof subject.id !== 'string' || subject.id.length === 0 || subjectIds.has(subject.id)) {
      fail('data_invalid', '数据文件中的科目标识无效');
    }
    const name = typeof subject.name === 'string' ? subject.name.trim() : '';
    if (name.length === 0 || Array.from(name).length > 16 || subjectNames.has(name.toLocaleLowerCase())) {
      fail('data_invalid', '数据文件中的科目名称无效');
    }
    if (!COLORS.includes(subject.color)) fail('data_invalid', '数据文件中的科目颜色无效');
    subjectIds.add(subject.id);
    subjectNames.add(name.toLocaleLowerCase());
  }
  if (!Array.isArray(state.schedule)) fail('data_invalid', '数据文件中的课程表无效');
  const scheduleIds = new Set();
  for (const entry of state.schedule) assertScheduleEntry(entry, subjectIds, scheduleIds);
  if (!isObject(state.months)) fail('data_invalid', '数据文件中的月度计划无效');
  for (const [month, goals] of Object.entries(state.months)) {
    if (!isValidMonthKey(month) || !Array.isArray(goals)) fail('data_invalid', '数据文件中的月度计划键无效');
    const seen = new Set();
    for (const goal of goals) {
      assertGoal(goal, subjectIds);
      if (seen.has(goal.subjectId)) fail('data_invalid', '数据文件中的月度计划存在重复科目');
      seen.add(goal.subjectId);
    }
  }
  if (!Array.isArray(state.logs)) fail('data_invalid', '数据文件中的学习记录列表无效');
  const logIds = new Set();
  for (const entry of state.logs) assertLog(entry, subjectIds, logIds);
  return state;
}

function id(prefix) {
  return `${prefix}-${randomUUID()}`;
}

function addToArray(array, entry) {
  return [...array, entry];
}

function nextColor(subjects) {
  const used = new Set(subjects.map(subject => subject.color));
  return COLORS.find(color => !used.has(color)) ?? COLORS[subjects.length % COLORS.length];
}

function suggestedGoalHours(name) {
  const normalized = name.toLocaleLowerCase();
  if (/数学|math/.test(normalized)) return 45;
  if (/英语|english/.test(normalized)) return 30;
  if (/政治|politics/.test(normalized)) return 20;
  if (/专业|major/.test(normalized)) return 40;
  return 24;
}

function pickSubject(subjects, pattern) {
  return subjects.find(subject => pattern.test(subject.name.toLocaleLowerCase())) ?? subjects[0];
}

function validateScheduleRecurrence(payload) {
  const repeat = payload.repeat === undefined ? 'weekly' : payload.repeat;
  if (!REPEAT_MODES.includes(repeat)) fail('invalid_input', '重复方式无效');
  if (repeat === 'daily') return { repeat, weekdays: [...WEEKDAYS] };
  if (repeat === 'weekly') {
    const weekday = payload.weekday;
    if (!isWeekday(weekday)) fail('invalid_input', '星期必须在周一到周日之间');
    return { repeat, weekdays: [weekday] };
  }
  if (!Array.isArray(payload.weekdays) || payload.weekdays.length === 0) {
    fail('invalid_input', '请至少选择一天用于重复');
  }
  if (payload.weekdays.length > WEEKDAYS.length) fail('invalid_input', '重复日期无效');
  for (const weekday of payload.weekdays) {
    if (!isWeekday(weekday)) fail('invalid_input', '重复日期无效');
  }
  if (new Set(payload.weekdays).size !== payload.weekdays.length) {
    fail('invalid_input', '重复日期中存在重复项');
  }
  const weekdays = [...payload.weekdays].sort((a, b) => a - b);
  return { repeat: 'custom', weekdays };
}

function validateSchedulePayload(payload, state) {
  if (!isObject(payload)) fail('invalid_input', '请求内容无效');
  const title = text(payload.title, '安排名称', 50, { required: true });
  const kind = payload.kind === 'class' || payload.kind === 'study' ? payload.kind : fail('invalid_input', '安排类型无效');
  const subjectId = typeof payload.subjectId === 'string' ? payload.subjectId : '';
  if (!state.subjects.some(subject => subject.id === subjectId)) fail('invalid_subject', '所选科目不存在，可能已被删除');
  const recurrence = validateScheduleRecurrence(payload);
  const start = timeValue(payload.start, '开始时间');
  const end = timeValue(payload.end, '结束时间');
  if (minutesOfTime(end) <= minutesOfTime(start)) fail('invalid_time', '结束时间必须晚于开始时间');
  const location = text(payload.location, '地点', 40);
  const note = text(payload.note, '备注', 100);
  return {
    title, kind, subjectId, weekday: recurrence.weekdays[0], repeat: recurrence.repeat, weekdays: recurrence.weekdays,
    start, end, location, note,
  };
}

function checkOverlap(schedule, candidate, excludeId = undefined) {
  for (const weekday of candidate.weekdays) {
    const conflict = schedule.find(entry => entry.id !== excludeId
      && scheduleWeekdays(entry).includes(weekday)
      && entry.start < candidate.end
      && candidate.start < entry.end);
    if (conflict) fail('schedule_overlap', `与「${conflict.title}」在${WEEKDAY_NAMES[weekday - 1]}的时间重叠`);
  }
}

/**
 * Pure command application. Every call produces a fresh state or throws a
 * PlanError; callers persist the result before making it authoritative.
 */
export function applyAction(state, action, now = new Date()) {
  if (!isObject(action) || typeof action.type !== 'string') fail('invalid_input', '缺少操作类型');
  const payload = action.payload ?? {};
  const next = structuredClone(state);

  switch (action.type) {
    case 'settings.update': {
      if (!isObject(payload)) fail('invalid_input', '设置内容无效');
      const examDateRaw = payload.examDate;
      let examDate = '';
      if (typeof examDateRaw === 'string' && examDateRaw.trim() !== '') {
        examDate = examDateRaw.trim();
        if (!isValidDateKey(examDate)) fail('invalid_date', '初试日期格式不正确');
      } else if (examDateRaw !== '' && examDateRaw !== null && examDateRaw !== undefined) {
        fail('invalid_date', '初试日期格式不正确');
      }
      const target = text(payload.target, '目标院校 / 专业', 60);
      const goal = payload.dailyGoalMinutes;
      if (!Number.isInteger(goal) || goal < 30 || goal > 1440) fail('invalid_input', '每日学习目标需在 0.5 到 24 小时之间');
      next.settings = { examDate, target, dailyGoalMinutes: goal };
      break;
    }
    case 'subject.add': {
      if (!isObject(payload)) fail('invalid_input', '科目内容无效');
      const name = text(payload.name, '科目名称', 16, { required: true });
      if (next.subjects.some(subject => subject.name.toLocaleLowerCase() === name.toLocaleLowerCase())) {
        fail('duplicate_subject', '已经存在同名科目');
      }
      if (next.subjects.length >= 12) fail('too_many_subjects', '最多只能添加 12 个科目');
      next.subjects.push({ id: id('subject'), name, color: nextColor(next.subjects) });
      break;
    }
    case 'subject.remove': {
      if (!isObject(payload) || typeof payload.id !== 'string') fail('invalid_input', '缺少科目标识');
      const subject = next.subjects.find(item => item.id === payload.id);
      if (!subject) fail('not_found', '科目不存在，可能已被删除');
      if (next.subjects.length <= 1) fail('last_subject', '至少需要保留一个科目');
      const usedBySchedule = next.schedule.some(item => item.subjectId === subject.id);
      const usedByLogs = next.logs.some(item => item.subjectId === subject.id);
      const usedByGoals = Object.values(next.months).some(goals => goals.some(item => item.subjectId === subject.id));
      if (usedBySchedule || usedByLogs || usedByGoals) {
        fail('subject_in_use', '该科目仍被安排、目标或学习记录使用，请先调整或删除相关内容');
      }
      next.subjects = next.subjects.filter(item => item.id !== subject.id);
      break;
    }
    case 'schedule.add': {
      const candidate = validateSchedulePayload(payload, next);
      checkOverlap(next.schedule, candidate);
      next.schedule = addToArray(next.schedule, { id: id('schedule'), ...candidate });
      break;
    }
    case 'schedule.update': {
      if (!isObject(payload) || typeof payload.id !== 'string') fail('invalid_input', '缺少安排标识');
      const index = next.schedule.findIndex(item => item.id === payload.id);
      if (index === -1) fail('not_found', '这项安排不存在，可能已被删除');
      const candidate = validateSchedulePayload(payload, next);
      checkOverlap(next.schedule, candidate, payload.id);
      next.schedule[index] = { id: payload.id, ...candidate };
      break;
    }
    case 'schedule.remove': {
      if (!isObject(payload) || typeof payload.id !== 'string') fail('invalid_input', '缺少安排标识');
      const originalLength = next.schedule.length;
      next.schedule = next.schedule.filter(item => item.id !== payload.id);
      if (next.schedule.length === originalLength) fail('not_found', '这项安排不存在，可能已被删除');
      break;
    }
    case 'schedule.applyTemplate': {
      const english = pickSubject(next.subjects, /英语|english/);
      const math = pickSubject(next.subjects, /数学|math/);
      const major = pickSubject(next.subjects, /专业|major/);
      const politics = pickSubject(next.subjects, /政治|politics/);
      const review = pickSubject(next.subjects, /专业|major/);
      const template = [];
      for (let weekday = 1; weekday <= 5; weekday += 1) {
        template.push({ weekday, start: '07:30', end: '08:30', title: '英语晨读', kind: 'study', subjectId: english.id, location: '晨读 / 单词', note: '背单词、朗读长难句，唤醒状态' });
        template.push({ weekday, start: '14:00', end: '16:00', title: '专业课精读', kind: 'study', subjectId: major.id, location: '图书馆', note: '教材精读 + 章节框架' });
      }
      for (const weekday of [1, 3, 5]) {
        template.push({ weekday, start: '09:00', end: '11:00', title: '数学强化', kind: 'study', subjectId: math.id, location: '自习室', note: '知识点强化 + 限时练习' });
        template.push({ weekday, start: '19:00', end: '20:00', title: '政治精讲', kind: 'study', subjectId: politics.id, location: '自习室', note: '听课 + 对应刷题' });
      }
      for (const weekday of [2, 4]) {
        template.push({ weekday, start: '09:00', end: '11:00', title: '专业课梳理', kind: 'study', subjectId: major.id, location: '自习室', note: '整理笔记与章节习题' });
      }
      template.push({ weekday: 6, start: '09:00', end: '11:00', title: '本周错题复盘', kind: 'study', subjectId: review.id, location: '自习室', note: '回看错题，补齐薄弱知识点' });
      template.push({ weekday: 7, start: '19:00', end: '20:00', title: '周计划与复盘', kind: 'study', subjectId: english.id, location: '自习室', note: '复盘本周，列出下周重点' });
      for (const entry of template) {
        const candidate = { ...entry };
        if (!next.schedule.some(existing => scheduleWeekdays(existing).includes(candidate.weekday)
          && existing.start < candidate.end && candidate.start < existing.end)) {
          next.schedule.push({
            id: id('schedule'), ...candidate, weekday: candidate.weekday, repeat: 'weekly', weekdays: [candidate.weekday],
            location: candidate.location ?? '', note: candidate.note ?? '',
          });
        }
      }
      break;
    }
    case 'goal.save': {
      if (!isObject(payload)) fail('invalid_input', '目标内容无效');
      if (!isValidMonthKey(payload.month)) fail('invalid_input', '月份格式不正确');
      if (typeof payload.subjectId !== 'string' || !next.subjects.some(subject => subject.id === payload.subjectId)) {
        fail('invalid_subject', '所选科目不存在，可能已被删除');
      }
      const targetHours = payload.targetHours;
      if (typeof targetHours !== 'number' || !Number.isFinite(targetHours)
        || targetHours < 0.5 || targetHours > 500
        || Math.abs(targetHours * 2 - Math.round(targetHours * 2)) > 1e-9) {
        fail('invalid_input', '目标时长需在 0.5 到 500 小时之间，并以 0.5 小时为单位');
      }
      const note = text(payload.note, '本月重点', 120);
      const goals = [...(next.months[payload.month] ?? [])];
      const index = goals.findIndex(goal => goal.subjectId === payload.subjectId);
      const goal = { subjectId: payload.subjectId, targetHours, note };
      if (index === -1) goals.push(goal);
      else goals[index] = goal;
      next.months[payload.month] = goals;
      break;
    }
    case 'goal.remove': {
      if (!isObject(payload) || !isValidMonthKey(payload.month) || typeof payload.subjectId !== 'string') {
        fail('invalid_input', '目标标识无效');
      }
      const goals = next.months[payload.month];
      if (!Array.isArray(goals)) fail('not_found', '这个月还没有可删除的目标');
      const remaining = goals.filter(goal => goal.subjectId !== payload.subjectId);
      if (remaining.length === goals.length) fail('not_found', '目标不存在，可能已被删除');
      if (remaining.length === 0) delete next.months[payload.month];
      else next.months[payload.month] = remaining;
      break;
    }
    case 'goal.applyTemplate': {
      if (!isObject(payload) || !isValidMonthKey(payload.month)) fail('invalid_input', '月份格式不正确');
      const goals = [...(next.months[payload.month] ?? [])];
      for (const subject of next.subjects) {
        if (!goals.some(goal => goal.subjectId === subject.id)) {
          goals.push({ subjectId: subject.id, targetHours: suggestedGoalHours(subject.name), note: '' });
        }
      }
      if (goals.length > 0) next.months[payload.month] = goals;
      break;
    }
    case 'log.add': {
      if (!isObject(payload)) fail('invalid_input', '学习记录内容无效');
      if (!isValidDateKey(payload.date)) fail('invalid_date', '学习日期格式不正确');
      if (payload.date > dateKey(now)) fail('future_date', '不能记录未来的学习时间');
      if (typeof payload.subjectId !== 'string' || !next.subjects.some(subject => subject.id === payload.subjectId)) {
        fail('invalid_subject', '所选科目不存在，可能已被删除');
      }
      if (!Number.isInteger(payload.minutes) || payload.minutes < 1 || payload.minutes > MAX_LOG_MINUTES) {
        fail('invalid_input', '学习时长需为 1 到 1440 分钟的整数');
      }
      const content = text(payload.content, '学习内容', 100);
      next.logs = addToArray(next.logs, {
        id: id('log'),
        date: payload.date,
        subjectId: payload.subjectId,
        minutes: payload.minutes,
        content,
        createdAt: new Date(now).toISOString(),
      });
      break;
    }
    case 'log.remove': {
      if (!isObject(payload) || typeof payload.id !== 'string') fail('invalid_input', '缺少学习记录标识');
      const originalLength = next.logs.length;
      next.logs = next.logs.filter(item => item.id !== payload.id);
      if (next.logs.length === originalLength) fail('not_found', '学习记录不存在，可能已被删除');
      break;
    }
    case 'data.reset': {
      return createInitialState(now);
    }
    default:
      fail('unknown_action', '不支持的操作类型');
  }
  assertValidState(next);
  return next;
}

/**
 * Durable, serialized JSON store owned by this plugin. The temporary file is
 * renamed over the target only after it has been fully written.
 */
export function createPlannerStore({ dataFile, now = () => new Date() }) {
  if (typeof dataFile !== 'string' || dataFile.length === 0) throw new Error('kaoyan-plan: dataFile is required');
  let current = null;
  let tail = Promise.resolve();

  function enqueue(task) {
    const result = tail.then(task, task);
    tail = result.then(() => undefined, () => undefined);
    return result;
  }

  async function readInitial() {
    let raw;
    try {
      raw = await readFile(dataFile, 'utf8');
    } catch (error) {
      if (error && error.code === 'ENOENT') return createInitialState(now());
      throw new PlanError('storage_unavailable', '无法读取本机学习数据，请检查 DSH 存储目录的访问权限');
    }
    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      fail('data_invalid', '本机学习数据文件不是有效的 JSON，已停止写入以保护原文件');
    }
    return assertValidState(parsed);
  }

  async function persist(state) {
    const temp = `${dataFile}.${process.pid}.${Date.now()}.tmp`;
    try {
      await mkdir(dirname(dataFile), { recursive: true });
      await writeFile(temp, `${JSON.stringify(state, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
      await rename(temp, dataFile);
    } catch {
      try { await rm(temp, { force: true }); } catch { /* best-effort cleanup */ }
      fail('storage_unavailable', '无法保存本机学习数据，请检查 DSH 存储目录的访问权限');
    }
  }

  return {
    /** Read through the same queue so a load cannot overtake an in-flight save. */
    load() {
      return enqueue(async () => {
        if (current === null) current = await readInitial();
        return current;
      });
    },

    /** Apply and durably save one command. State stays unchanged on any failure. */
    mutate(type, payload) {
      return enqueue(async () => {
        if (current === null) current = await readInitial();
        const next = applyAction(current, { type, payload }, now());
        await persist(next);
        current = next;
        return next;
      });
    },
  };
}
