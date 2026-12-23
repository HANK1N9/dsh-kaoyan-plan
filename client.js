window.__ModuleLoader__.load({
  id: '@local/kaoyan-plan',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const { useState, useEffect, useMemo, useRef, useCallback } = React;

    const NS = 'kaoyan-plan';
    const PANEL_ID = 'kaoyan-plan';
    const API = '/kaoyan-plan/api';
    const COLOR_KEYS = ['blue', 'green', 'amber', 'red', 'violet', 'cyan'];
    const WEEKDAY_INDEX = [1, 2, 3, 4, 5, 6, 7];

    function pad2(value) {
      return String(value).padStart(2, '0');
    }

    function dateKey(date) {
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
    }

    function monthKey(date) {
      return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
    }

    function parseDateKey(value) {
      const [year, month, day] = String(value).split('-').map(Number);
      return new Date(year, month - 1, day);
    }

    function addDays(date, count) {
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);
    }

    function addMonths(date, count) {
      return new Date(date.getFullYear(), date.getMonth() + count, 1);
    }

    function mondayOf(date) {
      const day = date.getDay() || 7;
      return new Date(date.getFullYear(), date.getMonth(), date.getDate() - (day - 1));
    }

    function weekdayIndex(date) {
      return (date.getDay() + 6) % 7;
    }

    function datesOfWeek(date) {
      const monday = mondayOf(date);
      return WEEKDAY_INDEX.map((_, index) => addDays(monday, index));
    }

    function dateRangeOfLastDays(dayCount, now) {
      const dates = [];
      for (let offset = dayCount - 1; offset >= 0; offset -= 1) dates.push(addDays(now, -offset));
      return dates;
    }

    function hoursOf(minutes) {
      return minutes / 60;
    }

    function fmtHours(minutes) {
      const value = Math.round((minutes / 60) * 10) / 10;
      return Number.isInteger(value) ? String(value) : value.toFixed(1).replace(/0$/, '');
    }

    function fmtDuration(minutes) {
      if (minutes < 60) return `${minutes}m`;
      const hours = Math.floor(minutes / 60);
      const rest = minutes % 60;
      return rest === 0 ? `${hours}h` : `${hours}h ${rest}m`;
    }

    function fmtPct(value) {
      return `${Math.round(value)}%`;
    }

    function clampPercent(value) {
      return Math.max(0, Math.min(100, value));
    }

    function timeToMinutes(value) {
      const [hour, minute] = String(value).split(':').map(Number);
      return hour * 60 + minute;
    }

    function sortSchedule(entries) {
      return [...entries].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
    }

    function scheduleWeekdays(entry) {
      return Array.isArray(entry.weekdays) && entry.weekdays.length ? [...entry.weekdays] : [entry.weekday];
    }

    function scheduleRepeatMode(entry) {
      if (entry.repeat === 'daily' || entry.repeat === 'weekly' || entry.repeat === 'custom') return entry.repeat;
      const weekdays = scheduleWeekdays(entry);
      return weekdays.length === WEEKDAY_INDEX.length ? 'daily' : weekdays.length === 1 ? 'weekly' : 'custom';
    }

    function repeatLabelFromDays(days, t) {
      const sorted = [...days].sort((a, b) => a - b);
      if (sorted.length === WEEKDAY_INDEX.length) return t('schedule.repeatDaily');
      const names = sorted.map(day => t(`weekdayShort.${day - 1}`)).join(t('schedule.weekdaySeparator'));
      return t('schedule.repeatOnDays', { days: names });
    }

    function scheduleRepeatLabel(entry, t) {
      return repeatLabelFromDays(scheduleWeekdays(entry), t);
    }

    function sortLogs(logs) {
      return [...logs].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
    }

    function formatLongDate(date, localeId, t) {
      const formatted = new Intl.DateTimeFormat(localeId, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
      return `${formatted} · ${t(`weekday.${weekdayIndex(date)}`)}`;
    }

    function formatMonth(date, localeId) {
      return new Intl.DateTimeFormat(localeId, { year: 'numeric', month: 'long' }).format(date);
    }

    function formatShortDate(date, localeId) {
      return new Intl.DateTimeFormat(localeId, { month: 'numeric', day: 'numeric' }).format(date);
    }

    function formatMonthDay(date, localeId) {
      return new Intl.DateTimeFormat(localeId, { month: 'short', day: 'numeric' }).format(date);
    }

    function formatDateWithYear(date, localeId) {
      return new Intl.DateTimeFormat(localeId, { year: 'numeric', month: 'short', day: 'numeric' }).format(date);
    }

    function errorKey(code) {
      const known = {
        schedule_overlap: 'err.schedule_overlap',
        subject_in_use: 'err.subject_in_use',
        last_subject: 'err.last_subject',
        duplicate_subject: 'err.duplicate_subject',
        too_many_subjects: 'err.too_many_subjects',
        future_date: 'err.future_date',
        invalid_date: 'err.invalid_date',
        invalid_time: 'err.invalid_time',
        invalid_subject: 'err.invalid_subject',
        data_invalid: 'err.data_invalid',
        storage_unavailable: 'err.storage_unavailable',
        not_found: 'err.not_found',
        busy: 'err.busy',
      };
      return known[code] || 'err.generic';
    }

    const ICONS = {
      plus: [['path', { d: 'M12 5v14M5 12h14' }]],
      close: [['path', { d: 'M6 6l12 12M18 6L6 18' }]],
      sliders: [
        ['path', { d: 'M4 7h9M18 7h2M4 17h2M11 17h9' }],
        ['circle', { cx: 16, cy: 7, r: 2.3 }],
        ['circle', { cx: 8, cy: 17, r: 2.3 }],
      ],
      arrowLeft: [['path', { d: 'M19 12H5M11 18l-6-6 6-6' }]],
      chevronLeft: [['path', { d: 'M15 6l-6 6 6 6' }]],
      chevronRight: [['path', { d: 'M9 6l6 6-6 6' }]],
      overview: [
        ['rect', { x: 4, y: 4, width: 6, height: 6, rx: 1.5 }],
        ['rect', { x: 14, y: 4, width: 6, height: 6, rx: 1.5 }],
        ['rect', { x: 4, y: 14, width: 6, height: 6, rx: 1.5 }],
        ['rect', { x: 14, y: 14, width: 6, height: 6, rx: 1.5 }],
      ],
      calendar: [
        ['rect', { x: 3.5, y: 5, width: 17, height: 15.5, rx: 2.5 }],
        ['path', { d: 'M16 3v4M8 3v4M3.5 10h17' }],
      ],
      book: [['path', { d: 'M2.8 5.5c3.5-1.2 7-1 10 1.5 3-2.5 6.5-2.7 10-1.5v13c-3.5-1.2-7-1-10 1.5-3-2.5-6.5-2.7-10-1.5v-13ZM12.8 7v13' }]],
      target: [
        ['circle', { cx: 12, cy: 12, r: 8.2 }],
        ['circle', { cx: 12, cy: 12, r: 4.2 }],
        ['circle', { cx: 12, cy: 12, r: 1, fill: 'currentColor', stroke: 'none' }],
      ],
      chart: [['path', { d: 'M4 20V10M12 20V4M20 20v-7M2.5 20h19' }]],
      clock: [
        ['circle', { cx: 12, cy: 12, r: 8.5 }],
        ['path', { d: 'M12 7.5v5l3.2 2' }],
      ],
      edit: [['path', { d: 'M4 20h4L19 9l-4-4L4 16v4ZM14 6l4 4' }]],
      trash: [['path', { d: 'M4 7h16M9 7V4h6v3M6.5 7l.9 13h9.2l.9-13M10 11v5M14 11v5' }]],
      pin: [['path', { d: 'M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11ZM12 12.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z' }]],
      check: [['path', { d: 'M5 12.5l4.5 4.5L19 7' }]],
      sparkles: [['path', { d: 'M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7L12 3ZM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z' }]],
      flame: [['path', { d: 'M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2.5-5 .3 2 1.5 2.5 2.5 2.5C12 8 11 6 12 3Z' }]],
      refresh: [['path', { d: 'M20 11a8 8 0 0 0-14.9-4M4 4v5h5M4 13a8 8 0 0 0 14.9 4M20 20v-5h-5' }]],
      alert: [
        ['circle', { cx: 12, cy: 12, r: 8.5 }],
        ['path', { d: 'M12 8v5M12 16.4h.01' }],
      ],
      bookCheck: [
        ['path', { d: 'M2.8 5.5c3.5-1.2 7-1 10 1.5 3-2.5 6.5-2.7 10-1.5v13c-3.5-1.2-7-1-10 1.5-3-2.5-6.5-2.7-10-1.5v-13ZM12.8 7v13' }],
        ['path', { d: 'M6 11l1.8 1.8L11 9.5' }],
      ],
      cap: [['path', { d: 'M2.5 9L12 4l9.5 5L12 14 2.5 9ZM6 11.5V16c3.4 2.5 8.6 2.5 12 0v-4.5M21.5 9v5.5' }]],
    };

    function Icon({ name, size = 16, className, style }) {
      const shapes = ICONS[name] || ICONS.book;
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.75,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        className,
        style: { flex: 'none', ...style },
      }, ...shapes.map(([tag, attrs], index) => h(tag, { key: index, ...attrs })));
    }

    function KaoyanNavIcon({ size = 16 }) {
      return h('svg', {
        width: size,
        height: size,
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.75,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        style: { display: 'block' },
      },
        h('path', { d: 'M2.8 5.5c3.5-1.2 7-1 10 1.5 3-2.5 6.5-2.7 10-1.5v13c-3.5-1.2-7-1-10 1.5-3-2.5-6.5-2.7-10-1.5v-13ZM12.8 7v13' }),
        h('path', { d: 'M15.2 4.8v4.7l1.8-1.25 1.8 1.25V5.5' }),
      );
    }

    function percentOf(minutes, targetHours) {
      if (!targetHours || targetHours <= 0) return 0;
      return clampPercent((minutes / 60 / targetHours) * 100);
    }

    function minutesForDate(logs, date) {
      return logs.reduce((sum, log) => sum + (log.date === date ? log.minutes : 0), 0);
    }

    function minutesForSubject(logs, subjectId) {
      return logs.reduce((sum, log) => sum + (log.subjectId === subjectId ? log.minutes : 0), 0);
    }

    function minutesForMonth(logs, month) {
      return logs.reduce((sum, log) => sum + (log.date.startsWith(`${month}-`) ? log.minutes : 0), 0);
    }

    function minutesForSubjectMonth(logs, subjectId, month) {
      return logs.reduce((sum, log) => sum + (log.subjectId === subjectId && log.date.startsWith(`${month}-`) ? log.minutes : 0), 0);
    }

    function monthCompletion(logs, goals, month) {
      let targetMinutes = 0;
      let completedMinutes = 0;
      for (const goal of goals || []) {
        const target = goal.targetHours * 60;
        targetMinutes += target;
        completedMinutes += Math.min(minutesForSubjectMonth(logs, goal.subjectId, month), target);
      }
      return {
        targetMinutes,
        completedMinutes,
        percent: targetMinutes > 0 ? clampPercent((completedMinutes / targetMinutes) * 100) : 0,
      };
    }

    function computeStreak(logs, now) {
      let cursor = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      if (minutesForDate(logs, dateKey(cursor)) === 0) cursor = addDays(cursor, -1);
      let count = 0;
      while (minutesForDate(logs, dateKey(cursor)) > 0) {
        count += 1;
        cursor = addDays(cursor, -1);
      }
      return count;
    }

    const ACTIVITY_WEEKS = 53;
    const ACTIVITY_LEVELS = 8;

    /**
     * 0 = no study; 1–8 = increasing blue intensity; 8 = reached the daily goal.
     * The seven positive bands below the goal sit on a square-root curve, so short
     * sessions stay distinguishable even when the daily goal is high.
     */
    function activityLevel(minutes, dailyGoalMinutes) {
      if (!(minutes > 0)) return 0;
      const goal = dailyGoalMinutes > 0 ? dailyGoalMinutes : 360;
      if (minutes >= goal) return ACTIVITY_LEVELS;
      const curve = Math.sqrt((minutes * (ACTIVITY_LEVELS - 1) ** 2) / goal);
      return Math.min(ACTIVITY_LEVELS - 1, Math.floor(curve + 1e-9) + 1);
    }

    /** Aggregate logs into 53 Monday-to-Sunday columns, ending with the week containing `now`. */
    function buildActivityCalendar(logs, now, dailyGoalMinutes, weekCount = ACTIVITY_WEEKS) {
      const today = dateKey(now);
      const firstWeek = addDays(mondayOf(now), -(weekCount - 1) * 7);
      const minutesByDate = new Map();
      for (const log of logs || []) {
        if (!Number.isFinite(log.minutes) || log.minutes <= 0 || log.date > today) continue;
        minutesByDate.set(log.date, (minutesByDate.get(log.date) || 0) + log.minutes);
      }
      const weeks = [];
      let totalMinutes = 0;
      let activeDays = 0;
      for (let column = 0; column < weekCount; column += 1) {
        const days = [];
        for (let weekday = 0; weekday < 7; weekday += 1) {
          const date = addDays(firstWeek, column * 7 + weekday);
          const key = dateKey(date);
          const future = key > today;
          const minutes = future ? 0 : (minutesByDate.get(key) || 0);
          if (minutes > 0) {
            totalMinutes += minutes;
            activeDays += 1;
          }
          days.push({
            key, date, minutes, future,
            level: future ? -1 : activityLevel(minutes, dailyGoalMinutes),
            isToday: key === today,
          });
        }
        weeks.push(days);
      }
      return {
        weeks,
        start: firstWeek,
        end: new Date(now.getFullYear(), now.getMonth(), now.getDate()),
        totalMinutes,
        activeDays,
        today,
      };
    }

    /** Place a short month name above the first week column that contains that month. */
    function activityMonthLabels(weeks, localeId) {
      const labels = [];
      const seen = new Set();
      weeks.forEach((days, column) => {
        for (const day of days) {
          if (day.future) continue;
          const month = day.date.getMonth();
          const key = `${day.date.getFullYear()}-${month}`;
          if (seen.has(key)) continue;
          seen.add(key);
          const candidate = {
            column,
            key,
            label: new Intl.DateTimeFormat(localeId, { month: 'short' }).format(day.date),
          };
          const previous = labels[labels.length - 1];
          if (previous && column - previous.column < 2) labels[labels.length - 1] = candidate;
          else labels.push(candidate);
        }
      });
      return labels;
    }

    function subjectColor(subject) {
      return `kp-c-${subject?.color && COLOR_KEYS.includes(subject.color) ? subject.color : 'blue'}`;
    }

    function findSubject(subjects, id) {
      return subjects.find(subject => subject.id === id) ?? null;
    }

    function monthGoal(monthGoals, subjectId) {
      return (monthGoals || []).find(goal => goal.subjectId === subjectId) ?? null;
    }

    function hasScheduleConflict(schedule, candidate, excludeId) {
      for (const weekday of scheduleWeekdays(candidate)) {
        const conflict = schedule.find(entry => entry.id !== excludeId
          && scheduleWeekdays(entry).includes(weekday)
          && entry.start < candidate.end
          && candidate.start < entry.end);
        if (conflict) return { entry: conflict, weekday };
      }
      return null;
    }

    const MESSAGES = {
      zh: {
        panel: '考研计划',
        brandName: '研途',
        brandSub: '考研学习工作台',
        backToChat: '返回对话',
        settings: '设置',
        'save.saving': '保存中…',
        'save.saved': '已自动保存到本机',
        'save.failed': '上次保存失败',
        footer: '数据仅保存在本机 · 不上传网络',
        'tabs.overview': '总览',
        'tabs.schedule': '课程表',
        'tabs.plan': '月度计划',
        'tabs.progress': '学习进度',
        loading: '正在打开你的学习工作台…',
        'loadErrorTitle': '暂时无法读取学习数据',
        'loadErrorText': '请确认 DSH 本机数据服务正在运行，然后再试一次。',
        retry: '重试',
        'common.cancel': '取消',
        'common.save': '保存',
        'common.saveChanges': '保存更改',
        'common.delete': '删除',
        'common.edit': '编辑',
        'common.close': '关闭',
        'common.confirm': '确认',
        'common.today': '今天',
        'common.thisMonth': '回到本月',
        'common.days': '天',
        'weekday.0': '周一',
        'weekday.1': '周二',
        'weekday.2': '周三',
        'weekday.3': '周四',
        'weekday.4': '周五',
        'weekday.5': '周六',
        'weekday.6': '周日',
        'weekdayShort.0': '一',
        'weekdayShort.1': '二',
        'weekdayShort.2': '三',
        'weekdayShort.3': '四',
        'weekdayShort.4': '五',
        'weekdayShort.5': '六',
        'weekdayShort.6': '日',
        'aria.progress': '{name} 进度 {percent}%',
        'aria.weekBar': '{date}，{hours} 小时',
        'aria.ring': '今日专注进度 {percent}%',
        'aria.activityGrid': '近一年学习活跃度日历，使用方向键逐日查看',
        'aria.activityDay': '{date}，学习 {duration}',
        'aria.activityDayEmpty': '{date}，没有学习记录',
        'err.generic': '操作未完成，请稍后重试',
        'err.network': '无法连接到本机数据服务，请确认 DSH 正在运行',
        'err.schedule_overlap': '这个时段和已有安排冲突，请调整时间',
        'err.subject_in_use': '该科目仍被安排、目标或学习记录使用，请先调整或删除相关内容',
        'err.last_subject': '至少需要保留一个科目',
        'err.duplicate_subject': '已经存在同名科目',
        'err.too_many_subjects': '最多只能添加 12 个科目',
        'err.future_date': '不能记录未来的学习时间',
        'err.invalid_date': '日期格式不正确',
        'err.invalid_time': '结束时间必须晚于开始时间',
        'err.invalid_subject': '所选科目不存在，可能已被删除',
        'err.data_invalid': '本机学习数据文件异常，已停止写入以保护原文件',
        'err.storage_unavailable': '本机学习数据暂时无法保存，请检查存储目录权限',
        'err.not_found': '这条内容已经不存在，可能已被删除',
        'err.busy': '上一步还在保存，请稍候',
        'err.title_required': '请填写安排名称',
        'err.name_required': '请输入科目名称',
        'err.name_long': '科目名称不能超过 16 个字符',
        'err.duration_range': '学习时长需为 1–1440 分钟的整数',
        'err.target_range': '目标时长需在 0.5 到 500 小时之间',
        'err.target_step': '目标时长请以 0.5 小时为单位',
        'err.settings_goal': '每日目标需在 0.5 到 24 小时之间',
        'err.settings_date': '初试日期格式不正确',
        'err.same_subject': '这个科目本月已经有目标了，直接编辑它就可以',
        'err.time_required': '请填写开始时间和结束时间',
        'err.overlap_with': '与「{title}」在{day}的时间重叠，请调整时段或重复日期',
        'err.weekdays_required': '请至少选择一天用于重复',
        'err.unknown': '操作未完成，请稍后重试',
        'toast.logSaved': '已记录本次学习',
        'toast.logRemoved': '已删除学习记录',
        'toast.scheduleAdded': '安排已添加',
        'toast.scheduleSaved': '安排已更新',
        'toast.scheduleRemoved': '安排已删除',
        'toast.scheduleTemplate': '已套用备考周模板',
        'toast.goalSaved': '月度目标已保存',
        'toast.goalRemoved': '月度目标已删除',
        'toast.goalTemplate': '已套用月度目标模板',
        'toast.settingsSaved': '设置已保存',
        'toast.subjectAdded': '科目已添加',
        'toast.subjectRemoved': '科目已删除',
        'toast.dataReset': '已恢复初始状态',
        'confirm.delete': '确认删除',
        'confirm.deleteLogTitle': '删除这条学习记录？',
        'confirm.deleteLogText': '删除后无法恢复，相关进度会同步减少。',
        'confirm.deleteGoalTitle': '删除「{name}」的本月目标？',
        'confirm.deleteGoalText': '目标会立即移除，已记录的学习时长会保留。',
        'confirm.deleteSubjectTitle': '删除科目「{name}」？',
        'confirm.deleteSubjectText': '该科目尚未用于课表、目标或学习记录，删除后无法恢复。',
        'confirm.deleteScheduleTitle': '删除安排「{title}」？',
        'confirm.deleteScheduleText': '删除后，这项安排在所有重复日期都不再显示。',
        'overview.examLabel': '距离初试还有',
        'overview.examLabelToday': '今天就是初试日',
        'overview.examLabelPast': '目标初试日',
        'overview.examUnit': '天',
        'overview.examToday': '今天',
        'overview.examPast': '初试日已过去',
        'overview.examUnset': '尚未设置初试日期',
        'overview.examHint': '目标初试日',
        'overview.examEdit': '修改日期',
        'overview.targetUnset': '写下目标院校与专业，让每天的努力更有方向',
        'overview.heroHint': '稳住节奏，每天向前一步。',
        'overview.heroTodayDone': '今天的专注已经达标，记得休息。',
        'overview.todayFocus': '今日专注',
        'overview.todayGoalLabel': '每日目标 {hours}h',
        'overview.recordStudy': '记录学习',
        'overview.addSchedule': '添加安排',
        'overview.todayAgenda': '今日安排',
        'overview.todayEmptyTitle': '今天还没有固定安排',
        'overview.todayEmptyText': '把复习时段写进课表，到点就开始。',
        'overview.viewTimetable': '查看课表',
        'overview.weekFocus': '本周专注',
        'overview.weekTotal': '本周累计',
        'overview.monthGoals': '本月目标',
        'overview.manageGoals': '管理目标',
        'overview.monthEmptyTitle': '这个月还没有目标',
        'overview.monthEmptyText': '给每个科目定一个够得着的时长目标。',
        'overview.createPlan': '制定月度计划',
        'overview.remaining': '还差 {hours}h',
        'overview.goalDone': '已达标',
        'overview.recent': '最近学习',
        'overview.allLogs': '全部记录',
        'overview.recentEmptyTitle': '还没有学习记录',
        'overview.recentEmptyText': '完成一段专注学习后，在这里记一笔。',
        'overview.firstLog': '记录第一笔',
        'overview.activity': '学习活跃度',
        'overview.activitySummary': '过去一年 · 累计 {hours} 小时 · 活跃 {days} 天',
        'overview.activityLess': '少',
        'overview.activityMore': '多',
        'overview.activityHint': '每一格代表一天；蓝色共分 8 档逐级增强，当天学习投入越多颜色越醒目，最高一档表示达成了每日目标。',
        'overview.activityEmptyHint': '过去一年还没有学习记录；蓝色逐档增强，投入越多颜色越醒目，从今天点亮第一格。',
        'schedule.title': '一周课表',
        'schedule.subtitle': '固定安排可按周、每天或自选星期重复，学校课程与自习计划都在这里。',
        'schedule.add': '添加安排',
        'schedule.filterAll': '全部',
        'schedule.filterStudy': '自习计划',
        'schedule.filterClass': '学校课程',
        'schedule.emptyTitle': '把一周的学习节奏排出来',
        'schedule.emptyText': '添加学校课程或固定的自习时段。需要灵感的话，可以先套用一份可修改的备考周模板。',
        'schedule.useTemplate': '套用备考周模板',
        'schedule.addFirst': '添加第一项安排',
        'schedule.templateNote': '模板包含 20 项自习安排，可逐项修改或删除',
        'schedule.noMatch': '这个筛选下暂时没有安排。',
        'schedule.recurringHint': '支持每天与自定义重复',
        'schedule.currentWeek': '本周',
        'schedule.modalAdd': '添加安排',
        'schedule.modalEdit': '编辑安排',
        'schedule.modalSubtitle': '设置安排时间，并选择每周、每天或自定义星期重复。',
        'schedule.modalEditRepeatingSubtitle': '这条安排每周重复 {n} 天；保存或删除会统一作用于所有重复日期。',
        'schedule.saveRepeating': '更新所有重复日期',
        'schedule.fieldTitle': '安排名称',
        'schedule.titlePlaceholderStudy': '例如：数学强化 · 极限与连续',
        'schedule.titlePlaceholderClass': '例如：数据结构',
        'schedule.fieldKind': '安排类型',
        'schedule.kindStudy': '自习计划',
        'schedule.kindClass': '学校课程',
        'schedule.fieldSubject': '所属科目',
        'schedule.fieldWeekday': '星期',
        'schedule.fieldRepeat': '重复方式',
        'schedule.repeatWeekly': '每周',
        'schedule.repeatDaily': '每天',
        'schedule.repeatCustom': '自定义',
        'schedule.repeatOnDays': '每周{days}',
        'schedule.weekdaySeparator': '、',
        'schedule.repeatSummary': '重复：{label}',
        'schedule.repeatDailyHint': '每周七天都会出现在课表中，只需添加这一次。',
        'schedule.repeatChooseHint': '选择每周重复的日期，可多选。',
        'schedule.fieldRepeatDays': '选择每周重复的日期',
        'schedule.repeatPresets': '快捷选择',
        'schedule.repeatWorkdays': '工作日',
        'schedule.repeatWeekend': '周末',
        'schedule.fieldStart': '开始时间',
        'schedule.fieldEnd': '结束时间',
        'schedule.fieldLocation': '地点',
        'schedule.locationPlaceholder': '例如：图书馆 3 楼',
        'schedule.fieldNote': '备注',
        'schedule.notePlaceholder': '可选，例如：带讲义和错题本',
        'schedule.optional': '可选',
        'schedule.delete': '删除安排',
        'plan.title': '月度计划',
        'plan.subtitle': '把大目标拆成每个月可完成的专注时长。',
        'plan.prevMonth': '上个月',
        'plan.nextMonth': '下个月',
        'plan.targetTotal': '本月目标',
        'plan.loggedTotal': '已投入',
        'plan.completion': '完成进度',
        'plan.daysLeft': '本月还剩 {n} 天',
        'plan.daysLeftToday': '本月最后一天',
        'plan.daysLeftPast': '这个月已经结束',
        'plan.daysFuture': '距这个月开始还有 {n} 天',
        'plan.summaryEmpty': '还没有设定本月目标。先定方向，再开始积累。',
        'plan.summaryHint': '学习记录会自动汇总；单科超出目标的部分会计入「已投入」，但不计入总完成进度。',
        'plan.addGoal': '添加目标',
        'plan.useTemplate': '套用均衡目标模板',
        'plan.templateHint': '为现有科目填入建议时长，之后可随时调整。',
        'plan.goalsHeading': '本月目标',
        'plan.goalsCount': '{n} 个目标',
        'plan.emptyTitle': '这个月还没有目标',
        'plan.emptyText': '建议每个科目只设一个时长目标，专注时长会自动累计。',
        'plan.allGoalsSet': '所有科目都已设目标',
        'plan.modalAdd': '添加月度目标',
        'plan.modalEdit': '编辑月度目标',
        'plan.modalSubtitle': '为一个科目设定本月的专注时长目标。',
        'plan.fieldSubject': '科目',
        'plan.fieldHours': '目标时长（小时）',
        'plan.fieldNote': '本月重点',
        'plan.notePlaceholder': '可选，例如：单词二轮 + 阅读真题精练',
        'plan.hoursHint': '以 0.5 小时为单位，范围为 0.5–500 小时。',
        'plan.delete': '删除目标',
        'plan.loggedOfTarget': '已学 {logged}h / 目标 {target}h',
        'plan.remaining': '还差 {hours}h',
        'plan.reached': '已达标',
        'plan.noNote': '点击编辑，给这个目标补一句可执行的说明。',
        'plan.noAvailableSubject': '每个科目都已有一个目标。',
        'progress.title': '学习进度',
        'progress.subtitle': '每一次专注都算数。回看节奏，调整下一步。',
        'progress.logStudy': '记录学习',
        'progress.total': '累计专注',
        'progress.thisWeek': '本周专注',
        'progress.streak': '连续打卡',
        'progress.monthCompletion': '本月目标',
        'progress.daysUnit': '天',
        'progress.sessions': '{n} 条学习记录',
        'progress.streakEmpty': '今天开始打卡',
        'progress.streakHint': '保持连续，节奏更稳',
        'progress.noGoalYet': '尚未设定',
        'progress.goalSummary': '{logged}h / {target}h',
        'progress.subjects': '科目进度',
        'progress.manageSubjects': '管理科目',
        'progress.totalForSubject': '累计 {hours}h',
        'progress.monthForSubject': '本月 {logged}h / {target}h',
        'progress.totalCaption': '累计专注',
        'progress.monthNoGoal': '本月已学 {hours}h',
        'progress.setGoal': '设本月目标',
        'progress.editGoal': '调整目标',
        'progress.trend': '近 14 天专注趋势',
        'progress.trendHint': '每天记录的专注时长（小时）',
        'progress.logs': '学习记录',
        'progress.logsCount': '{n} 条',
        'progress.logsEmptyTitle': '学习记录还是空的',
        'progress.logsEmptyText': '完成一段学习后记录时长和内容，趋势和进度会自动更新。',
        'progress.showMore': '显示更多',
        'progress.showingAll': '已显示全部',
        'progress.deleteLog': '删除这条学习记录',
        'progress.noContent': '日常学习',
        'progress.dateLoggedTotal': '共 {hours}h',
        'log.modalTitle': '记录学习',
        'log.modalSubtitle': '记下刚刚完成的专注，进度会自动更新。',
        'log.fieldSubject': '科目',
        'log.fieldDate': '日期',
        'log.fieldMinutes': '时长（分钟）',
        'log.fieldContent': '学习内容',
        'log.contentPlaceholder': '可选，例如：高数第 3 章 + 10 道错题回顾',
        'log.quickMinutes': '快捷时长',
        'log.quickLabel': '{n} 分钟',
        'log.dateHint': '可以选择今天或过去的日期。',
        'log.optional': '可选',
        'log.modalSave': '保存记录',
        'settings.title': '设置',
        'settings.subtitle': '调整考试信息、常用科目与本机数据。',
        'settings.examSection': '考试信息',
        'settings.examDate': '目标初试日',
        'settings.examDateHint': '作为倒计时目标，默认日期只是占位，请按你的考试安排修改。',
        'settings.examDateUnset': '暂不设置',
        'settings.target': '目标院校 / 专业',
        'settings.targetPlaceholder': '例如：XX 大学 · 计算机技术',
        'settings.dailyGoal': '每日学习目标（小时）',
        'settings.dailyHint': '可用 0.5 小时调整；这是提醒线，不会阻止你继续学习。',
        'settings.subjectsSection': '常用科目',
        'settings.subjectsHint': '已用于课表、目标或学习记录的科目不能删除。',
        'settings.addSubjectPlaceholder': '添加新科目，例如：法硕综合',
        'settings.addSubject': '添加科目',
        'settings.subjectUsage': '{schedule} 项安排 · {logs} 条记录',
        'settings.subjectUsageGoals': ' · {goals} 个目标',
        'settings.removeSubject': '删除科目 {name}',
        'settings.dataSection': '本机数据',
        'settings.dataText': '学习数据会自动保存在本机 DSH 存储目录，不会上传到网络。',
        'settings.reset': '重置全部数据',
        'settings.resetConfirmTitle': '确定要重置全部数据吗？',
        'settings.resetConfirmText': '课程表、各月目标、学习记录、科目和考试设置都会被清空，并恢复为初始状态。此操作无法撤销。',
        'settings.resetCancel': '先不重置',
        'settings.resetConfirm': '确认重置',
        'settings.save': '保存设置',
      },
      en: {
        panel: 'Kaoyan planner',
        brandName: 'Yantu',
        brandSub: 'Postgraduate study workspace',
        backToChat: 'Back to chat',
        settings: 'Settings',
        'save.saving': 'Saving…',
        'save.saved': 'Saved locally',
        'save.failed': 'Last save failed',
        footer: 'Your data stays on this device · never uploaded',
        'tabs.overview': 'Overview',
        'tabs.schedule': 'Timetable',
        'tabs.plan': 'Monthly plan',
        'tabs.progress': 'Progress',
        loading: 'Opening your study workspace…',
        'loadErrorTitle': 'Couldn’t load your study data',
        'loadErrorText': 'Make sure the local DSH data service is running, then try again.',
        retry: 'Try again',
        'common.cancel': 'Cancel',
        'common.save': 'Save',
        'common.saveChanges': 'Save changes',
        'common.delete': 'Delete',
        'common.edit': 'Edit',
        'common.close': 'Close',
        'common.confirm': 'Confirm',
        'common.today': 'Today',
        'common.thisMonth': 'This month',
        'common.days': 'days',
        'weekday.0': 'Mon',
        'weekday.1': 'Tue',
        'weekday.2': 'Wed',
        'weekday.3': 'Thu',
        'weekday.4': 'Fri',
        'weekday.5': 'Sat',
        'weekday.6': 'Sun',
        'weekdayShort.0': 'Mon',
        'weekdayShort.1': 'Tue',
        'weekdayShort.2': 'Wed',
        'weekdayShort.3': 'Thu',
        'weekdayShort.4': 'Fri',
        'weekdayShort.5': 'Sat',
        'weekdayShort.6': 'Sun',
        'aria.progress': '{name} progress {percent}%',
        'aria.weekBar': '{date}, {hours} hours',
        'aria.ring': 'Today’s focus progress: {percent}%',
        'aria.activityGrid': 'Study activity over the past year. Use the arrow keys to explore by day.',
        'aria.activityDay': '{date}, studied {duration}',
        'aria.activityDayEmpty': '{date}, no study recorded',
        'err.generic': 'That didn’t work. Please try again.',
        'err.network': 'Can’t reach the local planner service. Make sure DSH is running.',
        'err.schedule_overlap': 'That time overlaps another entry. Pick a different time.',
        'err.subject_in_use': 'This subject is still used by an entry, goal, or study log. Remove those first.',
        'err.last_subject': 'Keep at least one subject.',
        'err.duplicate_subject': 'A subject with that name already exists.',
        'err.too_many_subjects': 'You can add up to 12 subjects.',
        'err.future_date': 'You can’t log study time in the future.',
        'err.invalid_date': 'Enter a valid date.',
        'err.invalid_time': 'The end time must be later than the start time.',
        'err.invalid_subject': 'That subject no longer exists.',
        'err.data_invalid': 'The local data file is invalid. Writes are paused to protect it.',
        'err.storage_unavailable': 'Couldn’t save your data. Check access to the DSH storage folder.',
        'err.not_found': 'This item no longer exists.',
        'err.busy': 'Still saving the previous change.',
        'err.title_required': 'Enter a name for this entry.',
        'err.name_required': 'Enter a subject name.',
        'err.name_long': 'Subject name must be at most 16 characters.',
        'err.duration_range': 'Duration must be a whole number from 1 to 1440 minutes.',
        'err.target_range': 'Target hours must be between 0.5 and 500.',
        'err.target_step': 'Use 0.5-hour steps for the target.',
        'err.settings_goal': 'Daily goal must be between 0.5 and 24 hours.',
        'err.settings_date': 'Enter a valid exam date.',
        'err.same_subject': 'This subject already has a goal for the month. Edit it instead.',
        'err.time_required': 'Enter both a start and an end time.',
        'err.overlap_with': 'That time overlaps “{title}” on {day}. Adjust the time or repeat days.',
        'err.weekdays_required': 'Select at least one day to repeat',
        'err.unknown': 'That didn’t work. Please try again.',
        'toast.logSaved': 'Study session added',
        'toast.logRemoved': 'Study session removed',
        'toast.scheduleAdded': 'Timetable entry added',
        'toast.scheduleSaved': 'Timetable entry updated',
        'toast.scheduleRemoved': 'Timetable entry removed',
        'toast.scheduleTemplate': 'Study-week template applied',
        'toast.goalSaved': 'Monthly goal saved',
        'toast.goalRemoved': 'Monthly goal removed',
        'toast.goalTemplate': 'Monthly goal template applied',
        'toast.settingsSaved': 'Settings saved',
        'toast.subjectAdded': 'Subject added',
        'toast.subjectRemoved': 'Subject removed',
        'toast.dataReset': 'Planner reset',
        'confirm.delete': 'Delete',
        'confirm.deleteLogTitle': 'Delete this study session?',
        'confirm.deleteLogText': 'This can’t be undone, and progress will update.',
        'confirm.deleteGoalTitle': 'Delete {name}’s goal for this month?',
        'confirm.deleteGoalText': 'The target will be removed; your study logs stay.',
        'confirm.deleteSubjectTitle': 'Remove subject “{name}”?',
        'confirm.deleteSubjectText': 'It isn’t used by any entry, goal, or log. This can’t be undone.',
        'confirm.deleteScheduleTitle': 'Delete “{title}”?',
        'confirm.deleteScheduleText': 'It will be removed from every day it repeats on.',
        'overview.examLabel': 'Days until the exam',
        'overview.examLabelToday': 'Today is exam day',
        'overview.examLabelPast': 'Target exam date',
        'overview.examUnit': 'days',
        'overview.examToday': 'Today',
        'overview.examPast': 'Exam date has passed',
        'overview.examUnset': 'No exam date set',
        'overview.examHint': 'Target exam day',
        'overview.examEdit': 'Edit date',
        'overview.targetUnset': 'Add your target school and major to keep your goal in sight',
        'overview.heroHint': 'Steady progress, one day at a time.',
        'overview.heroTodayDone': 'You’ve hit today’s focus goal. Remember to rest.',
        'overview.todayFocus': 'Today’s focus',
        'overview.todayGoalLabel': 'Daily goal {hours}h',
        'overview.recordStudy': 'Log study',
        'overview.addSchedule': 'Add to timetable',
        'overview.todayAgenda': 'Today’s timetable',
        'overview.todayEmptyTitle': 'Nothing scheduled for today',
        'overview.todayEmptyText': 'Put your study blocks on the timetable and start when the time comes.',
        'overview.viewTimetable': 'View timetable',
        'overview.weekFocus': 'Focus this week',
        'overview.weekTotal': 'Weekly total',
        'overview.monthGoals': 'This month’s goals',
        'overview.manageGoals': 'Manage goals',
        'overview.monthEmptyTitle': 'No goals for this month yet',
        'overview.monthEmptyText': 'Set a reachable study-hour target for each subject.',
        'overview.createPlan': 'Plan this month',
        'overview.remaining': '{hours}h to go',
        'overview.goalDone': 'Goal reached',
        'overview.recent': 'Recent study',
        'overview.allLogs': 'All sessions',
        'overview.recentEmptyTitle': 'No study sessions yet',
        'overview.recentEmptyText': 'After a focus session, log it here.',
        'overview.firstLog': 'Log your first session',
        'overview.activity': 'Study activity',
        'overview.activitySummary': 'Past year · {hours}h total · {days} active days',
        'overview.activityLess': 'Less',
        'overview.activityMore': 'More',
        'overview.activityHint': 'Each square is a day. Blue moves through eight levels as study time grows; the highest level means you reached your daily goal.',
        'overview.activityEmptyHint': 'No study recorded in the past year. More study time brings a stronger blue—log your first session to light up today.',
        'schedule.title': 'Weekly timetable',
        'schedule.subtitle': 'Recurring classes and study blocks — weekly, daily, or on your own chosen days.',
        'schedule.add': 'Add entry',
        'schedule.filterAll': 'All',
        'schedule.filterStudy': 'Study blocks',
        'schedule.filterClass': 'Classes',
        'schedule.emptyTitle': 'Shape your weekly rhythm',
        'schedule.emptyText': 'Add classes or recurring study blocks. Need a starting point? Apply the editable study-week template.',
        'schedule.useTemplate': 'Apply study-week template',
        'schedule.addFirst': 'Add your first entry',
        'schedule.templateNote': 'Includes 20 study blocks you can edit or remove',
        'schedule.noMatch': 'No entries match this filter.',
        'schedule.recurringHint': 'Daily & custom repeats supported',
        'schedule.currentWeek': 'This week',
        'schedule.modalAdd': 'Add timetable entry',
        'schedule.modalEdit': 'Edit timetable entry',
        'schedule.modalSubtitle': 'Set the time, then choose weekly, daily, or custom repeat days.',
        'schedule.modalEditRepeatingSubtitle': 'This entry repeats on {n} days each week. Saving or deleting applies to every occurrence.',
        'schedule.saveRepeating': 'Update all repeat days',
        'schedule.fieldTitle': 'Name',
        'schedule.titlePlaceholderStudy': 'e.g. Calculus: limits and continuity',
        'schedule.titlePlaceholderClass': 'e.g. Data structures',
        'schedule.fieldKind': 'Type',
        'schedule.kindStudy': 'Study block',
        'schedule.kindClass': 'Class',
        'schedule.fieldSubject': 'Subject',
        'schedule.fieldWeekday': 'Weekday',
        'schedule.fieldRepeat': 'Repeat',
        'schedule.repeatWeekly': 'Weekly',
        'schedule.repeatDaily': 'Daily',
        'schedule.repeatCustom': 'Custom',
        'schedule.repeatOnDays': 'Every {days}',
        'schedule.weekdaySeparator': ', ',
        'schedule.repeatSummary': 'Repeats: {label}',
        'schedule.repeatDailyHint': 'Appears every day of the week. Add it once and it is done.',
        'schedule.repeatChooseHint': 'Choose one or more days of the week.',
        'schedule.fieldRepeatDays': 'Days to repeat each week',
        'schedule.repeatPresets': 'Quick picks',
        'schedule.repeatWorkdays': 'Weekdays',
        'schedule.repeatWeekend': 'Weekends',
        'schedule.fieldStart': 'Starts',
        'schedule.fieldEnd': 'Ends',
        'schedule.fieldLocation': 'Location',
        'schedule.locationPlaceholder': 'e.g. Library, 3F',
        'schedule.fieldNote': 'Note',
        'schedule.notePlaceholder': 'Optional, e.g. bring lecture notes',
        'schedule.optional': 'Optional',
        'schedule.delete': 'Delete entry',
        'plan.title': 'Monthly plan',
        'plan.subtitle': 'Break the big goal into reachable focused hours each month.',
        'plan.prevMonth': 'Previous month',
        'plan.nextMonth': 'Next month',
        'plan.targetTotal': 'Target hours',
        'plan.loggedTotal': 'Hours logged',
        'plan.completion': 'Overall progress',
        'plan.daysLeft': '{n} days left this month',
        'plan.daysLeftToday': 'Last day of the month',
        'plan.daysLeftPast': 'This month has ended',
        'plan.daysFuture': '{n} days until this month',
        'plan.summaryEmpty': 'No monthly targets yet. Set a direction, then start logging.',
        'plan.summaryHint': 'Study logs update progress automatically. Hours above a subject’s target count as time logged, not toward overall completion.',
        'plan.addGoal': 'Add goal',
        'plan.useTemplate': 'Apply balanced goal template',
        'plan.templateHint': 'Fills suggested hours for your current subjects. You can adjust them anytime.',
        'plan.goalsHeading': 'Goals for this month',
        'plan.goalsCount': '{n} goals',
        'plan.emptyTitle': 'No goals for this month yet',
        'plan.emptyText': 'One hours target per subject is enough. Logged study time counts toward it automatically.',
        'plan.allGoalsSet': 'Every subject has a goal',
        'plan.modalAdd': 'Add monthly goal',
        'plan.modalEdit': 'Edit monthly goal',
        'plan.modalSubtitle': 'Set this month’s focused-hours target for one subject.',
        'plan.fieldSubject': 'Subject',
        'plan.fieldHours': 'Target hours',
        'plan.fieldNote': 'Focus for this month',
        'plan.notePlaceholder': 'Optional, e.g. vocabulary round two + reading practice',
        'plan.hoursHint': 'Use 0.5-hour steps, from 0.5 to 500 hours.',
        'plan.delete': 'Delete goal',
        'plan.loggedOfTarget': '{logged}h logged of {target}h',
        'plan.remaining': '{hours}h to go',
        'plan.reached': 'Goal reached',
        'plan.noNote': 'Edit this goal to add a concrete focus for the month.',
        'plan.noAvailableSubject': 'Every subject already has a goal.',
        'progress.title': 'Study progress',
        'progress.subtitle': 'Every focused session counts. Review your rhythm and choose the next step.',
        'progress.logStudy': 'Log study',
        'progress.total': 'Total focus',
        'progress.thisWeek': 'This week',
        'progress.streak': 'Current streak',
        'progress.monthCompletion': 'Monthly target',
        'progress.daysUnit': 'days',
        'progress.sessions': '{n} study sessions',
        'progress.streakEmpty': 'Start a streak today',
        'progress.streakHint': 'Keep the rhythm going',
        'progress.noGoalYet': 'Not set',
        'progress.goalSummary': '{logged}h / {target}h',
        'progress.subjects': 'Progress by subject',
        'progress.manageSubjects': 'Manage subjects',
        'progress.totalForSubject': '{hours}h total',
        'progress.monthForSubject': '{logged}h this month of {target}h',
        'progress.totalCaption': 'total focus',
        'progress.monthNoGoal': '{hours}h logged this month',
        'progress.setGoal': 'Set a monthly goal',
        'progress.editGoal': 'Edit goal',
        'progress.trend': 'Focus over the last 14 days',
        'progress.trendHint': 'Logged focus hours per day',
        'progress.logs': 'Study log',
        'progress.logsCount': '{n} logged',
        'progress.logsEmptyTitle': 'Your study log is empty',
        'progress.logsEmptyText': 'After a session, log the time and what you studied. Trends and progress update automatically.',
        'progress.showMore': 'Show more',
        'progress.showingAll': 'All sessions shown',
        'progress.deleteLog': 'Delete this study log',
        'progress.noContent': 'Study session',
        'progress.dateLoggedTotal': '{hours}h total',
        'log.modalTitle': 'Log study',
        'log.modalSubtitle': 'Capture what you just finished — progress updates automatically.',
        'log.fieldSubject': 'Subject',
        'log.fieldDate': 'Date',
        'log.fieldMinutes': 'Duration (minutes)',
        'log.fieldContent': 'What did you study?',
        'log.contentPlaceholder': 'Optional, e.g. Chapter 3 + review of 10 mistakes',
        'log.quickMinutes': 'Quick duration',
        'log.quickLabel': '{n} min',
        'log.dateHint': 'Choose today or an earlier date.',
        'log.optional': 'Optional',
        'log.modalSave': 'Save session',
        'settings.title': 'Settings',
        'settings.subtitle': 'Adjust exam details, subjects, and local data.',
        'settings.examSection': 'Exam details',
        'settings.examDate': 'Target exam date',
        'settings.examDateHint': 'Used for the countdown. The default is a placeholder; set your actual exam date.',
        'settings.examDateUnset': 'Not set yet',
        'settings.target': 'Target school / major',
        'settings.targetPlaceholder': 'e.g. Example University · Computer Science',
        'settings.dailyGoal': 'Daily focus goal (hours)',
        'settings.dailyHint': 'Adjust in 0.5-hour steps. This is a guide, not a limit.',
        'settings.subjectsSection': 'Subjects',
        'settings.subjectsHint': 'Subjects used by timetable entries, goals, or logs can’t be removed.',
        'settings.addSubjectPlaceholder': 'Add a subject, e.g. Law',
        'settings.addSubject': 'Add subject',
        'settings.subjectUsage': '{schedule} entries · {logs} logs',
        'settings.subjectUsageGoals': ' · {goals} goals',
        'settings.removeSubject': 'Remove subject {name}',
        'settings.dataSection': 'Local data',
        'settings.dataText': 'Planner data is saved automatically in your local DSH storage folder. Nothing is uploaded.',
        'settings.reset': 'Reset all data',
        'settings.resetConfirmTitle': 'Reset everything?',
        'settings.resetConfirmText': 'Your timetable, monthly goals, study logs, subjects, and exam settings will be cleared and restored to defaults. This can’t be undone.',
        'settings.resetCancel': 'Keep my data',
        'settings.resetConfirm': 'Reset planner',
        'settings.save': 'Save settings',
      },
    };

    function usePlannerData(t) {
      const [state, setState] = useState(null);
      const [loading, setLoading] = useState(true);
      const [loadError, setLoadError] = useState('');
      const [saving, setSaving] = useState(false);
      const [saveError, setSaveError] = useState('');
      const busyRef = useRef(false);
      const mountedRef = useRef(true);

      useEffect(() => {
        mountedRef.current = true;
        return () => { mountedRef.current = false; };
      }, []);

      const load = useCallback(async () => {
        if (mountedRef.current) {
          setLoading(true);
          setLoadError('');
        }
        try {
          const response = await fetch(`${API}/state`, {
            method: 'GET',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { accept: 'application/json' },
          });
          let json = null;
          try { json = await response.json(); } catch { /* handled below */ }
          if (!response.ok || !json || !json.ok || !json.state) {
            const code = json && json.error && json.error.code ? json.error.code : 'unknown';
            throw Object.assign(new Error('load failed'), { code });
          }
          if (!mountedRef.current) return;
          setState(json.state);
          setLoadError('');
          setSaveError('');
        } catch (error) {
          if (!mountedRef.current) return;
          const code = error && error.code && error.code !== 'unknown' ? error.code : 'network';
          setLoadError(code === 'network' ? t('err.network') : t(errorKey(code)));
        } finally {
          if (mountedRef.current) setLoading(false);
        }
      }, [t]);

      useEffect(() => { load(); }, [load]);

      const mutate = useCallback(async (type, payload) => {
        if (busyRef.current) {
          return { ok: false, code: 'busy', message: t('err.busy') };
        }
        busyRef.current = true;
        if (mountedRef.current) {
          setSaving(true);
          setSaveError('');
        }
        try {
          const response = await fetch(`${API}/action`, {
            method: 'POST',
            credentials: 'same-origin',
            cache: 'no-store',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: JSON.stringify({ type, payload: payload || {} }),
          });
          let json = null;
          try { json = await response.json(); } catch { /* handled below */ }
          if (!response.ok || !json || !json.ok || !json.state) {
            const code = json && json.error && json.error.code ? json.error.code : 'unknown';
            const message = t(errorKey(code));
            if (mountedRef.current) setSaveError(message);
            return { ok: false, code, message };
          }
          if (mountedRef.current) {
            setState(json.state);
            setSaveError('');
          }
          return { ok: true, state: json.state };
        } catch {
          const message = t('err.network');
          if (mountedRef.current) setSaveError(message);
          return { ok: false, code: 'network', message };
        } finally {
          busyRef.current = false;
          if (mountedRef.current) setSaving(false);
        }
      }, [t]);

      return { state, loading, loadError, saving, saveError, reload: load, mutate };
    }

    function useToast() {
      const [toast, setToast] = useState(null);
      const timerRef = useRef(null);
      const idRef = useRef(0);
      const dismiss = useCallback(() => {
        if (timerRef.current !== null) clearTimeout(timerRef.current);
        timerRef.current = null;
        setToast(null);
      }, []);
      const notify = useCallback((message, kind = 'success') => {
        if (timerRef.current !== null) clearTimeout(timerRef.current);
        idRef.current += 1;
        setToast({ id: idRef.current, message, kind });
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          setToast(null);
        }, kind === 'error' ? 4200 : 2800);
      }, []);
      useEffect(() => () => {
        if (timerRef.current !== null) clearTimeout(timerRef.current);
      }, []);
      return { toast, notify, dismiss };
    }

    function Panel({ title, subtitle, action, children, className = '' }) {
      return h('section', { className: `kp-panel ${className}` },
        (title || action) && h('div', { className: 'kp-panel-head' },
          h('div', { className: 'kp-panel-heading' },
            title && h('h3', { className: 'kp-panel-title' }, title),
            subtitle && h('p', { className: 'kp-panel-sub' }, subtitle),
          ),
          action && h('div', { className: 'kp-panel-action' }, action),
        ),
        h('div', { className: 'kp-panel-body' }, children),
      );
    }

    function LinkButton({ onClick, children, className = '', title }) {
      return h('button', {
        type: 'button',
        className: `kp-link-btn ${className}`,
        onClick,
        title: title || undefined,
      }, h('span', null, children), h(Icon, { name: 'chevronRight', size: 14 }));
    }

    function SubjectBadge({ subject }) {
      return h('span', { className: `kp-subject-badge ${subjectColor(subject)}` },
        h('span', { className: 'kp-dot', 'aria-hidden': 'true' }),
        h('span', null, subject ? subject.name : '—'),
      );
    }

    function ProgressBar({ value, colorClass = '', label }) {
      const width = clampPercent(Number(value) || 0);
      return h('div', {
        className: `kp-bar ${colorClass}`,
        role: 'progressbar',
        'aria-label': label,
        'aria-valuemin': 0,
        'aria-valuemax': 100,
        'aria-valuenow': Math.round(width),
      }, h('div', { className: 'kp-bar-fill', style: { width: `${width}%` } }));
    }

    function ProgressRing({ percent, size = 126, stroke = 10, label }) {
      const value = clampPercent(Number(percent) || 0);
      const radius = (size - stroke) / 2;
      const circumference = 2 * Math.PI * radius;
      const offset = circumference * (1 - value / 100);
      const done = value >= 100;
      return h('div', {
        className: `kp-ring ${done ? 'kp-ring-done' : ''}`,
        style: { width: size, height: size },
        role: 'img',
        'aria-label': label,
      },
        h('svg', { width: size, height: size, viewBox: `0 0 ${size} ${size}`, 'aria-hidden': 'true' },
          h('circle', { cx: size / 2, cy: size / 2, r: radius, fill: 'none', stroke: 'var(--dsw-alias-border-l1)', strokeWidth: stroke }),
          h('circle', {
            cx: size / 2, cy: size / 2, r: radius, fill: 'none', stroke: 'var(--kp-ring-stroke)', strokeWidth: stroke,
            strokeLinecap: 'round', strokeDasharray: circumference, strokeDashoffset: offset,
            transform: `rotate(-90 ${size / 2} ${size / 2})`, style: { transition: 'stroke-dashoffset 350ms ease' },
          }),
        ),
        h('div', { className: 'kp-ring-center', 'aria-hidden': 'true' },
          h('span', { className: 'kp-ring-num' }, Math.round(value)),
          h('span', { className: 'kp-ring-pct' }, '%'),
        ),
      );
    }

    function EmptyState({ icon = 'sparkles', title, text, children, compact = false }) {
      return h('div', { className: `kp-empty ${compact ? 'kp-empty-compact' : ''}` },
        h('span', { className: 'kp-empty-icon' }, h(Icon, { name: icon, size: compact ? 20 : 24 })),
        h('div', { className: 'kp-empty-title' }, title),
        text && h('p', { className: 'kp-empty-text' }, text),
        children && h('div', { className: 'kp-empty-actions' }, children),
      );
    }

    function Toast({ toast, onDismiss, t }) {
      if (!toast) return null;
      const error = toast.kind === 'error';
      return h('div', {
        className: `kp-toast ${error ? 'kp-toast-error' : 'kp-toast-success'}`,
        role: error ? 'alert' : 'status',
        'aria-live': error ? 'assertive' : 'polite',
        'aria-atomic': 'true',
      },
        h(Icon, { name: error ? 'alert' : 'check', size: 16 }),
        h('span', { className: 'kp-toast-text' }, toast.message),
        h('button', {
          type: 'button', className: 'kp-toast-close', onClick: onDismiss,
          title: t('common.close'), 'aria-label': t('common.close'),
        }, h(Icon, { name: 'close', size: 14 })),
      );
    }

    function Modal({ title, subtitle, icon, onClose, busy = false, width = 540, closeLabel = 'Close', children }) {
      const dialogRef = useRef(null);
      const closeRef = useRef(onClose);
      const busyRef = useRef(busy);
      closeRef.current = onClose;
      busyRef.current = busy;
      const titleId = React.useId();

      useEffect(() => {
        const previous = document.activeElement;
        const node = dialogRef.current;
        if (!node) return undefined;
        const getFocusable = () => Array.from(node.querySelectorAll(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )).filter(element => element.getClientRects().length > 0);
        const initial = node.querySelector('[data-autofocus]') || getFocusable()[0] || node;
        const frame = requestAnimationFrame(() => { try { initial.focus(); } catch { /* ignore */ } });
        const onKeyDown = event => {
          if (event.key === 'Escape') {
            event.preventDefault();
            if (!busyRef.current) closeRef.current();
            return;
          }
          if (event.key !== 'Tab') return;
          const focusable = getFocusable();
          if (focusable.length === 0) {
            event.preventDefault();
            node.focus();
            return;
          }
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && (document.activeElement === first || !node.contains(document.activeElement))) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && (document.activeElement === last || !node.contains(document.activeElement))) {
            event.preventDefault();
            first.focus();
          }
        };
        document.addEventListener('keydown', onKeyDown);
        return () => {
          cancelAnimationFrame(frame);
          document.removeEventListener('keydown', onKeyDown);
          if (previous && typeof previous.focus === 'function') {
            try { previous.focus(); } catch { /* ignore */ }
          }
        };
      }, []);

      const backdropDown = event => {
        if (event.target === event.currentTarget && !busyRef.current) closeRef.current();
      };

      return h('div', { className: 'kp-modal-backdrop', onMouseDown: backdropDown },
        h('div', {
          className: 'kp-modal', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': titleId,
          ref: dialogRef, tabIndex: -1, style: { maxWidth: `${width}px` },
        },
          h('div', { className: 'kp-modal-head' },
            icon && h('span', { className: 'kp-modal-icon' }, h(Icon, { name: icon, size: 18 })),
            h('div', { className: 'kp-modal-heading' },
              h('h2', { id: titleId, className: 'kp-modal-title' }, title),
              subtitle && h('p', { className: 'kp-modal-subtitle' }, subtitle),
            ),
            h('button', {
              type: 'button', className: 'kp-icon-btn kp-modal-close', onClick: () => { if (!busyRef.current) closeRef.current(); },
              title: closeLabel, 'aria-label': closeLabel,
            }, h(Icon, { name: 'close', size: 16 })),
          ),
          h('div', { className: 'kp-modal-body' }, children),
        ),
      );
    }

    function FormError({ message }) {
      if (!message) return null;
      return h('div', { className: 'kp-form-error', role: 'alert' },
        h(Icon, { name: 'alert', size: 16 }),
        h('span', null, message),
      );
    }

    function InlineConfirm({ title, text, onConfirm, onCancel, saving, confirmLabel, cancelLabel }) {
      const ref = useRef(null);
      useEffect(() => {
        if (ref.current) ref.current.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }, []);
      return h('div', { className: 'kp-inline-confirm', role: 'group', 'aria-label': title, ref },
        h('div', { className: 'kp-inline-confirm-title' }, title),
        text && h('p', { className: 'kp-inline-confirm-text' }, text),
        h('div', { className: 'kp-inline-confirm-actions' },
          h('button', {
            type: 'button', className: 'kp-btn kp-btn-ghost kp-btn-xs', onClick: onCancel, disabled: saving,
          }, cancelLabel),
          h('button', {
            type: 'button', className: 'kp-btn kp-btn-danger kp-btn-xs', onClick: onConfirm, disabled: saving,
          }, saving ? h(Spinner, { size: 14 }) : h(Icon, { name: 'trash', size: 14 }),
          h('span', null, confirmLabel)),
        ),
      );
    }

    function Spinner({ size = 18 }) {
      return h('span', { className: 'kp-spinner', style: { width: size, height: size }, 'aria-hidden': 'true' });
    }

    function ActivityLegend({ t }) {
      return h('div', { className: 'kp-activity-legend', 'aria-hidden': 'true' },
        h('span', null, t('overview.activityLess')),
        h('span', { className: 'kp-activity-legend-scale' },
          Array.from({ length: ACTIVITY_LEVELS + 1 }, (_, level) => h('span', {
            key: level, className: `kp-activity-swatch kp-activity-level-${level}`,
          })),
        ),
        h('span', null, t('overview.activityMore')),
      );
    }

    function ActivityCalendar({ logs, now, dailyGoalMinutes, t, localeId }) {
      const calendar = useMemo(
        () => buildActivityCalendar(logs, now, dailyGoalMinutes),
        [logs, now, dailyGoalMinutes],
      );
      const monthLabels = useMemo(() => activityMonthLabels(calendar.weeks, localeId), [calendar, localeId]);
      const days = useMemo(() => calendar.weeks.flat(), [calendar]);
      const todayIndex = Math.max(0, days.findIndex(day => day.isToday));
      const [rovingIndex, setRovingIndex] = useState(null);
      const [activeIndex, setActiveIndex] = useState(null);
      const cellRefs = useRef([]);
      const frameRef = useRef(null);
      const scrollRef = useRef(null);
      useEffect(() => {
        const node = scrollRef.current;
        if (node) node.scrollLeft = node.scrollWidth;
      }, []);
      const safeRovingIndex = rovingIndex !== null && days[rovingIndex] && !days[rovingIndex].future
        ? rovingIndex : todayIndex;
      const activeDay = activeIndex !== null && days[activeIndex] && !days[activeIndex].future
        ? days[activeIndex] : null;
      const dayLabel = day => {
        const date = formatLongDate(day.date, localeId, t);
        return day.minutes > 0
          ? t('aria.activityDay', { date, duration: fmtDuration(day.minutes) })
          : t('aria.activityDayEmpty', { date });
      };
      const focusCell = target => {
        if (target < 0 || target > todayIndex) return;
        setRovingIndex(target);
        const cell = cellRefs.current[target];
        if (cell) cell.focus();
      };
      const onCellKeyDown = (event, index) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const row = index % 7;
        let target = null;
        if (event.key === 'ArrowLeft' && index >= 7) target = index - 7;
        else if (event.key === 'ArrowRight' && index + 7 <= todayIndex) target = index + 7;
        else if (event.key === 'ArrowUp' && row > 0) target = index - 1;
        else if (event.key === 'ArrowDown' && index + 1 <= todayIndex) target = index + 1;
        else if (event.key === 'Home') target = 0;
        else if (event.key === 'End') target = todayIndex;
        else if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
        event.preventDefault();
        if (target !== null) focusCell(target);
      };
      const releaseHover = () => {
        if (frameRef.current && frameRef.current.contains(document.activeElement)) {
          setActiveIndex(safeRovingIndex);
        } else {
          setActiveIndex(null);
        }
      };
      const readout = activeDay ? dayLabel(activeDay) : null;
      return h(Panel, {
        title: t('overview.activity'),
        subtitle: t('overview.activitySummary', {
          hours: fmtHours(calendar.totalMinutes), days: calendar.activeDays,
        }),
        action: h(ActivityLegend, { t }),
        className: 'kp-panel-activity',
      },
        h('div', { className: 'kp-activity' },
          h('div', { className: 'kp-activity-scroll', ref: scrollRef },
            h('div', {
              className: 'kp-activity-frame',
              style: { '--kp-activity-weeks': calendar.weeks.length },
              ref: frameRef,
              onMouseLeave: releaseHover,
              onBlur: event => {
                if (!event.currentTarget.contains(event.relatedTarget)) setActiveIndex(null);
              },
            },
              h('div', { className: 'kp-activity-months', 'aria-hidden': 'true' },
                monthLabels.map(item => h('span', {
                  key: item.key,
                  className: 'kp-activity-month',
                  style: { gridColumnStart: item.column + 1 },
                }, item.label)),
              ),
              h('div', { className: 'kp-activity-weekdays', 'aria-hidden': 'true' },
                [0, 1, 2, 3, 4, 5, 6].map(row => h('span', {
                  key: row, className: 'kp-activity-weekday',
                }, [0, 2, 4].includes(row) ? t(`weekdayShort.${row}`) : '')),
              ),
              h('div', {
                className: 'kp-activity-grid', role: 'group', 'aria-label': t('aria.activityGrid'),
              },
                days.map((day, index) => day.future
                  ? h('span', {
                      key: day.key, className: 'kp-activity-cell kp-activity-future', 'aria-hidden': 'true',
                    })
                  : h('button', {
                      key: day.key,
                      type: 'button',
                      ref: node => { cellRefs.current[index] = node; },
                      className: `kp-activity-cell kp-activity-level-${day.level}${day.isToday ? ' kp-activity-cell-today' : ''}`,
                      'aria-label': dayLabel(day),
                      'aria-current': day.isToday ? 'date' : undefined,
                      tabIndex: index === safeRovingIndex ? 0 : -1,
                      onFocus: () => {
                        setRovingIndex(index);
                        setActiveIndex(index);
                      },
                      onMouseEnter: () => setActiveIndex(index),
                      onMouseLeave: releaseHover,
                      onClick: () => setActiveIndex(index),
                      onKeyDown: event => onCellKeyDown(event, index),
                    }),
                ),
              ),
            ),
          ),
          h('div', { className: 'kp-activity-foot' },
            h('span', { className: `kp-activity-note${readout ? ' kp-activity-note-active' : ''}` },
              readout || t(calendar.activeDays === 0 ? 'overview.activityEmptyHint' : 'overview.activityHint')),
            h('span', { className: 'kp-activity-range' },
              `${formatDateWithYear(calendar.start, localeId)} – ${formatDateWithYear(calendar.end, localeId)}`),
          ),
        ),
      );
    }

    function OverviewPage({ state, now, t, localeId, onRecord, onAddSchedule, onEditSchedule, onOpenSettings, setTab }) {
      const today = dateKey(now);
      const todayWeekday = now.getDay() === 0 ? 7 : now.getDay();
      const subjectMap = new Map(state.subjects.map(subject => [subject.id, subject]));
      const todayEntries = sortSchedule(state.schedule.filter(entry => scheduleWeekdays(entry).includes(todayWeekday)));
      const todayMinutes = minutesForDate(state.logs, today);
      const dailyGoal = state.settings.dailyGoalMinutes;
      const todayPercent = clampPercent((todayMinutes / dailyGoal) * 100);
      const weekDates = datesOfWeek(now);
      const weekMinutes = weekDates.map(date => minutesForDate(state.logs, dateKey(date)));
      const weekMax = Math.max(...weekMinutes, 1);
      const weekTotal = weekMinutes.reduce((sum, value) => sum + value, 0);
      const month = monthKey(now);
      const monthGoals = state.subjects.map(subject => {
        const goal = monthGoal(state.months[month], subject.id);
        if (!goal) return null;
        const logged = minutesForSubjectMonth(state.logs, subject.id, month);
        return { ...goal, subject, logged, percent: percentOf(logged, goal.targetHours) };
      }).filter(Boolean);
      const recent = sortLogs(state.logs).slice(0, 4);

      let examDate = null;
      let examDays = null;
      if (state.settings.examDate) {
        examDate = parseDateKey(state.settings.examDate);
        const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        examDays = Math.round((examDate.getTime() - todayMidnight.getTime()) / 86400000);
      }
      const examEyebrow = examDate === null
        ? t('overview.examUnset')
        : examDays > 0 ? t('overview.examLabel')
          : examDays === 0 ? t('overview.examLabelToday') : t('overview.examPast');
      const heroHint = todayPercent >= 100 ? t('overview.heroTodayDone') : t('overview.heroHint');

      return h('div', { className: 'kp-page kp-overview' },
        h('section', { className: 'kp-hero' },
          h('div', { className: 'kp-hero-copy' },
            h('div', { className: 'kp-eyebrow' }, h(Icon, { name: 'target', size: 14 }), h('span', null, examEyebrow)),
            examDate === null
              ? h('div', { className: 'kp-countdown kp-countdown-empty' }, h('span', { className: 'kp-countdown-word' }, '—'))
              : examDays === 0
                ? h('div', { className: 'kp-countdown' }, h('span', { className: 'kp-countdown-word' }, t('overview.examToday')))
                : h('div', { className: 'kp-countdown' },
                    h('span', { className: 'kp-countdown-num' }, Math.abs(examDays)),
                    h('span', { className: 'kp-countdown-unit' }, examDays > 0 ? t('overview.examUnit') : t('common.days')),
                  ),
            examDate && h('div', { className: 'kp-hero-date-row' },
              h('span', { className: 'kp-hero-date' }, formatLongDate(examDate, localeId, t)),
              h('button', { type: 'button', className: 'kp-hero-edit', onClick: onOpenSettings, title: t('overview.examEdit') },
                h(Icon, { name: 'edit', size: 13 }), h('span', null, t('overview.examEdit')),
              ),
            ),
            !examDate && h('button', { type: 'button', className: 'kp-hero-edit kp-hero-edit-alone', onClick: onOpenSettings },
              h(Icon, { name: 'edit', size: 13 }), h('span', null, t('overview.examEdit')),
            ),
            h('div', { className: `kp-hero-target ${state.settings.target ? '' : 'kp-hero-target-empty'}` },
              h(Icon, { name: 'cap', size: 16 }),
              h('span', null, state.settings.target || t('overview.targetUnset')),
            ),
            h('p', { className: 'kp-hero-hint' }, heroHint),
          ),
          h('div', { className: 'kp-hero-focus' },
            h('div', { className: 'kp-focus-top' },
              h('span', { className: 'kp-focus-kicker' }, t('overview.todayFocus')),
              h('span', { className: 'kp-focus-date' }, formatShortDate(now, localeId)),
            ),
            h('div', { className: 'kp-focus-main' },
              h(ProgressRing, {
                percent: todayPercent,
                label: t('aria.ring', { percent: Math.round(todayPercent) }),
              }),
              h('div', { className: 'kp-focus-stats' },
                h('div', { className: 'kp-focus-big' },
                  h('span', { className: 'kp-focus-number' }, fmtHours(todayMinutes)),
                  h('span', { className: 'kp-focus-unit' }, 'h'),
                ),
                h('div', { className: 'kp-focus-meta' }, t('overview.todayGoalLabel', { hours: fmtHours(dailyGoal) })),
                h('div', { className: 'kp-focus-sub' }, t('progress.sessions', { n: state.logs.filter(log => log.date === today).length })),
              ),
            ),
            h('div', { className: 'kp-hero-actions' },
              h('button', { type: 'button', className: 'kp-btn kp-btn-primary', onClick: onRecord },
                h(Icon, { name: 'plus', size: 16 }), h('span', null, t('overview.recordStudy')),
              ),
              h('button', { type: 'button', className: 'kp-btn kp-btn-soft', onClick: onAddSchedule },
                h(Icon, { name: 'calendar', size: 16 }), h('span', null, t('overview.addSchedule')),
              ),
            ),
          ),
        ),
        h(ActivityCalendar, {
          logs: state.logs, now, dailyGoalMinutes: dailyGoal, t, localeId,
        }),
        h('div', { className: 'kp-grid' },
          h(Panel, {
            title: t('overview.todayAgenda'),
            subtitle: formatLongDate(now, localeId, t),
            action: h(LinkButton, { onClick: () => setTab('schedule') }, t('overview.viewTimetable')),
            className: 'kp-panel-agenda',
          },
            todayEntries.length === 0
              ? h(EmptyState, {
                  icon: 'clock', title: t('overview.todayEmptyTitle'), text: t('overview.todayEmptyText'), compact: true,
                },
                  h('button', { type: 'button', className: 'kp-btn kp-btn-soft kp-btn-sm', onClick: onAddSchedule },
                    h(Icon, { name: 'plus', size: 14 }), h('span', null, t('overview.addSchedule')),
                  ),
                )
              : h('div', { className: 'kp-agenda-list' }, todayEntries.map(entry => {
                  const subject = subjectMap.get(entry.subjectId);
                  const kindKey = entry.kind === 'class' ? 'schedule.kindClass' : 'schedule.kindStudy';
                  return h('button', {
                    key: entry.id, type: 'button', className: `kp-agenda-item ${subjectColor(subject)}`,
                    onClick: () => onEditSchedule(entry),
                  },
                    h('span', { className: 'kp-agenda-time' },
                      h('strong', null, entry.start), h('span', { className: 'kp-agenda-end' }, entry.end),
                    ),
                    h('span', { className: 'kp-agenda-content' },
                      h('span', { className: 'kp-agenda-title' }, entry.title),
                      h('span', { className: 'kp-agenda-meta' },
                        h(SubjectBadge, { subject }),
                        h('span', { className: 'kp-plain-pill' }, t(kindKey)),
                        h('span', { className: 'kp-plain-pill kp-repeat-pill' }, scheduleRepeatLabel(entry, t)),
                        entry.location && h('span', { className: 'kp-agenda-location' },
                          h(Icon, { name: 'pin', size: 12 }), h('span', null, entry.location),
                        ),
                      ),
                    ),
                    h(Icon, { name: 'chevronRight', size: 15, className: 'kp-agenda-arrow' }),
                  );
                })),
          ),
          h(Panel, {
            title: t('overview.weekFocus'),
            subtitle: `${formatShortDate(weekDates[0], localeId)} – ${formatShortDate(weekDates[6], localeId)}`,
            className: 'kp-panel-week',
          },
            h('div', { className: 'kp-week-total' },
              h('span', { className: 'kp-week-total-num' }, fmtHours(weekTotal)),
              h('span', { className: 'kp-week-total-unit' }, 'h'),
              h('span', { className: 'kp-week-total-label' }, t('overview.weekTotal')),
            ),
            h('div', { className: 'kp-week-chart' }, weekDates.map((date, index) => {
              const minutes = weekMinutes[index];
              const isToday = dateKey(date) === today;
              const pct = minutes > 0 ? Math.max(6, (minutes / weekMax) * 100) : 0;
              const aria = t('aria.weekBar', { date: formatMonthDay(date, localeId), hours: fmtHours(minutes) });
              return h('div', {
                key: dateKey(date), className: `kp-week-col ${isToday ? 'kp-week-today' : ''}`,
                role: 'img', 'aria-label': aria, title: aria,
              },
                h('span', { className: 'kp-week-val' }, fmtHours(minutes)),
                h('div', { className: 'kp-week-track' }, h('div', { className: 'kp-week-fill', style: { height: `${pct}%` } })),
                h('span', { className: 'kp-week-day' }, t(`weekdayShort.${index}`)),
              );
            })),
          ),
          h(Panel, {
            title: t('overview.monthGoals'),
            subtitle: formatMonth(now, localeId),
            action: h(LinkButton, { onClick: () => setTab('plan') }, t('overview.manageGoals')),
            className: 'kp-panel-goals',
          },
            monthGoals.length === 0
              ? h(EmptyState, {
                  icon: 'target', title: t('overview.monthEmptyTitle'), text: t('overview.monthEmptyText'), compact: true,
                },
                  h('button', { type: 'button', className: 'kp-btn kp-btn-soft kp-btn-sm', onClick: () => setTab('plan') },
                    h(Icon, { name: 'target', size: 14 }), h('span', null, t('overview.createPlan')),
                  ),
                )
              : h('div', { className: 'kp-mini-goal-list' }, monthGoals.map(goal => {
                  const done = goal.percent >= 100;
                  const remainingMinutes = Math.max(0, Math.round(goal.targetHours * 60 - goal.logged));
                  return h('div', { key: goal.subject.id, className: 'kp-mini-goal' },
                    h('div', { className: 'kp-mini-goal-top' },
                      h('div', { className: 'kp-mini-goal-name' },
                        h('span', { className: `kp-dot ${subjectColor(goal.subject)}` }),
                        h('span', { className: 'kp-mini-goal-subject' }, goal.subject.name),
                        goal.note && h('span', { className: 'kp-mini-goal-note' }, goal.note),
                      ),
                      h('span', { className: 'kp-mini-goal-hours' },
                        t('plan.loggedOfTarget', { logged: fmtHours(goal.logged), target: fmtHours(goal.targetHours * 60) }),
                      ),
                    ),
                    h('div', { className: 'kp-mini-goal-row' },
                      h(ProgressBar, {
                        value: goal.percent, colorClass: subjectColor(goal.subject),
                        label: t('aria.progress', { name: goal.subject.name, percent: Math.round(goal.percent) }),
                      }),
                      h('span', { className: `kp-goal-state ${done ? 'kp-goal-state-done' : ''}` },
                        done ? t('overview.goalDone') : t('overview.remaining', { hours: fmtHours(remainingMinutes) }),
                      ),
                    ),
                  );
                })),
          ),
          h(Panel, {
            title: t('overview.recent'),
            subtitle: t('progress.sessions', { n: state.logs.length }),
            action: h(LinkButton, { onClick: () => setTab('progress') }, t('overview.allLogs')),
            className: 'kp-panel-recent',
          },
            recent.length === 0
              ? h(EmptyState, {
                  icon: 'bookCheck', title: t('overview.recentEmptyTitle'), text: t('overview.recentEmptyText'), compact: true,
                },
                  h('button', { type: 'button', className: 'kp-btn kp-btn-soft kp-btn-sm', onClick: onRecord },
                    h(Icon, { name: 'plus', size: 14 }), h('span', null, t('overview.firstLog')),
                  ),
                )
              : h('div', { className: 'kp-recent-list' }, recent.map(log => {
                  const subject = subjectMap.get(log.subjectId);
                  return h('div', { key: log.id, className: 'kp-recent-row' },
                    h('div', { className: 'kp-recent-main' },
                      h(SubjectBadge, { subject }),
                      h('span', { className: 'kp-recent-content' }, log.content || t('progress.noContent')),
                    ),
                    h('div', { className: 'kp-recent-side' },
                      h('span', { className: 'kp-recent-date' }, formatMonthDay(parseDateKey(log.date), localeId)),
                      h('span', { className: 'kp-recent-min' }, fmtDuration(log.minutes)),
                    ),
                  );
                })),
          ),
        ),
      );
    }

    const TIMETABLE_HOUR_HEIGHT = 74;
    const TIMETABLE_DEFAULT_START = 7;
    const TIMETABLE_DEFAULT_END = 17;

    function timetableRange(schedule) {
      // Open with a useful daytime window and grow the axis when a plan sits outside it.
      const startHour = Math.max(0, Math.min(TIMETABLE_DEFAULT_START, ...schedule.map(entry => Math.floor(timeToMinutes(entry.start) / 60))));
      const endHour = Math.min(24, Math.max(TIMETABLE_DEFAULT_END, ...schedule.map(entry => Math.ceil(timeToMinutes(entry.end) / 60))));
      return { startHour, endHour };
    }

    function TimetablePage({ state, now, t, localeId, onAddSchedule, onEditSchedule, onApplyTemplate, saving }) {
      const [filter, setFilter] = useState('all');
      const subjectMap = new Map(state.subjects.map(subject => [subject.id, subject]));
      const total = state.schedule.length;
      const counts = {
        all: total,
        study: state.schedule.filter(entry => entry.kind === 'study').length,
        class: state.schedule.filter(entry => entry.kind === 'class').length,
      };
      const filtered = filter === 'all' ? state.schedule : state.schedule.filter(entry => entry.kind === filter);
      const days = datesOfWeek(now);
      const today = dateKey(now);
      const { startHour, endHour } = timetableRange(state.schedule);
      const totalHeight = (endHour - startHour) * TIMETABLE_HOUR_HEIGHT;
      const hourLabels = Array.from({ length: endHour - startHour + 1 }, (_, index) => startHour + index);

      const filters = [
        { key: 'all', label: t('schedule.filterAll') },
        { key: 'study', label: t('schedule.filterStudy') },
        { key: 'class', label: t('schedule.filterClass') },
      ];

      return h('div', { className: 'kp-page' },
        h('div', { className: 'kp-page-head' },
          h('div', { className: 'kp-page-heading' },
            h('h2', { className: 'kp-section-title' }, t('schedule.title')),
            h('p', { className: 'kp-section-sub' }, t('schedule.subtitle')),
          ),
          h('div', { className: 'kp-page-actions' },
            h('button', { type: 'button', className: 'kp-btn kp-btn-primary', onClick: onAddSchedule },
              h(Icon, { name: 'plus', size: 16 }), h('span', null, t('schedule.add')),
            ),
          ),
        ),
        total === 0
          ? h('div', { className: 'kp-empty-card' },
              h(EmptyState, {
                icon: 'calendar',
                title: t('schedule.emptyTitle'),
                text: t('schedule.emptyText'),
              },
                h('button', { type: 'button', className: 'kp-btn kp-btn-primary', onClick: onAddSchedule },
                  h(Icon, { name: 'plus', size: 16 }), h('span', null, t('schedule.addFirst')),
                ),
                h('button', {
                  type: 'button', className: 'kp-btn kp-btn-soft', onClick: onApplyTemplate, disabled: saving,
                },
                  saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'sparkles', size: 16 }),
                  h('span', null, t('schedule.useTemplate')),
                ),
              ),
              h('p', { className: 'kp-template-note' }, t('schedule.templateNote')),
            )
          : h('div', { className: 'kp-tt-layout' },
              h('div', { className: 'kp-tt-toolbar' },
                h('div', { className: 'kp-filter-group', role: 'group' },
                  filters.map(item => h('button', {
                    key: item.key, type: 'button',
                    className: `kp-filter ${filter === item.key ? 'kp-filter-active' : ''}`,
                    'aria-pressed': filter === item.key ? 'true' : 'false',
                    onClick: () => setFilter(item.key),
                  }, h('span', null, item.label), h('span', { className: 'kp-filter-count' }, counts[item.key]))),
                ),
                h('div', { className: 'kp-tt-legend' },
                  h(Icon, { name: 'refresh', size: 13 }),
                  h('span', null, t('schedule.recurringHint')),
                ),
              ),
              filtered.length === 0
                ? h('div', { className: 'kp-empty-card kp-empty-card-small' },
                    h(EmptyState, { icon: 'calendar', title: t('schedule.noMatch'), compact: true }),
                  )
                : h('div', { className: 'kp-tt-card' },
                    h('div', { className: 'kp-timetable-scroll' },
                      h('div', { className: 'kp-timetable', style: { minWidth: '860px' } },
                        h('div', { className: 'kp-tt-head-grid' },
                          h('div', { className: 'kp-tt-corner' }, h(Icon, { name: 'clock', size: 14 })),
                          days.map((date, index) => {
                            const isToday = dateKey(date) === today;
                            return h('div', { key: dateKey(date), className: `kp-tt-dayhead ${isToday ? 'kp-tt-today' : ''}` },
                              h('span', { className: 'kp-tt-dayname' }, t(`weekday.${index}`)),
                              h('span', { className: 'kp-tt-date' }, formatShortDate(date, localeId)),
                              isToday && h('span', { className: 'kp-tt-today-tag' }, t('common.today')),
                            );
                          }),
                        ),
                        h('div', { className: 'kp-tt-body-grid' },
                          h('div', { className: 'kp-tt-times', style: { height: `${totalHeight}px` } },
                            hourLabels.map(hour => h('span', {
                              key: hour, className: 'kp-tt-time', style: { top: `${(hour - startHour) * TIMETABLE_HOUR_HEIGHT}px` },
                            }, `${pad2(hour)}:00`)),
                          ),
                          days.map((date, dayIndex) => h('div', {
                            key: dateKey(date),
                            className: `kp-tt-col ${dateKey(date) === today ? 'kp-tt-col-today' : ''}`,
                            style: { height: `${totalHeight}px`, backgroundSize: `100% ${TIMETABLE_HOUR_HEIGHT}px` },
                          },
                            filtered.filter(entry => scheduleWeekdays(entry).includes(dayIndex + 1)).map(entry => {
                              const subject = subjectMap.get(entry.subjectId);
                              const startMinutes = timeToMinutes(entry.start);
                              const endMinutes = timeToMinutes(entry.end);
                              const top = ((startMinutes - startHour * 60) / 60) * TIMETABLE_HOUR_HEIGHT;
                              const height = Math.max(35, ((endMinutes - startMinutes) / 60) * TIMETABLE_HOUR_HEIGHT - 4);
                              const repeatLabel = scheduleRepeatLabel(entry, t);
                              const repeatsOnMultipleDays = scheduleWeekdays(entry).length > 1;
                              const showRepeatLine = repeatsOnMultipleDays && height >= 66;
                              const showLocation = height >= 62;
                              const isCompact = height < 48;
                              const entryAria = `${entry.title}, ${entry.start}–${entry.end}${subject ? `, ${subject.name}` : ''}, ${repeatLabel}`;
                              return h('button', {
                                key: entry.id, type: 'button',
                                className: `kp-tt-event ${subjectColor(subject)} ${entry.kind === 'class' ? 'kp-tt-class' : 'kp-tt-study'}${repeatsOnMultipleDays ? ' kp-tt-event-repeated' : ''}${isCompact ? ' kp-tt-event-compact' : ''}`,
                                style: { top: `${top}px`, height: `${height}px` },
                                title: `${entryAria}${entry.location ? ` · ${entry.location}` : ''}`,
                                'aria-label': entryAria,
                                onClick: () => onEditSchedule(entry),
                              },
                                h('span', { className: 'kp-tt-event-title' },
                                  h('span', { className: 'kp-tt-event-icon', 'aria-hidden': 'true' },
                                    h(Icon, { name: entry.kind === 'class' ? 'cap' : 'book', size: 12 }),
                                  ),
                                  h('span', { className: 'kp-tt-event-name' }, entry.title),
                                  repeatsOnMultipleDays && !showRepeatLine && h('span', { className: 'kp-tt-repeat-mark', 'aria-hidden': 'true' },
                                    h(Icon, { name: 'refresh', size: 10 }),
                                  ),
                                ),
                                h('span', { className: 'kp-tt-event-meta' },
                                  h('span', { className: 'kp-tt-event-time' }, `${entry.start}–${entry.end}`),
                                  entry.location && showLocation && h('span', { className: 'kp-tt-event-location' }, ` · ${entry.location}`),
                                ),
                                showRepeatLine && h('span', { className: 'kp-tt-event-repeat' },
                                  h(Icon, { name: 'refresh', size: 10 }),
                                  h('span', null, repeatLabel),
                                ),
                              );
                            }),
                          )),
                        ),
                      ),
                    ),
                  ),
            ),
      );
    }

    function PlanPage({ state, now, t, localeId, onAddGoal, onEditGoal, onDeleteGoal, onApplyGoalTemplate, saving }) {
      const [monthDate, setMonthDate] = useState(() => new Date(now.getFullYear(), now.getMonth(), 1));
      const [pendingGoalId, setPendingGoalId] = useState(null);
      const month = monthKey(monthDate);
      const nowMonth = monthKey(now);
      const y = monthDate.getFullYear();
      const m = monthDate.getMonth();
      const daysInMonth = new Date(y, m + 1, 0).getDate();
      const goals = state.subjects.map(subject => {
        const goal = monthGoal(state.months[month], subject.id);
        if (!goal) return null;
        const logged = minutesForSubjectMonth(state.logs, subject.id, month);
        return { ...goal, subject, logged, percent: percentOf(logged, goal.targetHours) };
      }).filter(Boolean);
      const goalMap = new Map(goals.map(goal => [goal.subject.id, goal]));
      const available = state.subjects.filter(subject => !goalMap.has(subject.id));
      const completion = monthCompletion(state.logs, goals, month);
      const targetMinutes = completion.targetMinutes;
      const allLoggedMinutes = minutesForMonth(state.logs, month);
      const overallPercent = completion.percent;

      const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      const monthStart = new Date(y, m, 1);
      let daysText = '';
      if (month === nowMonth) {
        const left = daysInMonth - now.getDate() + 1;
        daysText = left === 1 ? t('plan.daysLeftToday') : t('plan.daysLeft', { n: left });
      } else if (month < nowMonth) {
        daysText = t('plan.daysLeftPast');
      } else {
        const until = Math.max(1, Math.ceil((monthStart.getTime() - todayMidnight.getTime()) / 86400000));
        daysText = t('plan.daysFuture', { n: until });
      }

      const addGoal = () => {
        if (available.length === 0 || saving) return;
        onAddGoal(month, available[0].id);
      };

      const previousMonth = addMonths(monthDate, -1);
      const nextMonth = addMonths(monthDate, 1);
      const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const changeMonth = date => {
        setPendingGoalId(null);
        setMonthDate(date);
      };

      return h('div', { className: 'kp-page' },
        h('div', { className: 'kp-page-head' },
          h('div', { className: 'kp-page-heading' },
            h('h2', { className: 'kp-section-title' }, t('plan.title')),
            h('p', { className: 'kp-section-sub' }, t('plan.subtitle')),
          ),
          h('div', { className: 'kp-page-actions kp-plan-actions' },
            h('div', { className: 'kp-month-nav' },
              h('button', {
                type: 'button', className: 'kp-icon-btn', title: t('plan.prevMonth'), 'aria-label': t('plan.prevMonth'),
                onClick: () => changeMonth(previousMonth),
              }, h(Icon, { name: 'chevronLeft', size: 17 })),
              h('span', { className: 'kp-month-current' }, formatMonth(monthDate, localeId)),
              h('button', {
                type: 'button', className: 'kp-icon-btn', title: t('plan.nextMonth'), 'aria-label': t('plan.nextMonth'),
                onClick: () => changeMonth(nextMonth),
              }, h(Icon, { name: 'chevronRight', size: 17 })),
              month !== nowMonth && h('button', {
                type: 'button', className: 'kp-link-btn kp-month-today', onClick: () => changeMonth(currentMonth),
              }, h('span', null, t('common.thisMonth'))),
            ),
            h('button', {
              type: 'button', className: 'kp-btn kp-btn-primary', onClick: addGoal, disabled: saving || available.length === 0,
              title: available.length === 0 ? t('plan.allGoalsSet') : t('plan.addGoal'),
            }, h(Icon, { name: 'plus', size: 16 }), h('span', null, t('plan.addGoal'))),
          ),
        ),
        h('section', { className: 'kp-plan-summary' },
          h('div', { className: 'kp-plan-summary-copy' },
            h('div', { className: 'kp-eyebrow' }, h(Icon, { name: 'calendar', size: 14 }), h('span', null, formatMonth(monthDate, localeId))),
            h('h3', { className: 'kp-plan-summary-title' }, daysText),
            h('p', { className: 'kp-plan-summary-text' }, goals.length === 0 ? t('plan.summaryEmpty') : t('plan.summaryHint')),
          ),
          h('div', { className: 'kp-plan-summary-main' },
            goals.length > 0 && h(ProgressRing, {
              percent: overallPercent, size: 112, stroke: 9,
              label: t('aria.progress', { name: t('plan.completion'), percent: Math.round(overallPercent) }),
            }),
            h('div', { className: 'kp-plan-metrics' },
              h('div', { className: 'kp-plan-metric' },
                h('span', { className: 'kp-plan-metric-label' }, t('plan.targetTotal')),
                h('div', { className: 'kp-plan-metric-value' },
                  h('strong', null, fmtHours(targetMinutes)), h('span', null, 'h'),
                ),
              ),
              h('div', { className: 'kp-plan-metric' },
                h('span', { className: 'kp-plan-metric-label' }, t('plan.loggedTotal')),
                h('div', { className: 'kp-plan-metric-value' },
                  h('strong', null, fmtHours(allLoggedMinutes)), h('span', null, 'h'),
                ),
              ),
              h('div', { className: 'kp-plan-metric' },
                h('span', { className: 'kp-plan-metric-label' }, t('plan.completion')),
                h('div', { className: 'kp-plan-metric-value' },
                  h('strong', null, Math.round(overallPercent)), h('span', null, '%'),
                ),
              ),
            ),
          ),
        ),
        goals.length === 0
          ? h('div', { className: 'kp-empty-card kp-plan-empty' },
              h(EmptyState, {
                icon: 'target', title: t('plan.emptyTitle'), text: t('plan.emptyText'),
              },
                h('button', {
                  type: 'button', className: 'kp-btn kp-btn-primary', onClick: addGoal, disabled: saving || available.length === 0,
                }, h(Icon, { name: 'plus', size: 16 }), h('span', null, t('plan.addGoal'))),
                h('button', {
                  type: 'button', className: 'kp-btn kp-btn-soft', disabled: saving, onClick: () => onApplyGoalTemplate(month),
                }, saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'sparkles', size: 16 }), h('span', null, t('plan.useTemplate'))),
              ),
              h('p', { className: 'kp-template-note' }, t('plan.templateHint')),
            )
          : h('section', { className: 'kp-goals-section' },
              h('div', { className: 'kp-subhead' },
                h('h3', { className: 'kp-subhead-title' }, t('plan.goalsHeading')),
                h('span', { className: 'kp-subhead-count' }, t('plan.goalsCount', { n: goals.length })),
              ),
              h('div', { className: 'kp-goal-grid' },
                goals.map(goal => {
                  const done = goal.percent >= 100;
                  const remainingMinutes = Math.max(0, Math.round(goal.targetHours * 60 - goal.logged));
                  return h('article', { key: goal.subject.id, className: `kp-goal-card ${subjectColor(goal.subject)}` },
                    h('div', { className: 'kp-goal-top' },
                      h(SubjectBadge, { subject: goal.subject }),
                      h('div', { className: 'kp-goal-actions' },
                        h('button', {
                          type: 'button', className: 'kp-icon-btn kp-icon-btn-sm', title: t('common.edit'),
                          'aria-label': `${t('common.edit')} · ${goal.subject.name}`, onClick: () => onEditGoal(month, goal),
                        }, h(Icon, { name: 'edit', size: 15 })),
                        h('button', {
                          type: 'button', className: 'kp-icon-btn kp-icon-btn-sm kp-icon-btn-danger', title: t('plan.delete'),
                          'aria-label': `${t('plan.delete')} · ${goal.subject.name}`, disabled: saving,
                          onClick: () => setPendingGoalId(goal.subject.id),
                        }, h(Icon, { name: 'trash', size: 15 })),
                      ),
                    ),
                    h('p', { className: `kp-goal-note ${goal.note ? '' : 'kp-goal-note-empty'}` }, goal.note || t('plan.noNote')),
                    h('div', { className: 'kp-goal-numbers' },
                      h('div', { className: 'kp-goal-percent' }, h('strong', null, Math.round(goal.percent)), h('span', null, '%')),
                      h('span', { className: 'kp-goal-hours' }, t('plan.loggedOfTarget', { logged: fmtHours(goal.logged), target: fmtHours(goal.targetHours * 60) })),
                    ),
                    h(ProgressBar, {
                      value: goal.percent, colorClass: subjectColor(goal.subject),
                      label: t('aria.progress', { name: goal.subject.name, percent: Math.round(goal.percent) }),
                    }),
                    h('div', { className: 'kp-goal-foot' },
                      h('span', { className: `kp-goal-state ${done ? 'kp-goal-state-done' : ''}` },
                        done && h(Icon, { name: 'check', size: 14 }),
                        h('span', null, done ? t('plan.reached') : t('plan.remaining', { hours: fmtHours(remainingMinutes) })),
                      ),
                    ),
                    pendingGoalId === goal.subject.id && h(InlineConfirm, {
                      title: t('confirm.deleteGoalTitle', { name: goal.subject.name }),
                      text: t('confirm.deleteGoalText'),
                      confirmLabel: t('confirm.delete'),
                      cancelLabel: t('common.cancel'),
                      saving,
                      onCancel: () => setPendingGoalId(null),
                      onConfirm: async () => {
                        const result = await onDeleteGoal(month, goal.subject.id);
                        if (result && result.ok) setPendingGoalId(null);
                      },
                    }),
                  );
                }),
              ),
            ),
      );
    }

    function StatCard({ icon, label, value, unit, sub, accent = false }) {
      return h('div', { className: `kp-stat-card ${accent ? 'kp-stat-accent' : ''}` },
        h('div', { className: 'kp-stat-head' },
          h('span', { className: 'kp-stat-label' }, label),
          h('span', { className: 'kp-stat-icon' }, h(Icon, { name: icon, size: 17 })),
        ),
        h('div', { className: 'kp-stat-value' },
          h('strong', null, value),
          unit && h('span', { className: 'kp-stat-unit' }, unit),
        ),
        h('div', { className: 'kp-stat-sub' }, sub),
      );
    }

    function ProgressPage({ state, now, t, localeId, onRecord, onOpenSettings, onGoalForSubject, onDeleteLog, saving }) {
      const [visibleCount, setVisibleCount] = useState(12);
      const [pendingDeleteId, setPendingDeleteId] = useState(null);
      const today = dateKey(now);
      const month = monthKey(now);
      const subjectMap = new Map(state.subjects.map(subject => [subject.id, subject]));
      const totalMinutes = state.logs.reduce((sum, log) => sum + log.minutes, 0);
      const weekDates = datesOfWeek(now);
      const weekMinutes = weekDates.reduce((sum, date) => sum + minutesForDate(state.logs, dateKey(date)), 0);
      const streak = computeStreak(state.logs, now);
      const currentGoals = state.months[month] || [];
      const completion = monthCompletion(state.logs, currentGoals, month);
      const targetMinutes = completion.targetMinutes;
      const monthPercent = completion.percent;
      const sortedLogs = sortLogs(state.logs);
      const visibleLogs = sortedLogs.slice(0, visibleCount);
      const logGroups = [];
      for (const log of visibleLogs) {
        let group = logGroups[logGroups.length - 1];
        if (!group || group.date !== log.date) {
          group = { date: log.date, logs: [] };
          logGroups.push(group);
        }
        group.logs.push(log);
      }
      const last14 = dateRangeOfLastDays(14, now);
      const trend = last14.map(date => {
        const key = dateKey(date);
        return { date, key, minutes: minutesForDate(state.logs, key) };
      });
      const trendMax = Math.max(...trend.map(item => item.minutes), 1);

      return h('div', { className: 'kp-page' },
        h('div', { className: 'kp-page-head' },
          h('div', { className: 'kp-page-heading' },
            h('h2', { className: 'kp-section-title' }, t('progress.title')),
            h('p', { className: 'kp-section-sub' }, t('progress.subtitle')),
          ),
          h('div', { className: 'kp-page-actions' },
            h('button', { type: 'button', className: 'kp-btn kp-btn-primary', onClick: onRecord },
              h(Icon, { name: 'plus', size: 16 }), h('span', null, t('progress.logStudy')),
            ),
          ),
        ),
        h('div', { className: 'kp-stat-grid' },
          h(StatCard, {
            icon: 'chart', label: t('progress.total'), value: fmtHours(totalMinutes), unit: 'h',
            sub: t('progress.sessions', { n: state.logs.length }), accent: true,
          }),
          h(StatCard, {
            icon: 'calendar', label: t('progress.thisWeek'), value: fmtHours(weekMinutes), unit: 'h',
            sub: `${formatShortDate(weekDates[0], localeId)} – ${formatShortDate(weekDates[6], localeId)}`,
          }),
          h(StatCard, {
            icon: 'flame', label: t('progress.streak'), value: String(streak), unit: t('progress.daysUnit'),
            sub: streak > 0 ? t('progress.streakHint') : t('progress.streakEmpty'),
          }),
          h(StatCard, {
            icon: 'target', label: t('progress.monthCompletion'),
            value: targetMinutes > 0 ? String(Math.round(monthPercent)) : '—',
            unit: targetMinutes > 0 ? '%' : '',
            sub: targetMinutes > 0
              ? t('progress.goalSummary', { logged: fmtHours(completion.completedMinutes), target: fmtHours(targetMinutes) })
              : t('progress.noGoalYet'),
          }),
        ),
        h('section', { className: 'kp-subjects-section' },
          h('div', { className: 'kp-subhead' },
            h('h3', { className: 'kp-subhead-title' }, t('progress.subjects')),
            h(LinkButton, { onClick: onOpenSettings }, t('progress.manageSubjects')),
          ),
          h('div', { className: 'kp-subject-grid' }, state.subjects.map(subject => {
            const total = minutesForSubject(state.logs, subject.id);
            const monthMinutes = minutesForSubjectMonth(state.logs, subject.id, month);
            const goal = monthGoal(state.months[month], subject.id);
            const percent = goal ? percentOf(monthMinutes, goal.targetHours) : 0;
            return h('article', { key: subject.id, className: `kp-subject-card ${subjectColor(subject)}` },
              h('div', { className: 'kp-subject-top' },
                h('div', { className: 'kp-subject-name' },
                  h('span', { className: 'kp-dot' }),
                  h('span', null, subject.name),
                ),
                h('button', {
                  type: 'button', className: 'kp-text-action', onClick: () => onGoalForSubject(subject.id),
                }, goal ? t('progress.editGoal') : t('progress.setGoal')),
              ),
              h('div', { className: 'kp-subject-total' },
                h('strong', null, fmtHours(total)),
                h('span', { className: 'kp-subject-unit' }, 'h'),
                h('span', { className: 'kp-subject-caption' }, t('progress.totalCaption')),
              ),
              h('div', { className: 'kp-subject-month' },
                h(Icon, { name: 'target', size: 13 }),
                h('span', null, goal
                  ? t('progress.monthForSubject', { logged: fmtHours(monthMinutes), target: fmtHours(goal.targetHours * 60) })
                  : t('progress.monthNoGoal', { hours: fmtHours(monthMinutes) })),
              ),
              goal
                ? h('div', { className: 'kp-subject-bar-row' },
                    h(ProgressBar, {
                      value: percent, colorClass: subjectColor(subject),
                      label: t('aria.progress', { name: subject.name, percent: Math.round(percent) }),
                    }),
                    h('span', { className: 'kp-subject-percent' }, fmtPct(percent)),
                  )
                : h('div', { className: 'kp-subject-bar-placeholder', 'aria-hidden': 'true' }, h('span')),
            );
          })),
        ),
        h(Panel, {
          title: t('progress.trend'), subtitle: t('progress.trendHint'), className: 'kp-panel-trend',
        },
          h('div', { className: 'kp-trend' }, trend.map((item, index) => {
            const isToday = item.key === today;
            const pct = item.minutes > 0 ? Math.max(4, (item.minutes / trendMax) * 100) : 0;
            const aria = t('aria.weekBar', { date: formatMonthDay(item.date, localeId), hours: fmtHours(item.minutes) });
            const showLabel = isToday || index === trend.length - 1 || (trend.length - 1 - index) % 2 === 0;
            return h('div', {
              key: item.key, className: `kp-trend-col ${isToday ? 'kp-trend-today' : ''}`,
              role: 'img', 'aria-label': aria, title: aria,
            },
              h('div', { className: 'kp-trend-track' },
                h('div', {
                  className: `kp-trend-fill ${item.minutes === 0 ? 'kp-trend-zero' : ''}`,
                  style: { height: item.minutes > 0 ? `${pct}%` : '2px' },
                }),
              ),
              h('span', { className: 'kp-trend-label' }, showLabel ? (isToday ? t('common.today') : formatShortDate(item.date, localeId)) : ''),
            );
          })),
        ),
        h(Panel, {
          title: t('progress.logs'), subtitle: t('progress.logsCount', { n: state.logs.length }), className: 'kp-panel-logs',
        },
          sortedLogs.length === 0
            ? h(EmptyState, {
                icon: 'bookCheck', title: t('progress.logsEmptyTitle'), text: t('progress.logsEmptyText'), compact: true,
              },
                h('button', { type: 'button', className: 'kp-btn kp-btn-soft kp-btn-sm', onClick: onRecord },
                  h(Icon, { name: 'plus', size: 14 }), h('span', null, t('progress.logStudy')),
                ),
              )
            : h('div', { className: 'kp-log-groups' },
                logGroups.map(group => {
                  const groupMinutes = minutesForDate(state.logs, group.date);
                  return h('div', { key: group.date, className: 'kp-log-group' },
                    h('div', { className: 'kp-log-date' },
                      h('span', { className: 'kp-log-date-main' }, formatLongDate(parseDateKey(group.date), localeId, t)),
                      h('span', { className: 'kp-log-date-total' }, t('progress.dateLoggedTotal', { hours: fmtHours(groupMinutes) })),
                    ),
                    group.logs.map(log => {
                      const subject = subjectMap.get(log.subjectId);
                      const deleteLabel = `${t('progress.deleteLog')}${log.content ? ` · ${log.content}` : ''}`;
                      return h(React.Fragment, { key: log.id },
                        h('div', { className: `kp-log-row ${subjectColor(subject)}` },
                          h('span', { className: 'kp-log-dot', 'aria-hidden': 'true' }),
                          h('div', { className: 'kp-log-main' },
                            h('span', { className: 'kp-log-title' }, log.content || t('progress.noContent')),
                            h(SubjectBadge, { subject }),
                          ),
                          h('span', { className: 'kp-log-duration' }, fmtDuration(log.minutes)),
                          h('button', {
                            type: 'button', className: 'kp-icon-btn kp-icon-btn-sm kp-log-delete',
                            title: t('progress.deleteLog'), 'aria-label': deleteLabel, disabled: saving,
                            onClick: () => setPendingDeleteId(log.id),
                          }, h(Icon, { name: 'trash', size: 15 })),
                        ),
                        pendingDeleteId === log.id && h('div', { className: 'kp-log-confirm' },
                          h(InlineConfirm, {
                            title: t('confirm.deleteLogTitle'),
                            text: t('confirm.deleteLogText'),
                            confirmLabel: t('confirm.delete'),
                            cancelLabel: t('common.cancel'),
                            saving,
                            onCancel: () => setPendingDeleteId(null),
                            onConfirm: async () => {
                              const result = await onDeleteLog(log.id);
                              if (result && result.ok) setPendingDeleteId(null);
                            },
                          }),
                        ),
                      );
                    }),
                  );
                }),
                sortedLogs.length > visibleCount
                  ? h('div', { className: 'kp-load-more' },
                      h('button', {
                        type: 'button', className: 'kp-btn kp-btn-soft',
                        onClick: () => setVisibleCount(count => count + 12),
                      }, h('span', null, t('progress.showMore'))),
                    )
                  : sortedLogs.length > 12
                    ? h('div', { className: 'kp-all-shown' }, t('progress.showingAll'))
                    : null,
              ),
        ),
      );
    }

    function LogModal({ state, now, t, onClose, onSubmit, saving, initialSubjectId }) {
      const today = dateKey(now);
      const defaultSubject = state.subjects.find(subject => subject.id === initialSubjectId) || state.subjects[0];
      const [form, setForm] = useState({
        subjectId: defaultSubject ? defaultSubject.id : '',
        date: today,
        minutes: '60',
        content: '',
      });
      const [error, setError] = useState('');
      const durationId = React.useId();
      const quick = [30, 45, 60, 90];
      const setField = (key, value) => setForm(previous => ({ ...previous, [key]: value }));

      const submit = async event => {
        event.preventDefault();
        if (saving) return;
        const minutes = Number(form.minutes);
        if (!form.date || !/^\d{4}-\d{2}-\d{2}$/.test(form.date)) {
          setError(t('err.invalid_date'));
          return;
        }
        if (form.date > today) {
          setError(t('err.future_date'));
          return;
        }
        if (!state.subjects.some(subject => subject.id === form.subjectId)) {
          setError(t('err.invalid_subject'));
          return;
        }
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440) {
          setError(t('err.duration_range'));
          return;
        }
        setError('');
        const result = await onSubmit({
          date: form.date,
          subjectId: form.subjectId,
          minutes,
          content: form.content.trim(),
        });
        if (result.ok) onClose();
        else setError(result.message);
      };

      return h(Modal, {
        title: t('log.modalTitle'), subtitle: t('log.modalSubtitle'), icon: 'clock',
        onClose, busy: saving, closeLabel: t('common.close'), width: 560,
      },
        h('form', { className: 'kp-form', onSubmit: submit, noValidate: true },
          h('div', { className: 'kp-form-grid kp-form-grid-2' },
            h('label', { className: 'kp-field' },
              h('span', { className: 'kp-field-label' }, t('log.fieldSubject')),
              h('span', { className: 'kp-select-wrap' },
                h('select', {
                  className: 'kp-input kp-select', value: form.subjectId,
                  onChange: event => setField('subjectId', event.target.value),
                }, state.subjects.map(subject => h('option', { key: subject.id, value: subject.id }, subject.name))),
                h(Icon, { name: 'chevronRight', size: 14, className: 'kp-select-arrow' }),
              ),
            ),
            h('label', { className: 'kp-field' },
              h('span', { className: 'kp-field-label' }, t('log.fieldDate')),
              h('input', {
                className: 'kp-input', type: 'date', value: form.date, max: today,
                onChange: event => setField('date', event.target.value),
              }),
              h('span', { className: 'kp-field-hint' }, t('log.dateHint')),
            ),
          ),
          h('div', { className: 'kp-field' },
            h('label', { className: 'kp-field-label', htmlFor: durationId }, t('log.fieldMinutes')),
            h('input', {
              id: durationId, className: 'kp-input', type: 'number', min: 1, max: 1440, step: 1,
              inputMode: 'numeric', value: form.minutes, 'data-autofocus': 'true',
              onChange: event => setField('minutes', event.target.value),
            }),
            h('div', { className: 'kp-quick-row' },
              h('span', { className: 'kp-field-hint' }, t('log.quickMinutes')),
              quick.map(value => h('button', {
                key: value, type: 'button',
                className: `kp-chip ${Number(form.minutes) === value ? 'kp-chip-active' : ''}`,
                'aria-pressed': Number(form.minutes) === value ? 'true' : 'false',
                onClick: () => setField('minutes', String(value)),
              }, t('log.quickLabel', { n: value }))),
            ),
          ),
          h('label', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' },
              t('log.fieldContent'),
              h('span', { className: 'kp-optional' }, t('log.optional')),
            ),
            h('textarea', {
              className: 'kp-input kp-textarea', rows: 3, maxLength: 100,
              value: form.content, placeholder: t('log.contentPlaceholder'),
              onChange: event => setField('content', event.target.value),
            }),
          ),
          h(FormError, { message: error }),
          h('div', { className: 'kp-form-actions' },
            h('div', { className: 'kp-form-actions-right' },
              h('button', { type: 'button', className: 'kp-btn kp-btn-ghost', onClick: onClose, disabled: saving }, t('common.cancel')),
              h('button', { type: 'submit', className: 'kp-btn kp-btn-primary', disabled: saving },
                saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'check', size: 16 }),
                h('span', null, saving ? t('save.saving') : t('log.modalSave')),
              ),
            ),
          ),
        ),
      );
    }

    function ScheduleModal({ state, t, record, defaultWeekday, onClose, onSubmit, onDelete, saving }) {
      const editing = Boolean(record);
      const [form, setForm] = useState(() => {
        const weekdays = record ? scheduleWeekdays(record) : [defaultWeekday || 1];
        const repeat = record ? scheduleRepeatMode(record) : 'weekly';
        return {
          title: record ? record.title : '',
          kind: record ? record.kind : 'study',
          subjectId: record ? record.subjectId : (state.subjects[0] ? state.subjects[0].id : ''),
          weekday: weekdays[0],
          repeat,
          customDays: repeat === 'custom' ? weekdays : [...WEEKDAY_INDEX],
          start: record ? record.start : '19:00',
          end: record ? record.end : '20:30',
          location: record ? record.location : '',
          note: record ? record.note : '',
        };
      });
      const [error, setError] = useState('');
      const [confirmDelete, setConfirmDelete] = useState(false);
      const setField = (key, value) => {
        setError('');
        setForm(previous => ({ ...previous, [key]: value }));
      };
      const setRepeat = repeat => {
        setError('');
        setForm(previous => {
          if (repeat === 'custom') {
            const customDays = previous.repeat === 'daily' ? [...WEEKDAY_INDEX]
              : previous.repeat === 'weekly' ? [previous.weekday] : previous.customDays;
            return { ...previous, repeat, customDays };
          }
          if (repeat === 'weekly' && previous.repeat === 'custom' && previous.customDays.length > 0) {
            return { ...previous, repeat, weekday: previous.customDays[0] };
          }
          return { ...previous, repeat };
        });
      };
      const toggleCustomDay = day => {
        setError('');
        setForm(previous => {
          const customDays = previous.customDays.includes(day)
            ? previous.customDays.filter(item => item !== day)
            : [...previous.customDays, day].sort((a, b) => a - b);
          return { ...previous, customDays };
        });
      };
      const setPresetDays = days => {
        setError('');
        setForm(previous => ({ ...previous, repeat: 'custom', customDays: [...days] }));
      };

      const submit = async event => {
        event.preventDefault();
        if (saving) return;
        const title = form.title.trim();
        if (!title) {
          setError(t('err.title_required'));
          return;
        }
        if (!form.start || !form.end) {
          setError(t('err.time_required'));
          return;
        }
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(form.start) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(form.end)) {
          setError(t('err.time_required'));
          return;
        }
        if (form.end <= form.start) {
          setError(t('err.invalid_time'));
          return;
        }
        if (!state.subjects.some(subject => subject.id === form.subjectId)) {
          setError(t('err.invalid_subject'));
          return;
        }
        let weekdays;
        if (form.repeat === 'daily') weekdays = [...WEEKDAY_INDEX];
        else if (form.repeat === 'weekly') weekdays = [Number(form.weekday)];
        else {
          weekdays = [...form.customDays].sort((a, b) => a - b);
          if (weekdays.length === 0) {
            setError(t('err.weekdays_required'));
            return;
          }
        }
        const repeat = form.repeat;
        const payload = {
          title, kind: form.kind, subjectId: form.subjectId, weekday: weekdays[0], repeat, weekdays,
          start: form.start, end: form.end, location: form.location.trim(), note: form.note.trim(),
        };
        const conflict = hasScheduleConflict(state.schedule, payload, editing ? record.id : undefined);
        if (conflict) {
          setError(t('err.overlap_with', { title: conflict.entry.title, day: t(`weekday.${conflict.weekday - 1}`) }));
          return;
        }
        setError('');
        const result = await onSubmit(editing ? { ...payload, id: record.id } : payload);
        if (result.ok) onClose();
        else setError(result.message);
      };

      const remove = async () => {
        if (!editing || saving) return;
        setError('');
        const result = await onDelete(record.id);
        if (result.ok) onClose();
        else {
          setConfirmDelete(false);
          setError(result.message);
        }
      };

      const kindButton = (value, label, icon) => h('button', {
        type: 'button', className: `kp-seg-btn ${form.kind === value ? 'kp-seg-active' : ''}`,
        'aria-pressed': form.kind === value ? 'true' : 'false', onClick: () => setField('kind', value),
      }, h(Icon, { name: icon, size: 14 }), h('span', null, label));

      const repeatOptions = [
        { key: 'weekly', label: 'schedule.repeatWeekly' },
        { key: 'daily', label: 'schedule.repeatDaily' },
        { key: 'custom', label: 'schedule.repeatCustom' },
      ];
      const repeatPresets = [
        { key: 'workdays', days: [1, 2, 3, 4, 5], label: 'schedule.repeatWorkdays' },
        { key: 'weekend', days: [6, 7], label: 'schedule.repeatWeekend' },
      ];
      const activeWeekdays = form.repeat === 'daily' ? WEEKDAY_INDEX
        : form.repeat === 'weekly' ? [Number(form.weekday)] : form.customDays;
      const selectedRepeatCount = activeWeekdays.length;
      const editsRepeating = editing && selectedRepeatCount > 1;
      const repeatSummary = form.repeat === 'custom' && form.customDays.length === 0
        ? t('schedule.repeatChooseHint')
        : t('schedule.repeatSummary', { label: repeatLabelFromDays(activeWeekdays, t) });
      const repeatHint = form.repeat === 'daily' ? t('schedule.repeatDailyHint') : '';
      const sameDays = (left, right) => left.length === right.length && left.every((day, index) => day === right[index]);

      const repeatPanel = h('div', { className: 'kp-field' },
        h('span', { className: 'kp-field-label' }, t('schedule.fieldRepeat')),
        h('div', { className: 'kp-seg kp-repeat-seg', role: 'group', 'aria-label': t('schedule.fieldRepeat') },
          repeatOptions.map(option => h('button', {
            key: option.key, type: 'button',
            className: `kp-seg-btn ${form.repeat === option.key ? 'kp-seg-active' : ''}`,
            'aria-pressed': form.repeat === option.key ? 'true' : 'false',
            onClick: () => setRepeat(option.key),
          }, h('span', null, t(option.label)))),
        ),
        h('div', { className: 'kp-repeat-panel' },
          form.repeat === 'weekly' && h('label', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' }, t('schedule.fieldWeekday')),
            h('span', { className: 'kp-select-wrap' },
              h('select', {
                className: 'kp-input kp-select', value: form.weekday,
                onChange: event => setField('weekday', Number(event.target.value)),
              }, WEEKDAY_INDEX.map(index => h('option', { key: index, value: index }, t(`weekday.${index - 1}`)))),
              h(Icon, { name: 'chevronRight', size: 14, className: 'kp-select-arrow' }),
            ),
          ),
          form.repeat === 'custom' && h('div', { className: 'kp-repeat-custom' },
            h('div', { className: 'kp-repeat-days', role: 'group', 'aria-label': t('schedule.fieldRepeatDays') },
              WEEKDAY_INDEX.map(day => h('button', {
                key: day, type: 'button', className: `kp-day-toggle ${form.customDays.includes(day) ? 'kp-day-active' : ''}`,
                'aria-pressed': form.customDays.includes(day) ? 'true' : 'false',
                onClick: () => toggleCustomDay(day),
              }, t(`weekday.${day - 1}`))),
            ),
            h('div', { className: 'kp-repeat-presets' },
              h('span', { className: 'kp-repeat-preset-label' }, t('schedule.repeatPresets')),
              repeatPresets.map(preset => {
                const active = form.repeat === 'custom' && sameDays(form.customDays, preset.days);
                return h('button', {
                  key: preset.key, type: 'button', className: `kp-chip ${active ? 'kp-chip-active' : ''}`,
                  'aria-pressed': active ? 'true' : 'false', onClick: () => setPresetDays(preset.days),
                }, t(preset.label));
              }),
            ),
          ),
          h('div', { className: `kp-repeat-summary${form.repeat === 'custom' && form.customDays.length === 0 ? ' kp-repeat-summary-empty' : ''}` },
            h('p', null, repeatSummary),
            repeatHint && h('p', { className: 'kp-repeat-hint' }, repeatHint),
          ),
        ),
      );

      return h(Modal, {
        title: editing ? t('schedule.modalEdit') : t('schedule.modalAdd'),
        subtitle: editsRepeating ? t('schedule.modalEditRepeatingSubtitle', { n: selectedRepeatCount }) : t('schedule.modalSubtitle'), icon: 'calendar',
        onClose, busy: saving, closeLabel: t('common.close'), width: 600,
      },
        h('form', { className: 'kp-form', onSubmit: submit, noValidate: true },
          h('label', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' }, t('schedule.fieldTitle')),
            h('input', {
              className: 'kp-input', type: 'text', maxLength: 50, value: form.title, 'data-autofocus': 'true',
              placeholder: t(form.kind === 'class' ? 'schedule.titlePlaceholderClass' : 'schedule.titlePlaceholderStudy'),
              onChange: event => setField('title', event.target.value),
            }),
          ),
          h('div', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' }, t('schedule.fieldKind')),
            h('div', { className: 'kp-seg', role: 'group', 'aria-label': t('schedule.fieldKind') },
              kindButton('study', t('schedule.kindStudy'), 'book'),
              kindButton('class', t('schedule.kindClass'), 'cap'),
            ),
          ),
          h('label', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' }, t('schedule.fieldSubject')),
            h('span', { className: 'kp-select-wrap' },
              h('select', {
                className: 'kp-input kp-select', value: form.subjectId,
                onChange: event => setField('subjectId', event.target.value),
              }, state.subjects.map(subject => h('option', { key: subject.id, value: subject.id }, subject.name))),
              h(Icon, { name: 'chevronRight', size: 14, className: 'kp-select-arrow' }),
            ),
          ),
          h('div', { className: 'kp-form-grid kp-form-grid-2' },
            h('label', { className: 'kp-field' },
              h('span', { className: 'kp-field-label' }, t('schedule.fieldStart')),
              h('input', {
                className: 'kp-input', type: 'time', step: 300, value: form.start,
                onChange: event => setField('start', event.target.value),
              }),
            ),
            h('label', { className: 'kp-field' },
              h('span', { className: 'kp-field-label' }, t('schedule.fieldEnd')),
              h('input', {
                className: 'kp-input', type: 'time', step: 300, value: form.end,
                onChange: event => setField('end', event.target.value),
              }),
            ),
          ),
          repeatPanel,
          h('label', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' },
              t('schedule.fieldLocation'), h('span', { className: 'kp-optional' }, t('schedule.optional')),
            ),
            h('input', {
              className: 'kp-input', type: 'text', maxLength: 40, value: form.location,
              placeholder: t('schedule.locationPlaceholder'),
              onChange: event => setField('location', event.target.value),
            }),
          ),
          h('label', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' },
              t('schedule.fieldNote'), h('span', { className: 'kp-optional' }, t('schedule.optional')),
            ),
            h('textarea', {
              className: 'kp-input kp-textarea', rows: 2, maxLength: 100, value: form.note,
              placeholder: t('schedule.notePlaceholder'),
              onChange: event => setField('note', event.target.value),
            }),
          ),
          h(FormError, { message: error }),
          editing && confirmDelete && h(InlineConfirm, {
            title: t('confirm.deleteScheduleTitle', { title: record.title }),
            text: t('confirm.deleteScheduleText'),
            confirmLabel: t('confirm.delete'),
            cancelLabel: t('common.cancel'),
            saving,
            onCancel: () => setConfirmDelete(false),
            onConfirm: remove,
          }),
          h('div', { className: 'kp-form-actions' },
            editing && h('button', {
              type: 'button', className: 'kp-btn kp-btn-danger-ghost', onClick: () => setConfirmDelete(true), disabled: saving,
            }, h(Icon, { name: 'trash', size: 15 }), h('span', null, t('schedule.delete'))),
            h('div', { className: 'kp-form-actions-right' },
              h('button', { type: 'button', className: 'kp-btn kp-btn-ghost', onClick: onClose, disabled: saving }, t('common.cancel')),
              h('button', { type: 'submit', className: 'kp-btn kp-btn-primary', disabled: saving },
                saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'check', size: 16 }),
                h('span', null, saving ? t('save.saving') : editing ? t(editsRepeating ? 'schedule.saveRepeating' : 'common.saveChanges') : t('schedule.add')),
              ),
            ),
          ),
        ),
      );
    }

    function GoalModal({ state, t, month, initialSubjectId, onClose, onSubmit, onDelete, saving }) {
      const existing = monthGoal(state.months[month], initialSubjectId);
      const editing = Boolean(existing);
      const available = state.subjects.filter(subject => !monthGoal(state.months[month], subject.id));
      const startSubject = editing
        ? initialSubjectId
        : (available.some(subject => subject.id === initialSubjectId) ? initialSubjectId : (available[0] ? available[0].id : ''));
      const [form, setForm] = useState({
        subjectId: startSubject,
        targetHours: existing ? String(existing.targetHours) : '',
        note: existing ? existing.note : '',
      });
      const [error, setError] = useState('');
      const [confirmDelete, setConfirmDelete] = useState(false);
      const setField = (key, value) => setForm(previous => ({ ...previous, [key]: value }));
      const options = editing ? state.subjects.filter(subject => subject.id === initialSubjectId) : available;

      const submit = async event => {
        event.preventDefault();
        if (saving) return;
        if (!state.subjects.some(subject => subject.id === form.subjectId)) {
          setError(t('err.invalid_subject'));
          return;
        }
        const raw = String(form.targetHours).trim();
        const targetHours = Number(raw);
        if (raw === '' || !Number.isFinite(targetHours) || targetHours < 0.5 || targetHours > 500) {
          setError(t('err.target_range'));
          return;
        }
        if (Math.abs(targetHours * 2 - Math.round(targetHours * 2)) > 1e-9) {
          setError(t('err.target_step'));
          return;
        }
        setError('');
        const result = await onSubmit({
          month,
          subjectId: form.subjectId,
          targetHours,
          note: form.note.trim(),
        });
        if (result.ok) onClose();
        else setError(result.message);
      };

      const remove = async () => {
        if (!editing || saving) return;
        setError('');
        const result = await onDelete(month, initialSubjectId);
        if (result.ok) onClose();
        else {
          setConfirmDelete(false);
          setError(result.message);
        }
      };

      return h(Modal, {
        title: editing ? t('plan.modalEdit') : t('plan.modalAdd'),
        subtitle: t('plan.modalSubtitle'), icon: 'target',
        onClose, busy: saving, closeLabel: t('common.close'), width: 540,
      },
        h('form', { className: 'kp-form', onSubmit: submit, noValidate: true },
          h('div', { className: 'kp-form-grid kp-form-grid-2' },
            h('label', { className: 'kp-field' },
              h('span', { className: 'kp-field-label' }, t('plan.fieldSubject')),
              h('span', { className: 'kp-select-wrap' },
                h('select', {
                  className: 'kp-input kp-select', value: form.subjectId, disabled: editing,
                  onChange: event => setField('subjectId', event.target.value),
                }, options.map(subject => h('option', { key: subject.id, value: subject.id }, subject.name))),
                h(Icon, { name: 'chevronRight', size: 14, className: 'kp-select-arrow' }),
              ),
            ),
            h('label', { className: 'kp-field' },
              h('span', { className: 'kp-field-label' }, t('plan.fieldHours')),
              h('input', {
                className: 'kp-input', type: 'number', min: 0.5, max: 500, step: 0.5,
                inputMode: 'decimal', value: form.targetHours, 'data-autofocus': 'true',
                placeholder: '30', onChange: event => setField('targetHours', event.target.value),
              }),
            ),
          ),
          h('p', { className: 'kp-field-hint kp-field-hint-standalone' }, t('plan.hoursHint')),
          h('label', { className: 'kp-field' },
            h('span', { className: 'kp-field-label' },
              t('plan.fieldNote'), h('span', { className: 'kp-optional' }, t('log.optional')),
            ),
            h('textarea', {
              className: 'kp-input kp-textarea', rows: 3, maxLength: 120, value: form.note,
              placeholder: t('plan.notePlaceholder'),
              onChange: event => setField('note', event.target.value),
            }),
          ),
          h(FormError, { message: error }),
          editing && confirmDelete && h(InlineConfirm, {
            title: t('confirm.deleteGoalTitle', { name: existing ? state.subjects.find(subject => subject.id === initialSubjectId)?.name || '' : '' }),
            text: t('confirm.deleteGoalText'),
            confirmLabel: t('confirm.delete'),
            cancelLabel: t('common.cancel'),
            saving,
            onCancel: () => setConfirmDelete(false),
            onConfirm: remove,
          }),
          h('div', { className: 'kp-form-actions' },
            editing && h('button', {
              type: 'button', className: 'kp-btn kp-btn-danger-ghost', onClick: () => setConfirmDelete(true), disabled: saving,
            }, h(Icon, { name: 'trash', size: 15 }), h('span', null, t('plan.delete'))),
            h('div', { className: 'kp-form-actions-right' },
              h('button', { type: 'button', className: 'kp-btn kp-btn-ghost', onClick: onClose, disabled: saving }, t('common.cancel')),
              h('button', { type: 'submit', className: 'kp-btn kp-btn-primary', disabled: saving || options.length === 0 },
                saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'check', size: 16 }),
                h('span', null, saving ? t('save.saving') : t('common.save')),
              ),
            ),
          ),
        ),
      );
    }

    function isDateInputValid(value) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
      const [year, month, day] = value.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
    }

    function SettingsModal({
      state, t, onClose, onSubmitSettings, onAddSubject, onRemoveSubject, onReset, saving,
    }) {
      const [examDate, setExamDate] = useState(state.settings.examDate);
      const [target, setTarget] = useState(state.settings.target);
      const [goalHours, setGoalHours] = useState(fmtHours(state.settings.dailyGoalMinutes));
      const [newSubject, setNewSubject] = useState('');
      const [error, setError] = useState('');
      const [subjectError, setSubjectError] = useState('');
      const [resetError, setResetError] = useState('');
      const [confirmReset, setConfirmReset] = useState(false);
      const [pendingSubjectId, setPendingSubjectId] = useState(null);

      const usageOf = subjectId => {
        const schedule = state.schedule.filter(entry => entry.subjectId === subjectId).length;
        const logs = state.logs.filter(log => log.subjectId === subjectId).length;
        let goals = 0;
        for (const monthGoals of Object.values(state.months)) {
          goals += monthGoals.filter(goal => goal.subjectId === subjectId).length;
        }
        return { schedule, logs, goals, used: schedule + logs + goals > 0 };
      };

      const saveSettings = async event => {
        event.preventDefault();
        if (saving) return;
        if (examDate && !isDateInputValid(examDate)) {
          setError(t('err.settings_date'));
          return;
        }
        const hours = Number(goalHours);
        if (String(goalHours).trim() === '' || !Number.isFinite(hours) || hours < 0.5 || hours > 24
          || Math.abs(hours * 2 - Math.round(hours * 2)) > 1e-9) {
          setError(t('err.settings_goal'));
          return;
        }
        setError('');
        const result = await onSubmitSettings({
          examDate: examDate || '',
          target: target.trim(),
          dailyGoalMinutes: Math.round(hours * 60),
        });
        if (result.ok) onClose();
        else setError(result.message);
      };

      const addSubject = async () => {
        if (saving) return;
        const name = newSubject.trim();
        if (!name) {
          setSubjectError(t('err.name_required'));
          return;
        }
        if (Array.from(name).length > 16) {
          setSubjectError(t('err.name_long'));
          return;
        }
        setSubjectError('');
        const result = await onAddSubject(name);
        if (result.ok) setNewSubject('');
        else setSubjectError(result.message);
      };

      const removeSubject = async subject => {
        if (saving) return;
        setSubjectError('');
        const result = await onRemoveSubject(subject.id);
        setPendingSubjectId(null);
        if (!result.ok) setSubjectError(result.message);
      };

      const reset = async () => {
        if (saving) return;
        setResetError('');
        const result = await onReset();
        if (result.ok) onClose();
        else setResetError(result.message);
      };
      const pendingSubject = pendingSubjectId === null ? null : state.subjects.find(subject => subject.id === pendingSubjectId) || null;

      return h(Modal, {
        title: t('settings.title'), subtitle: t('settings.subtitle'), icon: 'sliders',
        onClose, busy: saving, closeLabel: t('common.close'), width: 640,
      },
        h('div', { className: 'kp-settings-body' },
          h('form', { className: 'kp-settings-form', onSubmit: saveSettings, noValidate: true },
            h('h3', { className: 'kp-settings-heading' }, t('settings.examSection')),
            h('div', { className: 'kp-form-grid kp-form-grid-2' },
              h('label', { className: 'kp-field' },
                h('span', { className: 'kp-field-label' }, t('settings.examDate')),
                h('input', {
                  className: 'kp-input', type: 'date', value: examDate,
                  onChange: event => setExamDate(event.target.value),
                }),
                h('span', { className: 'kp-field-hint' }, t('settings.examDateHint')),
              ),
              h('label', { className: 'kp-field' },
                h('span', { className: 'kp-field-label' }, t('settings.dailyGoal')),
                h('input', {
                  className: 'kp-input', type: 'number', min: 0.5, max: 24, step: 0.5,
                  inputMode: 'decimal', value: goalHours,
                  onChange: event => setGoalHours(event.target.value),
                }),
                h('span', { className: 'kp-field-hint' }, t('settings.dailyHint')),
              ),
            ),
            h('label', { className: 'kp-field' },
              h('span', { className: 'kp-field-label' }, t('settings.target')),
              h('input', {
                className: 'kp-input', type: 'text', maxLength: 60, value: target,
                placeholder: t('settings.targetPlaceholder'),
                onChange: event => setTarget(event.target.value),
              }),
            ),
            h(FormError, { message: error }),
            h('div', { className: 'kp-form-actions kp-settings-actions' },
              h('div', { className: 'kp-form-actions-right' },
                h('button', { type: 'button', className: 'kp-btn kp-btn-ghost', onClick: onClose, disabled: saving }, t('common.cancel')),
                h('button', { type: 'submit', className: 'kp-btn kp-btn-primary', disabled: saving },
                  saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'check', size: 16 }),
                  h('span', null, saving ? t('save.saving') : t('settings.save')),
                ),
              ),
            ),
          ),
          h('section', { className: 'kp-settings-section' },
            h('h3', { className: 'kp-settings-heading' }, t('settings.subjectsSection')),
            h('p', { className: 'kp-settings-hint' }, t('settings.subjectsHint')),
            h('div', { className: 'kp-manage-subjects' }, state.subjects.map(subject => {
              const usage = usageOf(subject.id);
              const last = state.subjects.length <= 1;
              const disabled = saving || usage.used || last;
              const removeLabel = last ? t('err.last_subject') : usage.used ? t('err.subject_in_use') : t('settings.removeSubject', { name: subject.name });
              let usageText = t('settings.subjectUsage', { schedule: usage.schedule, logs: usage.logs });
              if (usage.goals > 0) usageText += t('settings.subjectUsageGoals', { goals: usage.goals });
              return h('div', { key: subject.id, className: `kp-manage-subject ${subjectColor(subject)}` },
                h('span', { className: 'kp-dot', 'aria-hidden': 'true' }),
                h('div', { className: 'kp-manage-subject-info' },
                  h('span', { className: 'kp-manage-subject-name' }, subject.name),
                  h('span', { className: 'kp-manage-subject-usage' }, usageText),
                ),
                h('button', {
                  type: 'button', className: 'kp-icon-btn kp-icon-btn-sm kp-icon-btn-danger',
                  'aria-label': removeLabel, title: removeLabel, disabled,
                  onClick: () => { setSubjectError(''); setPendingSubjectId(subject.id); },
                }, h(Icon, { name: 'trash', size: 15 })),
              );
            })),
            pendingSubject && h(InlineConfirm, {
              title: t('confirm.deleteSubjectTitle', { name: pendingSubject.name }),
              text: t('confirm.deleteSubjectText'),
              confirmLabel: t('confirm.delete'),
              cancelLabel: t('common.cancel'),
              saving,
              onCancel: () => setPendingSubjectId(null),
              onConfirm: () => removeSubject(pendingSubject),
            }),
            h('div', { className: 'kp-add-subject' },
              h('input', {
                className: 'kp-input', type: 'text', maxLength: 16, value: newSubject,
                placeholder: t('settings.addSubjectPlaceholder'), 'aria-label': t('settings.addSubjectPlaceholder'),
                onChange: event => setNewSubject(event.target.value),
                onKeyDown: event => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addSubject();
                  }
                },
              }),
              h('button', {
                type: 'button', className: 'kp-btn kp-btn-soft', onClick: addSubject, disabled: saving,
              }, saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'plus', size: 15 }), h('span', null, t('settings.addSubject'))),
            ),
            h(FormError, { message: subjectError }),
          ),
          h('section', { className: 'kp-settings-section kp-settings-danger' },
            h('h3', { className: 'kp-settings-heading' }, t('settings.dataSection')),
            h('p', { className: 'kp-settings-hint' }, t('settings.dataText')),
            !confirmReset
              ? h('button', {
                  type: 'button', className: 'kp-btn kp-btn-danger-ghost', disabled: saving,
                  onClick: () => { setResetError(''); setConfirmReset(true); },
                }, h(Icon, { name: 'trash', size: 15 }), h('span', null, t('settings.reset')))
              : h('div', { className: 'kp-danger-box', role: 'alert' },
                  h('div', { className: 'kp-danger-title' }, t('settings.resetConfirmTitle')),
                  h('p', { className: 'kp-danger-text' }, t('settings.resetConfirmText')),
                  h(FormError, { message: resetError }),
                  h('div', { className: 'kp-danger-actions' },
                    h('button', {
                      type: 'button', className: 'kp-btn kp-btn-ghost', disabled: saving,
                      onClick: () => { setConfirmReset(false); setResetError(''); },
                    }, t('settings.resetCancel')),
                    h('button', {
                      type: 'button', className: 'kp-btn kp-btn-danger', disabled: saving, onClick: reset,
                      'aria-label': t('settings.resetConfirm'),
                    }, saving ? h(Spinner, { size: 15 }) : h(Icon, { name: 'trash', size: 15 }),
                    h('span', null, t('settings.resetConfirm'))),
                  ),
                ),
          ),
        ),
      );
    }

    const TABS = [
      { key: 'overview', icon: 'overview', label: 'tabs.overview' },
      { key: 'schedule', icon: 'calendar', label: 'tabs.schedule' },
      { key: 'plan', icon: 'target', label: 'tabs.plan' },
      { key: 'progress', icon: 'chart', label: 'tabs.progress' },
    ];

    function KaoyanHeader({ t, tab, setTab, onBack, onSettings, saving, saveError, hideSaveState, ready }) {
      const onTabKeyDown = (event, index) => {
        let nextIndex = -1;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % TABS.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + TABS.length) % TABS.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = TABS.length - 1;
        if (nextIndex < 0) return;
        event.preventDefault();
        const nextKey = TABS[nextIndex].key;
        setTab(nextKey);
        requestAnimationFrame(() => {
          const element = document.getElementById(`kp-tab-${nextKey}`);
          if (element) element.focus();
        });
      };
      const saveStateClass = saveError ? ' kp-save-state-error' : '';
      const dotClass = saving ? ' kp-save-dot-active' : saveError ? ' kp-save-dot-error' : '';
      return h('header', { className: 'kp-top' },
        h('div', { className: 'kp-top-inner' },
          h('div', { className: 'kp-top-row' },
            h('div', { className: 'kp-brand' },
              h('span', { className: 'kp-brand-mark', 'aria-hidden': 'true' }, h(KaoyanNavIcon, { size: 22 })),
              h('h1', { className: 'kp-brand-name' }, t('brandName')),
              h('span', { className: 'kp-brand-sub' }, t('brandSub')),
            ),
            h('div', { className: 'kp-top-actions' },
              ready && !hideSaveState && h('span', { className: `kp-save-state${saveStateClass}`, role: 'status', 'aria-live': 'polite' },
                h('span', { className: `kp-save-dot${dotClass}`, 'aria-hidden': 'true' }),
                h('span', null, saving ? t('save.saving') : saveError ? t('save.failed') : t('save.saved')),
              ),
              h('button', {
                type: 'button', className: 'kp-btn kp-btn-ghost kp-back-btn', onClick: onBack,
                title: t('backToChat'), 'aria-label': t('backToChat'),
              },
                h(Icon, { name: 'arrowLeft', size: 15 }), h('span', null, t('backToChat')),
              ),
              h('button', {
                type: 'button', className: 'kp-icon-btn kp-settings-btn', onClick: onSettings,
                title: t('settings'), 'aria-label': t('settings'), disabled: !ready,
              }, h(Icon, { name: 'sliders', size: 17 })),
            ),
          ),
          ready && h('div', { className: 'kp-tabs', role: 'tablist', 'aria-label': t('brandSub') },
            TABS.map((item, index) => h('button', {
              key: item.key, type: 'button', role: 'tab', 'aria-selected': tab === item.key,
              id: `kp-tab-${item.key}`, 'aria-controls': 'kp-tabpanel', tabIndex: tab === item.key ? 0 : -1,
              className: `kp-tab ${tab === item.key ? 'kp-tab-active' : ''}`,
              onClick: () => setTab(item.key),
              onKeyDown: event => onTabKeyDown(event, index),
            }, h(Icon, { name: item.icon, size: 15 }), h('span', null, t(item.label)))),
          ),
        ),
      );
    }

    function KaoyanPage(props) {
      const { t, onBack } = props;
      const localeId = props.getLocaleId ? props.getLocaleId() : 'zh';
      const data = usePlannerData(t);
      const { toast, notify, dismiss } = useToast();
      const [tab, setTab] = useState('overview');
      const [now, setNow] = useState(() => new Date());
      const [logModal, setLogModal] = useState(null);
      const [scheduleModal, setScheduleModal] = useState(null);
      const [goalModal, setGoalModal] = useState(null);
      const [settingsOpen, setSettingsOpen] = useState(false);
      const scrollRef = useRef(null);

      useEffect(() => {
        const timer = setInterval(() => setNow(new Date()), 60000);
        return () => clearInterval(timer);
      }, []);
      useEffect(() => {
        if (scrollRef.current) scrollRef.current.scrollTop = 0;
      }, [tab]);

      const state = data.state;
      const mutate = data.mutate;
      const saving = data.saving;
      const todayWeekday = now.getDay() === 0 ? 7 : now.getDay();

      const openLog = () => {
        if (!state) return;
        const latest = sortLogs(state.logs)[0];
        setLogModal({ subjectId: latest ? latest.subjectId : (state.subjects[0] ? state.subjects[0].id : '') });
      };
      const openNewSchedule = () => {
        if (!state) return;
        setScheduleModal({ record: null, weekday: todayWeekday });
      };
      const openEditSchedule = record => setScheduleModal({ record, weekday: record.weekday });
      const openSettings = () => { if (state) setSettingsOpen(true); };

      const submitLog = async payload => {
        const result = await mutate('log.add', payload);
        if (result.ok) notify(t('toast.logSaved'));
        return result;
      };
      const removeLog = async id => {
        const result = await mutate('log.remove', { id });
        if (result.ok) notify(t('toast.logRemoved'));
        else notify(result.message, 'error');
        return result;
      };
      const submitSchedule = async payload => {
        const editing = Boolean(payload.id);
        const result = await mutate(editing ? 'schedule.update' : 'schedule.add', payload);
        if (result.ok) notify(t(editing ? 'toast.scheduleSaved' : 'toast.scheduleAdded'));
        return result;
      };
      const removeSchedule = async id => {
        const result = await mutate('schedule.remove', { id });
        if (result.ok) notify(t('toast.scheduleRemoved'));
        return result;
      };
      const applyScheduleTemplate = async () => {
        const result = await mutate('schedule.applyTemplate', {});
        if (result.ok) notify(t('toast.scheduleTemplate'));
        else notify(result.message, 'error');
        return result;
      };
      const submitGoal = async payload => {
        const result = await mutate('goal.save', payload);
        if (result.ok) notify(t('toast.goalSaved'));
        return result;
      };
      const removeGoal = async (month, subjectId) => {
        const result = await mutate('goal.remove', { month, subjectId });
        if (result.ok) notify(t('toast.goalRemoved'));
        else notify(result.message, 'error');
        return result;
      };
      const applyGoalTemplate = async month => {
        const result = await mutate('goal.applyTemplate', { month });
        if (result.ok) notify(t('toast.goalTemplate'));
        else notify(result.message, 'error');
      };
      const saveSettings = async payload => {
        const result = await mutate('settings.update', payload);
        if (result.ok) notify(t('toast.settingsSaved'));
        return result;
      };
      const addSubject = async name => {
        const result = await mutate('subject.add', { name });
        if (result.ok) notify(t('toast.subjectAdded'));
        return result;
      };
      const removeSubject = async id => {
        const result = await mutate('subject.remove', { id });
        if (result.ok) notify(t('toast.subjectRemoved'));
        return result;
      };
      const resetData = async () => {
        const result = await mutate('data.reset', {});
        if (result.ok) {
          setTab('overview');
          if (scrollRef.current) scrollRef.current.scrollTop = 0;
          notify(t('toast.dataReset'));
        }
        return result;
      };

      let content = null;
      if (!state) {
        content = data.loading
          ? h('div', { className: 'kp-boot', role: 'status', 'aria-live': 'polite' },
              h(Spinner, { size: 26 }),
              h('p', { className: 'kp-boot-text' }, t('loading')),
            )
          : h('div', { className: 'kp-boot kp-boot-error', role: 'alert' },
              h('span', { className: 'kp-boot-icon' }, h(Icon, { name: 'alert', size: 26 })),
              h('h2', null, t('loadErrorTitle')),
              h('p', { className: 'kp-boot-text' }, t('loadErrorText')),
              data.loadError && h('p', { className: 'kp-boot-detail' }, data.loadError),
              h('button', {
                type: 'button', className: 'kp-btn kp-btn-primary', onClick: data.reload, disabled: data.loading,
              }, data.loading ? h(Spinner, { size: 15 }) : h(Icon, { name: 'refresh', size: 15 }), h('span', null, t('retry'))),
            );
      } else if (tab === 'schedule') {
        content = h(TimetablePage, {
          state, now, t, localeId, saving,
          onAddSchedule: openNewSchedule, onEditSchedule: openEditSchedule, onApplyTemplate: applyScheduleTemplate,
        });
      } else if (tab === 'plan') {
        content = h(PlanPage, {
          state, now, t, localeId, saving,
          onAddGoal: (month, subjectId) => setGoalModal({ month, subjectId }),
          onEditGoal: (month, goal) => setGoalModal({ month, subjectId: goal.subjectId }),
          onDeleteGoal: removeGoal, onApplyGoalTemplate: applyGoalTemplate,
        });
      } else if (tab === 'progress') {
        content = h(ProgressPage, {
          state, now, t, localeId, saving,
          onRecord: openLog, onOpenSettings: openSettings,
          onGoalForSubject: subjectId => setGoalModal({ month: monthKey(now), subjectId }),
          onDeleteLog: removeLog,
        });
      } else {
        content = h(OverviewPage, {
          state, now, t, localeId,
          onRecord: openLog, onAddSchedule: openNewSchedule, onEditSchedule: openEditSchedule,
          onOpenSettings: openSettings, setTab,
        });
      }

      const hideSaveState = Boolean(logModal || scheduleModal || goalModal || settingsOpen);
      return h('div', { className: 'kp-app' },
        h('style', null, CSS),
        h('div', { className: 'kp-scroll', ref: scrollRef },
          h(KaoyanHeader, {
            t, tab, setTab, onBack, onSettings: openSettings, saving, saveError: data.saveError, hideSaveState, ready: Boolean(state),
          }),
          h('main', { className: 'kp-main' },
            h('div', {
              className: 'kp-content',
              id: state ? 'kp-tabpanel' : undefined,
              role: state ? 'tabpanel' : undefined,
              'aria-labelledby': state ? `kp-tab-${tab}` : undefined,
            }, content),
            h('footer', { className: 'kp-footer' }, t('footer')),
          ),
        ),
        state && logModal && h(LogModal, {
          state, now, t, saving, initialSubjectId: logModal.subjectId,
          onClose: () => setLogModal(null), onSubmit: submitLog,
        }),
        state && scheduleModal && h(ScheduleModal, {
          state, t, saving, record: scheduleModal.record, defaultWeekday: scheduleModal.weekday,
          onClose: () => setScheduleModal(null), onSubmit: submitSchedule, onDelete: removeSchedule,
        }),
        state && goalModal && h(GoalModal, {
          state, t, saving, month: goalModal.month, initialSubjectId: goalModal.subjectId,
          onClose: () => setGoalModal(null), onSubmit: submitGoal, onDelete: removeGoal,
        }),
        state && settingsOpen && h(SettingsModal, {
          state, t, saving,
          onClose: () => setSettingsOpen(false),
          onSubmitSettings: saveSettings, onAddSubject: addSubject, onRemoveSubject: removeSubject, onReset: resetData,
        }),
        h(Toast, { toast, onDismiss: dismiss, t }),
      );
    }

    const CSS = `
.kp-app {
  --kp-radius-sm: 9px;
  --kp-radius-md: 12px;
  --kp-radius-lg: 18px;
  --kp-accent: var(--dsw-alias-brand-primary);
  /* Wallpaper themes may make the page background transparent, so filled controls
     need their own theme-derived foreground and a solid accent that keeps contrast. */
  --kp-accent-ink: color-mix(in srgb, var(--dsw-alias-brand-primary) 70%, var(--dsw-alias-label-primary));
  --kp-accent-solid: color-mix(in srgb, var(--dsw-alias-brand-primary) 86%, var(--dsw-alias-bg-layer-1));
  --kp-accent-solid-hover: color-mix(in srgb, var(--dsw-alias-brand-primary) 80%, var(--dsw-alias-bg-layer-1));
  --kp-danger-ink: color-mix(in srgb, var(--dsw-alias-state-error-primary) 70%, var(--dsw-alias-label-primary));
  --kp-danger-solid: color-mix(in srgb, var(--dsw-alias-state-error-primary) 70%, var(--dsw-alias-bg-layer-1));
  position: relative;
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
  font-size: 14px;
  line-height: 1.55;
  -webkit-font-smoothing: antialiased;
}
.kp-app *,
.kp-app *::before,
.kp-app *::after { box-sizing: border-box; }
.kp-app h1, .kp-app h2, .kp-app h3, .kp-app p { margin: 0; }
.kp-app :where(button) { font: inherit; color: inherit; }
.kp-app button:not(:disabled) { -webkit-tap-highlight-color: transparent; }
.kp-app button:focus-visible {
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.kp-app .kp-c-blue { --kp-accent: var(--dsw-alias-brand-primary); }
.kp-app .kp-c-green { --kp-accent: var(--dsw-alias-state-success-primary); }
.kp-app .kp-c-amber { --kp-accent: var(--dsw-alias-state-warn-primary); }
.kp-app .kp-c-red { --kp-accent: var(--dsw-alias-state-error-primary); }
.kp-app .kp-c-violet {
  --kp-accent: color-mix(in srgb, var(--dsw-alias-brand-primary) 58%, var(--dsw-alias-state-error-primary));
}
.kp-app .kp-c-cyan {
  --kp-accent: color-mix(in srgb, var(--dsw-alias-brand-primary) 52%, var(--dsw-alias-state-success-primary));
}
.kp-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
}
.kp-top {
  position: sticky;
  top: 0;
  z-index: 30;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-base);
  backdrop-filter: blur(16px);
}
.kp-top-inner {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 24px clamp(20px, 3vw, 40px) 0;
}
html[data-platform='darwin'] .kp-top-inner { padding-top: calc(24px + var(--dsh-frame-top-clearance, 0px)); }
.kp-top-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px 16px;
}
.kp-brand {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.kp-brand-mark {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  flex: none;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
  border-radius: 10px;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent);
}
.kp-brand-name {
  font-size: 21px;
  line-height: 1.25;
  font-weight: 650;
  letter-spacing: 0.04em;
  white-space: nowrap;
}
.kp-brand-sub {
  padding-left: 11px;
  border-left: 1px solid var(--dsw-alias-border-l1);
  font-size: 12px;
  line-height: 1.4;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.kp-top-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.kp-save-state {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-right: 6px;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  white-space: nowrap;
}
.kp-save-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--dsw-alias-state-success-primary);
}
.kp-save-dot-active { background: var(--dsw-alias-state-warn-primary); animation: kp-pulse 1.1s ease-in-out infinite; }
.kp-save-dot-error { background: var(--dsw-alias-state-error-primary); }
.kp-save-state-error { color: var(--dsw-alias-state-error-primary); }
.kp-back-btn { height: 32px; padding: 0 9px; font-size: 12.5px; }
.kp-icon-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  flex: none;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 10px;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, border-color 140ms ease, opacity 140ms ease;
}
.kp-icon-btn:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
}
.kp-icon-btn:disabled { opacity: 0.38; cursor: not-allowed; }
.kp-icon-btn-sm { width: 32px; height: 32px; border-radius: 8px; }
.kp-icon-btn-danger:hover:not(:disabled) {
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent);
}
.kp-settings-btn {
  border-color: var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
}
.kp-tabs {
  display: flex;
  align-items: flex-end;
  gap: 3px;
  margin-top: 14px;
  overflow-x: auto;
  scrollbar-width: none;
}
.kp-tabs::-webkit-scrollbar { display: none; }
.kp-tab {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  height: 38px;
  flex: none;
  padding: 0 14px;
  border: 0;
  border-bottom: 2px solid transparent;
  border-radius: 10px 10px 0 0;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: color 140ms ease, background 140ms ease, border-color 140ms ease;
}
.kp-tab:hover {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
}
.kp-tab-active {
  color: var(--dsw-alias-label-primary);
  border-bottom-color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 9%, transparent);
  font-weight: 600;
}
.kp-main { min-height: 0; }
.kp-content {
  width: 100%;
  max-width: 1180px;
  margin: 0 auto;
  padding: 26px clamp(20px, 3vw, 40px) 8px;
}
.kp-footer {
  padding: 8px 20px 26px;
  text-align: center;
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
}

/* Shared controls */
.kp-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 36px;
  padding: 0 14px;
  border: 1px solid transparent;
  border-radius: 10px;
  font-size: 13px;
  font-weight: 550;
  line-height: 1;
  white-space: nowrap;
  cursor: pointer;
  user-select: none;
  transition: background 140ms ease, border-color 140ms ease, color 140ms ease, opacity 140ms ease, transform 100ms ease;
}
.kp-btn:active:not(:disabled) { transform: translateY(1px); }
.kp-btn:disabled { opacity: 0.46; cursor: not-allowed; }
.kp-btn-primary {
  color: var(--dsw-alias-label-primary);
  background: var(--kp-accent-solid);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 82%, var(--dsw-alias-label-primary));
}
.kp-btn-primary:hover:not(:disabled) {
  background: var(--kp-accent-solid-hover);
}
.kp-btn-soft {
  color: var(--kp-accent-ink);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1));
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 22%, transparent);
}
.kp-btn-soft:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 17%, var(--dsw-alias-bg-layer-1));
}
.kp-btn-ghost {
  color: var(--dsw-alias-label-secondary);
  background: transparent;
}
.kp-btn-ghost:hover:not(:disabled) {
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent);
}
.kp-btn-danger {
  color: var(--dsw-alias-label-primary);
  background: var(--kp-danger-solid);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 82%, var(--dsw-alias-label-primary));
}
.kp-btn-danger-ghost {
  color: var(--kp-danger-ink);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 7%, transparent);
  border-color: color-mix(in srgb, var(--dsw-alias-state-error-primary) 23%, transparent);
}
.kp-btn-danger-ghost:hover:not(:disabled) {
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 13%, transparent);
}
.kp-btn-sm { height: 32px; padding: 0 11px; border-radius: 9px; font-size: 12px; }
.kp-btn-xs { height: 30px; padding: 0 10px; border-radius: 8px; font-size: 11.5px; }
.kp-link-btn {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 3px 2px;
  border: 0;
  border-radius: 6px;
  color: var(--kp-accent-ink);
  background: transparent;
  font-size: 12.5px;
  font-weight: 550;
  white-space: nowrap;
  cursor: pointer;
  transition: color 140ms ease;
}
.kp-link-btn:hover { color: var(--dsw-alias-label-primary); }
.kp-text-action {
  padding: 4px 6px;
  border: 0;
  border-radius: 6px;
  color: var(--kp-accent-ink);
  background: transparent;
  font-size: 11.5px;
  font-weight: 550;
  white-space: nowrap;
  cursor: pointer;
}
.kp-text-action:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.kp-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  flex: none;
  border-radius: 50%;
  background: var(--kp-accent);
}
.kp-subject-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  max-width: 100%;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--kp-accent) 11%, transparent);
  font-size: 11.5px;
  line-height: 18px;
  white-space: nowrap;
}
.kp-subject-badge .kp-dot { width: 6px; height: 6px; }
.kp-plain-pill {
  display: inline-flex;
  align-items: center;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
  font-size: 11.5px;
  line-height: 18px;
  white-space: nowrap;
}
.kp-repeat-pill {
  color: color-mix(in srgb, var(--dsw-alias-brand-primary) 82%, var(--dsw-alias-label-primary));
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
  font-weight: 550;
}
.kp-bar {
  flex: 1;
  height: 7px;
  min-width: 0;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 8%, transparent);
}
.kp-bar-fill {
  height: 100%;
  border-radius: inherit;
  background: var(--kp-accent);
  transition: width 380ms ease;
}
.kp-spinner {
  display: inline-block;
  flex: none;
  border: 2px solid color-mix(in srgb, currentColor 25%, transparent);
  border-top-color: currentColor;
  border-radius: 50%;
  animation: kp-spin 0.8s linear infinite;
}

/* Overview */
.kp-hero {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.16fr) minmax(330px, 0.9fr);
  gap: 24px;
  padding: 30px 32px;
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 24px;
  background: linear-gradient(135deg,
    color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, var(--dsw-alias-bg-layer-1)) 0%,
    var(--dsw-alias-bg-layer-1) 52%,
    var(--dsw-alias-bg-layer-1) 100%);
}
.kp-hero::before {
  content: '';
  position: absolute;
  right: -130px;
  top: -190px;
  width: 430px;
  height: 430px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 21%, transparent);
  border-radius: 50%;
  box-shadow:
    0 0 0 42px color-mix(in srgb, var(--dsw-alias-brand-primary) 3.5%, transparent),
    0 0 0 94px color-mix(in srgb, var(--dsw-alias-brand-primary) 2.4%, transparent);
  pointer-events: none;
}
.kp-hero > * { position: relative; z-index: 1; }
.kp-hero-copy { display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
.kp-eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  font-weight: 600;
  line-height: 1.5;
  color: var(--kp-accent-ink);
}
.kp-countdown {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
  margin-top: 4px;
}
.kp-countdown-num {
  font-size: clamp(64px, 8vw, 96px);
  line-height: 1;
  font-weight: 650;
  letter-spacing: -0.055em;
  color: var(--dsw-alias-label-primary);
  font-variant-numeric: tabular-nums;
}
.kp-countdown-unit {
  font-size: 18px;
  font-weight: 550;
  letter-spacing: 0.02em;
  color: var(--dsw-alias-label-secondary);
}
.kp-countdown-word {
  font-size: clamp(40px, 5vw, 64px);
  line-height: 1.15;
  font-weight: 650;
  letter-spacing: -0.035em;
}
.kp-countdown-empty { opacity: 0.45; }
.kp-hero-date-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin-top: 4px;
}
.kp-hero-date { font-size: 12.5px; color: var(--dsw-alias-label-secondary); }
.kp-hero-edit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 3px 5px;
  border: 0;
  border-radius: 6px;
  color: var(--kp-accent-ink);
  background: transparent;
  font-size: 11.5px;
  cursor: pointer;
}
.kp-hero-edit:hover { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent); }
.kp-hero-edit-alone { margin-top: 8px; }
.kp-hero-target {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: 18px;
  max-width: 100%;
  font-size: 13px;
  font-weight: 550;
  line-height: 1.55;
  overflow-wrap: anywhere;
}
.kp-hero-target-empty { color: var(--dsw-alias-label-secondary); font-weight: 400; }
.kp-hero-hint {
  margin-top: 14px;
  padding-top: 13px;
  border-top: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 84%, transparent);
  font-size: 12px;
  line-height: 1.6;
  color: var(--dsw-alias-label-secondary);
}
.kp-hero-focus {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  padding: 18px 20px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-border-l1) 84%, transparent);
  border-radius: 18px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-1) 78%, transparent);
}
.kp-focus-top { display: flex; align-items: center; justify-content: space-between; gap: 10px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.kp-focus-kicker { font-weight: 600; color: var(--dsw-alias-label-primary); }
.kp-focus-main { display: flex; align-items: center; gap: 18px; min-width: 0; }
.kp-ring { position: relative; display: grid; place-items: center; flex: none; --kp-ring-stroke: var(--dsw-alias-brand-primary); }
.kp-ring svg { position: absolute; inset: 0; }
.kp-ring-done { --kp-ring-stroke: var(--dsw-alias-state-success-primary); }
.kp-ring-center { display: flex; align-items: baseline; gap: 1px; }
.kp-ring-num { font-size: 28px; line-height: 1; font-weight: 650; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.kp-ring-pct { font-size: 12px; font-weight: 550; color: var(--dsw-alias-label-secondary); }
.kp-focus-stats { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
.kp-focus-big { display: flex; align-items: baseline; gap: 3px; }
.kp-focus-number { font-size: 31px; line-height: 1.05; font-weight: 650; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.kp-focus-unit { font-size: 14px; font-weight: 550; color: var(--dsw-alias-label-secondary); }
.kp-focus-meta { font-size: 12px; color: var(--dsw-alias-label-secondary); }
.kp-focus-sub { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.kp-hero-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.kp-hero-actions .kp-btn { flex: 1; min-width: 112px; }
.kp-grid {
  display: grid;
  grid-template-columns: minmax(0, 1.34fr) minmax(300px, 0.9fr);
  align-items: stretch;
  gap: 16px;
  margin-top: 16px;
}
.kp-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 18px;
  background: var(--dsw-alias-bg-layer-1);
}
.kp-panel-head { display: flex; align-items: flex-start; justify-content: space-between; gap: 12px; }
.kp-panel-heading { min-width: 0; }
.kp-panel-title { font-size: 15px; line-height: 1.4; font-weight: 650; letter-spacing: 0.01em; }
.kp-panel-sub { margin-top: 3px; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.kp-panel-action { flex: none; }
.kp-panel-body { min-width: 0; }
.kp-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 220px;
  padding: 30px 18px;
  border: 1px dashed var(--dsw-alias-border-l2);
  border-radius: 14px;
  background: color-mix(in srgb, var(--dsw-alias-bg-layer-2) 46%, transparent);
  text-align: center;
}
.kp-empty-compact { min-height: 180px; padding: 24px 16px; }
.kp-empty-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 2px;
  border-radius: 14px;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent);
}
.kp-empty-compact .kp-empty-icon { width: 40px; height: 40px; border-radius: 12px; }
.kp-empty-title { font-size: 14px; font-weight: 600; color: var(--dsw-alias-label-primary); }
.kp-empty-text { max-width: 360px; font-size: 12.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.kp-empty-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: 8px; margin-top: 6px; }
.kp-agenda-list { display: flex; flex-direction: column; gap: 8px; }
.kp-agenda-item {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  padding: 10px 12px;
  border: 1px solid transparent;
  border-left: 3px solid var(--kp-accent);
  border-radius: 10px;
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--kp-accent) 5%, var(--dsw-alias-bg-base));
  text-align: left;
  cursor: pointer;
  transition: background 140ms ease, border-color 140ms ease;
}
.kp-agenda-item:hover {
  border-color: color-mix(in srgb, var(--kp-accent) 23%, var(--dsw-alias-border-l1));
  border-left-color: var(--kp-accent);
  background: color-mix(in srgb, var(--kp-accent) 10%, var(--dsw-alias-bg-base));
}
.kp-agenda-time { display: flex; flex-direction: column; min-width: 46px; font-size: 13px; line-height: 1.35; font-weight: 600; font-variant-numeric: tabular-nums; }
.kp-agenda-end { font-size: 11.5px; font-weight: 400; color: var(--dsw-alias-label-secondary); }
.kp-agenda-content { display: flex; flex: 1; flex-direction: column; gap: 5px; min-width: 0; }
.kp-agenda-title { overflow: hidden; font-size: 13px; font-weight: 600; white-space: nowrap; text-overflow: ellipsis; }
.kp-agenda-meta { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.kp-agenda-location { display: inline-flex; align-items: center; gap: 3px; max-width: 220px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.kp-agenda-arrow { color: var(--dsw-alias-label-secondary); opacity: 0.65; }
.kp-week-total { display: flex; align-items: baseline; gap: 4px; margin-bottom: 12px; }
.kp-week-total-num { font-size: 32px; line-height: 1.1; font-weight: 650; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.kp-week-total-unit { font-size: 13px; color: var(--dsw-alias-label-secondary); }
.kp-week-total-label { margin-left: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.kp-week-chart { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); align-items: end; gap: 7px; min-height: 152px; }
.kp-week-col { display: flex; flex-direction: column; align-items: center; gap: 6px; min-width: 0; }
.kp-week-val { height: 17px; font-size: 11px; line-height: 17px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.kp-week-track {
  display: flex;
  align-items: flex-end;
  width: 100%;
  max-width: 25px;
  height: 102px;
  overflow: hidden;
  border-radius: 6px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
}
.kp-week-fill {
  width: 100%;
  border-radius: 6px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 42%, var(--dsw-alias-bg-layer-1));
  transition: height 320ms ease;
}
.kp-week-day { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.kp-week-today .kp-week-fill { background: var(--dsw-alias-brand-primary); }
.kp-week-today .kp-week-day { color: var(--dsw-alias-label-primary); font-weight: 650; }
.kp-week-today .kp-week-val { color: var(--dsw-alias-label-primary); font-weight: 600; }
.kp-mini-goal-list { display: flex; flex-direction: column; gap: 16px; }
.kp-mini-goal { display: flex; flex-direction: column; gap: 7px; }
.kp-mini-goal-top { display: flex; align-items: baseline; justify-content: space-between; gap: 10px; }
.kp-mini-goal-name { display: flex; align-items: center; gap: 6px; min-width: 0; overflow: hidden; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
.kp-mini-goal-note { overflow: hidden; font-size: 11.5px; font-weight: 400; color: var(--dsw-alias-label-secondary); text-overflow: ellipsis; }
.kp-mini-goal-hours { flex: none; font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; }
.kp-mini-goal-row { display: flex; align-items: center; gap: 10px; }
.kp-goal-state { font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.kp-goal-state-done { display: inline-flex; align-items: center; gap: 4px; color: var(--dsw-alias-state-success-primary); font-weight: 600; }
.kp-recent-list { display: flex; flex-direction: column; }
.kp-recent-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 9px 0; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.kp-recent-row:first-child { padding-top: 0; }
.kp-recent-row:last-child { padding-bottom: 0; border-bottom: 0; }
.kp-recent-main { display: flex; flex: 1; align-items: center; gap: 8px; min-width: 0; }
.kp-recent-content { overflow: hidden; font-size: 12.5px; color: var(--dsw-alias-label-primary); white-space: nowrap; text-overflow: ellipsis; }
.kp-recent-side { display: flex; flex: none; align-items: center; gap: 8px; }
.kp-recent-date { font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }
.kp-recent-min { font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }

/* Activity calendar */
.kp-overview .kp-grid { margin-top: 0; }
.kp-panel-activity { gap: 12px; padding-top: 18px; padding-bottom: 18px; }
.kp-panel-activity .kp-panel-head { align-items: center; flex-wrap: wrap; }
.kp-activity-legend {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.4;
  white-space: nowrap;
}
.kp-activity-legend-scale { display: inline-flex; align-items: center; gap: 3px; }
.kp-activity-swatch { display: inline-block; width: 10px; height: 10px; border-radius: 2.5px; }
.kp-activity-level-0 { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
.kp-activity-level-1 { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 26%, var(--dsw-alias-bg-layer-1) 74%); }
.kp-activity-level-2 { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 43%, var(--dsw-alias-bg-layer-1) 57%); }
.kp-activity-level-3 { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 61%, var(--dsw-alias-bg-layer-1) 39%); }
.kp-activity-level-4 { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 80%, var(--dsw-alias-bg-layer-1) 20%); }
.kp-activity-level-5 { background: var(--dsw-alias-brand-primary); }
.kp-activity-level-6 { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 83%, var(--dsw-alias-label-primary) 17%); }
.kp-activity-level-7 { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 66%, var(--dsw-alias-label-primary) 34%); }
.kp-activity-level-8 { background: color-mix(in srgb, var(--dsw-alias-brand-primary) 50%, var(--dsw-alias-label-primary) 50%); }
.kp-activity { display: flex; flex-direction: column; gap: 9px; min-width: 0; }
.kp-activity-scroll {
  margin: -4px -4px 0;
  padding: 5px 4px;
  overflow-x: auto;
  overflow-y: hidden;
  scrollbar-width: thin;
}
.kp-activity-frame {
  --kp-activity-gap: 3px;
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr);
  grid-template-rows: 16px auto;
  gap: 5px 8px;
  min-width: 760px;
}
.kp-activity-months {
  grid-column: 2;
  grid-row: 1;
  display: grid;
  grid-template-columns: repeat(var(--kp-activity-weeks), minmax(0, 1fr));
  column-gap: var(--kp-activity-gap);
  align-items: end;
  height: 16px;
}
.kp-activity-month {
  overflow: visible;
  color: var(--dsw-alias-label-secondary);
  font-size: 10.5px;
  line-height: 1.35;
  white-space: nowrap;
}
.kp-activity-weekdays {
  grid-column: 1;
  grid-row: 2;
  display: grid;
  grid-template-rows: repeat(7, minmax(0, 1fr));
  row-gap: var(--kp-activity-gap);
}
.kp-activity-weekday {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  color: var(--dsw-alias-label-secondary);
  font-size: 10px;
  line-height: 1;
  white-space: nowrap;
}
.kp-activity-grid {
  grid-column: 2;
  grid-row: 2;
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(7, auto);
  grid-auto-columns: minmax(0, 1fr);
  column-gap: var(--kp-activity-gap);
  row-gap: var(--kp-activity-gap);
  min-width: 0;
}
.kp-activity-cell {
  position: relative;
  display: block;
  width: 100%;
  aspect-ratio: 1;
  padding: 0;
  border: 0;
  border-radius: 3px;
  cursor: pointer;
  transition: transform 120ms ease, outline-color 120ms ease;
}
.kp-activity-cell.kp-activity-future { background: transparent; cursor: default; pointer-events: none; }
.kp-activity-cell-today { outline: 1.5px solid var(--dsw-alias-label-primary); outline-offset: 1.5px; }
@media (hover: hover) {
  .kp-activity-cell:not(.kp-activity-future):hover { z-index: 2; transform: scale(1.16); }
}
.kp-app .kp-activity-cell:focus-visible {
  z-index: 3;
  outline: 2px solid var(--dsw-alias-brand-primary);
  outline-offset: 2px;
}
.kp-activity-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  color: var(--dsw-alias-label-secondary);
  font-size: 11.5px;
  line-height: 1.6;
}
.kp-activity-note { min-width: 0; overflow-wrap: anywhere; }
.kp-activity-note-active { color: var(--dsw-alias-label-primary); font-weight: 550; font-variant-numeric: tabular-nums; }
.kp-activity-range { flex: none; white-space: nowrap; font-variant-numeric: tabular-nums; }

/* Page frames */
.kp-page { display: flex; flex-direction: column; gap: 18px; min-width: 0; }
.kp-page-head { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 14px 20px; }
.kp-page-heading { min-width: 0; }
.kp-section-title { font-size: 20px; line-height: 1.4; font-weight: 630; letter-spacing: 0.005em; }
.kp-section-sub { max-width: 650px; margin-top: 5px; font-size: 12.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.kp-page-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.kp-empty-card {
  padding: 24px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 22px;
  background: linear-gradient(135deg,
    color-mix(in srgb, var(--dsw-alias-brand-primary) 8%, var(--dsw-alias-bg-layer-1)),
    var(--dsw-alias-bg-layer-1) 58%);
  text-align: center;
}
.kp-empty-card .kp-empty {
  min-height: 330px;
  padding: 48px 24px;
  border-color: var(--dsw-alias-border-l2);
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 34%, transparent);
}
.kp-empty-card-small .kp-empty { min-height: 152px; padding: 28px 16px; }
.kp-template-note { margin-top: 14px; font-size: 11.5px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.kp-subhead { display: flex; align-items: center; justify-content: space-between; gap: 12px; min-width: 0; }
.kp-subhead-title { font-size: 15px; line-height: 1.5; font-weight: 630; }
.kp-subhead-count { font-size: 11.5px; color: var(--dsw-alias-label-secondary); white-space: nowrap; }

/* Timetable */
.kp-tt-layout { display: flex; flex-direction: column; gap: 16px; min-width: 0; }
.kp-tt-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px 16px; }
.kp-filter-group { display: flex; flex-wrap: wrap; gap: 5px; }
.kp-filter {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 34px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 11px;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  font-size: 13px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
}
.kp-filter:hover { color: var(--dsw-alias-label-primary); background: color-mix(in srgb, var(--dsw-alias-label-primary) 6%, transparent); }
.kp-filter-active {
  color: var(--dsw-alias-label-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 23%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, var(--dsw-alias-bg-layer-1));
}
.kp-filter-count {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 19px;
  padding: 0 5px;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
  font-size: 11.5px;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
}
.kp-filter-active .kp-filter-count {
  color: var(--kp-accent-ink);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, transparent);
  font-weight: 600;
}
.kp-tt-legend { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--dsw-alias-label-secondary); }
.kp-tt-card {
  overflow: hidden;
  padding-bottom: 6px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, var(--dsw-alias-border-l1));
  border-radius: 22px;
  background: linear-gradient(180deg,
    color-mix(in srgb, var(--dsw-alias-brand-primary) 4%, var(--dsw-alias-bg-layer-1)) 0%,
    var(--dsw-alias-bg-layer-1) 150px);
  box-shadow: 0 10px 30px color-mix(in srgb, var(--dsw-alias-label-primary) 4%, transparent);
}
.kp-timetable-scroll { overflow-x: auto; padding: 16px 9px 4px; }
.kp-tt-head-grid,
.kp-tt-body-grid {
  display: grid;
  grid-template-columns: 44px repeat(7, minmax(0, 1fr));
}
.kp-tt-head-grid { align-items: end; margin-bottom: 6px; }
.kp-tt-corner { display: flex; align-items: center; justify-content: center; padding-bottom: 15px; color: var(--dsw-alias-label-secondary); }
.kp-tt-dayhead {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 50px;
  border-radius: 12px 12px 0 0;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
}
.kp-tt-dayname { font-weight: 600; color: var(--dsw-alias-label-primary); }
.kp-tt-date { font-size: 12px; font-variant-numeric: tabular-nums; }
.kp-tt-today { color: var(--kp-accent-ink); }
.kp-tt-dayhead.kp-tt-today {
  background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1));
}
.kp-tt-today .kp-tt-dayname { color: var(--kp-accent-ink); }
.kp-tt-today-tag {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 7px;
  border-radius: 999px;
  color: var(--dsw-alias-label-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 21%, transparent);
  font-size: 10.5px;
  font-weight: 650;
  line-height: 1;
  white-space: nowrap;
}
.kp-tt-times { position: relative; }
.kp-tt-time {
  position: absolute;
  right: 8px;
  transform: translateY(-50%);
  font-size: 11px;
  line-height: 1;
  font-weight: 500;
  color: var(--dsw-alias-label-secondary);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.kp-tt-time:first-child { transform: translateY(-1px); }
.kp-tt-time:last-child { transform: translateY(calc(-100% + 1px)); }
.kp-tt-col {
  position: relative;
  min-width: 0;
  border-left: 1px solid var(--dsw-alias-border-l1);
  background-image:
    linear-gradient(to bottom, var(--dsw-alias-border-l1) 0, var(--dsw-alias-border-l1) 1px, transparent 1px),
    linear-gradient(to bottom, transparent calc(50% - 0.5px), color-mix(in srgb, var(--dsw-alias-border-l1) 55%, transparent) calc(50% - 0.5px), color-mix(in srgb, var(--dsw-alias-border-l1) 55%, transparent) calc(50% + 0.5px), transparent calc(50% + 0.5px));
  background-repeat: repeat;
}
.kp-tt-col:last-child { border-right: 1px solid var(--dsw-alias-border-l1); }
.kp-tt-col-today {
  background-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, var(--dsw-alias-bg-layer-1));
}
.kp-tt-event {
  --kp-event-ink: color-mix(in srgb, var(--kp-accent) 62%, var(--dsw-alias-label-primary));
  position: absolute;
  left: 2px;
  right: 2px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: hidden;
  padding: 5px 7px;
  border: 1px solid color-mix(in srgb, var(--kp-accent) 34%, transparent);
  border-left: 3px solid var(--kp-accent);
  border-radius: 12px;
  color: var(--dsw-alias-label-primary);
  background: linear-gradient(150deg,
    color-mix(in srgb, var(--kp-accent) 23%, var(--dsw-alias-bg-layer-1)) 0%,
    color-mix(in srgb, var(--kp-accent) 12%, var(--dsw-alias-bg-layer-1)) 100%);
  text-align: left;
  cursor: pointer;
  box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
  transition: transform 140ms ease, background 140ms ease, border-color 140ms ease, box-shadow 140ms ease;
}
.kp-tt-event::after {
  content: '';
  position: absolute;
  right: -20px;
  bottom: -32px;
  width: 96px;
  height: 96px;
  border-radius: 50%;
  background: radial-gradient(circle,
    color-mix(in srgb, var(--kp-accent) 30%, transparent) 0%,
    color-mix(in srgb, var(--kp-accent) 13%, transparent) 45%,
    transparent 72%);
  pointer-events: none;
}
.kp-tt-event > * { position: relative; z-index: 1; }
.kp-tt-event:hover {
  z-index: 2;
  transform: translateY(-1px);
  border-color: color-mix(in srgb, var(--kp-accent) 48%, transparent);
  background: linear-gradient(150deg,
    color-mix(in srgb, var(--kp-accent) 28%, var(--dsw-alias-bg-layer-1)) 0%,
    color-mix(in srgb, var(--kp-accent) 17%, var(--dsw-alias-bg-layer-1)) 100%);
  box-shadow: 0 6px 16px color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent);
}
.kp-tt-class {
  background: linear-gradient(150deg,
    color-mix(in srgb, var(--kp-accent) 28%, var(--dsw-alias-bg-layer-1)) 0%,
    color-mix(in srgb, var(--kp-accent) 16%, var(--dsw-alias-bg-layer-1)) 100%);
}
.kp-tt-event-title {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  font-size: 13.5px;
  line-height: 1.35;
  font-weight: 630;
  letter-spacing: 0.005em;
  overflow-wrap: anywhere;
}
.kp-tt-event-icon {
  display: inline-grid;
  place-items: center;
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 7px;
  color: var(--kp-event-ink);
  background: color-mix(in srgb, var(--kp-accent) 20%, transparent);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--kp-accent) 16%, transparent);
}
.kp-tt-event-icon svg { display: block; }
.kp-tt-event-name { min-width: 0; overflow-wrap: anywhere; }
.kp-tt-event-repeated .kp-tt-event-name { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.kp-tt-repeat-mark {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  margin-left: auto;
  color: var(--kp-event-ink);
}
.kp-tt-repeat-mark svg { display: block; }
.kp-tt-event-meta {
  display: flex;
  align-items: baseline;
  min-width: 0;
  overflow: hidden;
  padding-left: 25px;
  font-size: 11.25px;
  line-height: 1.35;
  color: color-mix(in srgb, var(--dsw-alias-label-primary) 66%, var(--dsw-alias-label-secondary));
  white-space: nowrap;
}
.kp-tt-event-time { flex: none; font-weight: 520; font-variant-numeric: tabular-nums; }
.kp-tt-event-location {
  min-width: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-weight: 400;
  text-overflow: ellipsis;
}
.kp-tt-event-repeat {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding-left: 25px;
  overflow: hidden;
  color: var(--kp-event-ink);
  font-size: 11px;
  line-height: 1.35;
  font-weight: 560;
  white-space: nowrap;
}
.kp-tt-event-repeat > span { overflow: hidden; text-overflow: ellipsis; }
.kp-tt-event-compact {
  gap: 0;
  justify-content: center;
  padding: 1px 7px;
}
.kp-tt-event-compact::after { display: none; }
.kp-tt-event-compact .kp-tt-event-icon { display: none; }
.kp-tt-event-compact .kp-tt-event-title {
  align-items: center;
  gap: 4px;
  font-size: 13px;
  line-height: 1.25;
  font-weight: 650;
}
.kp-tt-event-compact .kp-tt-event-title::before {
  content: '';
  flex: none;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--kp-accent);
}
.kp-tt-event-compact .kp-tt-event-meta { gap: 0; padding-left: 10px; font-size: 10.5px; line-height: 1.25; }
.kp-tt-event-compact .kp-tt-event-time { font-weight: 540; letter-spacing: 0.015em; }

/* Monthly plan */
.kp-plan-actions { gap: 10px; }
.kp-month-nav {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  height: 36px;
  padding: 2px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 11px;
  background: var(--dsw-alias-bg-layer-1);
}
.kp-month-current { min-width: 112px; padding: 0 6px; text-align: center; font-size: 12.5px; font-weight: 600; white-space: nowrap; }
.kp-month-today { margin: 0 3px 0 5px; padding: 4px 6px; }
.kp-plan-summary {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 18px 28px;
  padding: 24px 28px;
  overflow: hidden;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-brand-primary) 17%, var(--dsw-alias-border-l1));
  border-radius: 21px;
  background: linear-gradient(135deg,
    color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, var(--dsw-alias-bg-layer-1)),
    var(--dsw-alias-bg-layer-1) 60%);
}
.kp-plan-summary-copy { flex: 1 1 290px; min-width: 0; }
.kp-plan-summary-title { margin-top: 6px; font-size: 24px; line-height: 1.35; font-weight: 640; letter-spacing: -0.01em; }
.kp-plan-summary-text { max-width: 420px; margin-top: 7px; font-size: 12px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.kp-plan-summary-main { display: flex; flex-wrap: wrap; align-items: center; gap: 22px; }
.kp-plan-metrics { display: flex; flex-wrap: wrap; gap: 24px; }
.kp-plan-metric { display: flex; flex-direction: column; gap: 4px; min-width: 66px; }
.kp-plan-metric-label { font-size: 11px; color: var(--dsw-alias-label-secondary); }
.kp-plan-metric-value { display: flex; align-items: baseline; gap: 2px; }
.kp-plan-metric-value strong { font-size: 26px; line-height: 1.15; font-weight: 640; letter-spacing: -0.03em; font-variant-numeric: tabular-nums; }
.kp-plan-metric-value span { font-size: 12px; font-weight: 550; color: var(--dsw-alias-label-secondary); }
.kp-goals-section { display: flex; flex-direction: column; gap: 12px; }
.kp-goal-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; }
.kp-goal-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
  padding: 20px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-top: 3px solid var(--kp-accent);
  border-radius: 16px;
  background: color-mix(in srgb, var(--kp-accent) 4%, var(--dsw-alias-bg-layer-1));
}
.kp-goal-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.kp-goal-actions { display: flex; flex: none; align-items: center; gap: 1px; }
.kp-goal-card > .kp-bar { flex: none; width: 100%; }
.kp-goal-note { min-height: 42px; font-size: 12.5px; line-height: 1.65; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.kp-goal-note-empty { color: var(--dsw-alias-label-secondary); }
.kp-goal-numbers { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 10px; }
.kp-goal-percent { display: flex; align-items: baseline; gap: 2px; }
.kp-goal-percent strong { font-size: 32px; line-height: 1.05; font-weight: 650; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.kp-goal-percent span { font-size: 13px; font-weight: 550; color: var(--dsw-alias-label-secondary); }
.kp-goal-hours { font-size: 12px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.kp-goal-foot { display: flex; align-items: center; justify-content: flex-end; min-height: 18px; }
.kp-plan-empty .kp-empty { min-height: 300px; }

/* Progress */
.kp-stat-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; }
.kp-stat-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  overflow: hidden;
  padding: 18px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 17px;
  background: var(--dsw-alias-bg-layer-1);
}
.kp-stat-accent {
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 20%, var(--dsw-alias-border-l1));
  background: linear-gradient(135deg,
    color-mix(in srgb, var(--dsw-alias-brand-primary) 15%, var(--dsw-alias-bg-layer-1)),
    var(--dsw-alias-bg-layer-1) 84%);
}
.kp-stat-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.kp-stat-label { font-size: 12px; font-weight: 550; color: var(--dsw-alias-label-secondary); }
.kp-stat-icon {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  flex: none;
  border-radius: 9px;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 10%, transparent);
}
.kp-stat-value { display: flex; align-items: baseline; gap: 4px; }
.kp-stat-value strong { font-size: 32px; line-height: 1.05; font-weight: 650; letter-spacing: -0.04em; font-variant-numeric: tabular-nums; }
.kp-stat-unit { font-size: 12px; font-weight: 550; color: var(--dsw-alias-label-secondary); }
.kp-stat-sub { min-height: 17px; font-size: 11.5px; line-height: 1.55; color: var(--dsw-alias-label-secondary); }
.kp-subjects-section { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.kp-subject-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
.kp-subject-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  padding: 18px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 16px;
  background: color-mix(in srgb, var(--kp-accent) 5%, var(--dsw-alias-bg-layer-1));
}
.kp-subject-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.kp-subject-name { display: flex; align-items: center; gap: 7px; min-width: 0; font-size: 13px; font-weight: 620; }
.kp-subject-total { display: flex; flex-wrap: wrap; align-items: baseline; gap: 3px; }
.kp-subject-total strong { font-size: 29px; line-height: 1.1; font-weight: 650; letter-spacing: -0.035em; font-variant-numeric: tabular-nums; }
.kp-subject-unit { font-size: 13px; color: var(--dsw-alias-label-secondary); }
.kp-subject-caption { margin-left: 4px; font-size: 11px; color: var(--dsw-alias-label-secondary); }
.kp-subject-month { display: flex; align-items: center; gap: 6px; min-height: 18px; font-size: 11.5px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.kp-subject-bar-row { display: flex; align-items: center; gap: 9px; margin-top: auto; padding-top: 2px; }
.kp-subject-percent { min-width: 32px; text-align: right; font-size: 10.5px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.kp-subject-bar-placeholder {
  height: 7px;
  margin-top: auto;
  overflow: hidden;
  border-radius: 999px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
}
.kp-subject-bar-placeholder span {
  display: block;
  width: 22%;
  height: 100%;
  border-radius: inherit;
  background: color-mix(in srgb, var(--kp-accent) 26%, transparent);
}
.kp-trend { display: flex; align-items: stretch; gap: 6px; height: 188px; padding-top: 6px; overflow: hidden; }
.kp-trend-col { display: flex; flex: 1; flex-direction: column; align-items: center; gap: 7px; min-width: 0; }
.kp-trend-track {
  display: flex;
  align-items: flex-end;
  width: 100%;
  max-width: 26px;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  border-radius: 6px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 4.5%, transparent);
}
.kp-trend-fill {
  width: 100%;
  min-height: 2px;
  border-radius: 5px 5px 2px 2px;
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 55%, var(--dsw-alias-bg-layer-1));
  transition: height 320ms ease;
}
.kp-trend-today .kp-trend-fill { background: var(--dsw-alias-brand-primary); }
.kp-trend-zero { background: color-mix(in srgb, var(--dsw-alias-label-primary) 12%, transparent) !important; }
.kp-trend-label { height: 16px; overflow: hidden; font-size: 10.5px; line-height: 16px; color: var(--dsw-alias-label-secondary); white-space: nowrap; font-variant-numeric: tabular-nums; }
.kp-trend-today .kp-trend-label { color: var(--kp-accent-ink); font-weight: 600; }
.kp-log-groups { display: flex; flex-direction: column; gap: 18px; }
.kp-log-group { display: flex; flex-direction: column; gap: 2px; min-width: 0; }
.kp-log-date { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; margin-bottom: 4px; padding-bottom: 8px; border-bottom: 1px solid var(--dsw-alias-border-l1); }
.kp-log-date-main { font-size: 12px; font-weight: 600; }
.kp-log-date-total { font-size: 11px; color: var(--dsw-alias-label-secondary); font-variant-numeric: tabular-nums; }
.kp-log-row { display: flex; align-items: center; gap: 10px; min-width: 0; padding: 8px 5px 8px 2px; border-radius: 9px; }
.kp-log-row:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 3.5%, transparent); }
.kp-log-dot { width: 7px; height: 7px; flex: none; margin-left: 5px; border-radius: 50%; background: var(--kp-accent); }
.kp-log-main { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 5px 10px; min-width: 0; }
.kp-log-title { min-width: 0; font-size: 12.5px; overflow-wrap: anywhere; }
.kp-log-duration { flex: none; margin-left: auto; font-size: 12px; font-weight: 600; color: var(--dsw-alias-label-primary); white-space: nowrap; font-variant-numeric: tabular-nums; }
.kp-log-delete { opacity: 0.48; }
.kp-log-row:hover .kp-log-delete, .kp-log-delete:focus-visible { opacity: 1; }
.kp-load-more { display: flex; justify-content: center; margin-top: 8px; }
.kp-all-shown { margin-top: 8px; text-align: center; font-size: 11px; color: var(--dsw-alias-label-secondary); }

/* Forms and modals */
.kp-modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: color-mix(in srgb, var(--dsw-alias-bg-base) 68%, transparent);
  backdrop-filter: blur(4px);
  animation: kp-fade 150ms ease both;
}
.kp-modal {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-height: calc(100vh - 40px);
  overflow: hidden;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 20px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-overlay);
  box-shadow: 0 24px 70px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
  animation: kp-pop 180ms ease both;
}
.kp-modal-head {
  display: flex;
  flex: none;
  align-items: flex-start;
  gap: 12px;
  padding: 20px 22px 16px;
  border-bottom: 1px solid var(--dsw-alias-border-l1);
}
.kp-modal-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  flex: none;
  margin-top: 1px;
  border-radius: 11px;
  color: var(--dsw-alias-brand-primary);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 11%, transparent);
}
.kp-modal-heading { flex: 1; min-width: 0; }
.kp-modal-title { font-size: 17px; line-height: 1.4; font-weight: 650; letter-spacing: -0.005em; }
.kp-modal-subtitle { margin-top: 4px; font-size: 12px; line-height: 1.6; color: var(--dsw-alias-label-secondary); }
.kp-modal-close { margin: -3px -5px 0 0; }
.kp-modal-body { flex: 1; min-height: 0; overflow-y: auto; padding: 20px 22px 22px; }
.kp-form { display: flex; flex-direction: column; gap: 16px; }
.kp-form-grid { display: grid; gap: 14px; min-width: 0; }
.kp-form-grid-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.kp-field { display: flex; flex-direction: column; gap: 7px; min-width: 0; }
.kp-field-label { display: flex; align-items: center; gap: 6px; font-size: 12px; line-height: 1.5; font-weight: 600; color: var(--dsw-alias-label-primary); }
.kp-optional { margin-left: 1px; font-size: 11px; font-weight: 400; color: var(--dsw-alias-label-secondary); }
.kp-field-hint { font-size: 12px; line-height: 1.6; font-weight: 400; color: var(--dsw-alias-label-secondary); }
.kp-field-hint-standalone { margin-top: -8px; }
.kp-input {
  width: 100%;
  min-height: 38px;
  padding: 8px 11px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 10px;
  outline: none;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
  font: inherit;
  font-size: 13px;
  line-height: 1.5;
  transition: border-color 140ms ease, box-shadow 140ms ease;
}
.kp-input::placeholder { color: var(--dsw-alias-label-secondary); opacity: 0.82; }
.kp-input:hover:not(:disabled) { border-color: color-mix(in srgb, var(--dsw-alias-border-l2) 68%, var(--dsw-alias-label-secondary)); }
.kp-input:focus {
  border-color: var(--dsw-alias-brand-primary);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--dsw-alias-brand-primary) 16%, transparent);
}
.kp-input:disabled { opacity: 0.64; cursor: not-allowed; background: color-mix(in srgb, var(--dsw-alias-label-primary) 4%, var(--dsw-alias-bg-base)); }
.kp-textarea { min-height: 76px; resize: vertical; line-height: 1.65; }
.kp-select-wrap { position: relative; display: block; min-width: 0; }
.kp-select {
  padding-right: 32px;
  cursor: pointer;
  text-overflow: ellipsis;
  appearance: none;
  -webkit-appearance: none;
  -moz-appearance: none;
  background-image: none;
}
.kp-select::-ms-expand { display: none; }
.kp-select:disabled { cursor: not-allowed; }
.kp-select-arrow { position: absolute; right: 11px; top: 50%; transform: translateY(-50%) rotate(90deg); color: var(--dsw-alias-label-secondary); pointer-events: none; }
.kp-seg {
  display: inline-flex;
  width: fit-content;
  max-width: 100%;
  gap: 3px;
  padding: 3px;
  border-radius: 11px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 5%, transparent);
}
.kp-seg-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 31px;
  padding: 0 12px;
  border: 1px solid transparent;
  border-radius: 8px;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}
.kp-seg-btn:hover { color: var(--dsw-alias-label-primary); }
.kp-seg-active {
  color: var(--dsw-alias-label-primary);
  border-color: var(--dsw-alias-border-l1);
  background: var(--dsw-alias-bg-layer-1);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent);
}
.kp-repeat-seg { width: 100%; }
.kp-repeat-seg .kp-seg-btn { flex: 1; justify-content: center; }
.kp-repeat-panel {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsw-alias-label-primary) 2.5%, var(--dsw-alias-bg-base));
}
.kp-repeat-panel .kp-field { gap: 6px; }
.kp-repeat-custom { display: flex; flex-direction: column; gap: 9px; }
.kp-repeat-days { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 6px; }
.kp-day-toggle {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 0;
  height: 36px;
  padding: 0 3px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 9px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-1);
  font: inherit;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background 140ms ease, color 140ms ease, border-color 140ms ease;
}
.kp-day-toggle:hover {
  color: var(--dsw-alias-label-primary);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 28%, var(--dsw-alias-border-l2));
}
.kp-day-active {
  color: var(--kp-accent-ink);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 36%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 14%, var(--dsw-alias-bg-layer-1));
  font-weight: 650;
}
.kp-repeat-presets { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
.kp-repeat-preset-label { margin-right: 2px; font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.kp-repeat-summary { display: flex; flex-direction: column; gap: 3px; font-size: 11.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.kp-repeat-summary p { margin: 0; }
.kp-repeat-summary-empty { color: var(--dsw-alias-label-primary); font-weight: 550; }
.kp-quick-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 2px; }
.kp-chip {
  height: 30px;
  padding: 0 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 999px;
  color: var(--dsw-alias-label-secondary);
  background: var(--dsw-alias-bg-layer-1);
  font-size: 11px;
  white-space: nowrap;
  cursor: pointer;
}
.kp-chip:hover { color: var(--dsw-alias-label-primary); }
.kp-chip-active {
  color: var(--kp-accent-ink);
  border-color: color-mix(in srgb, var(--dsw-alias-brand-primary) 30%, transparent);
  background: color-mix(in srgb, var(--dsw-alias-brand-primary) 12%, transparent);
  font-weight: 600;
}
.kp-form-error {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 9px 11px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 24%, transparent);
  border-radius: 9px;
  color: var(--dsw-alias-state-error-primary);
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 9%, transparent);
  font-size: 12px;
  line-height: 1.55;
}
.kp-form-error svg { margin-top: 2px; }
.kp-inline-confirm {
  display: flex;
  flex-direction: column;
  gap: 7px;
  padding: 11px 12px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 25%, transparent);
  border-radius: 10px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, var(--dsw-alias-bg-layer-1));
}
.kp-inline-confirm-title { font-size: 12.5px; line-height: 1.55; font-weight: 600; color: var(--dsw-alias-label-primary); overflow-wrap: anywhere; }
.kp-inline-confirm-text { font-size: 11.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.kp-inline-confirm-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.kp-log-confirm { margin: 0 4px 8px 18px; }
.kp-form-actions { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 10px; padding-top: 4px; }
.kp-form-actions-right { display: flex; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; margin-left: auto; }
.kp-settings-body { display: flex; flex-direction: column; gap: 22px; }
.kp-settings-form { display: flex; flex-direction: column; gap: 14px; }
.kp-settings-heading { font-size: 13px; line-height: 1.5; font-weight: 650; letter-spacing: 0.01em; }
.kp-settings-section { display: flex; flex-direction: column; gap: 10px; padding-top: 20px; border-top: 1px solid var(--dsw-alias-border-l1); }
.kp-settings-hint { font-size: 12.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.kp-settings-actions { padding-top: 0; }
.kp-manage-subjects { display: flex; flex-direction: column; gap: 5px; }
.kp-manage-subject {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
  padding: 8px 10px;
  border: 1px solid var(--dsw-alias-border-l1);
  border-radius: 10px;
  background: color-mix(in srgb, var(--kp-accent) 4%, var(--dsw-alias-bg-base));
}
.kp-manage-subject-info { display: flex; flex: 1; flex-wrap: wrap; align-items: center; gap: 3px 9px; min-width: 0; }
.kp-manage-subject-name { font-size: 12px; font-weight: 600; }
.kp-manage-subject-usage { font-size: 11.5px; color: var(--dsw-alias-label-secondary); }
.kp-add-subject { display: flex; align-items: center; gap: 8px; margin-top: 2px; }
.kp-add-subject .kp-input { flex: 1; min-width: 0; }
.kp-add-subject .kp-btn { flex: none; }
.kp-danger-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  border: 1px solid color-mix(in srgb, var(--dsw-alias-state-error-primary) 28%, transparent);
  border-radius: 12px;
  background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 6%, transparent);
}
.kp-danger-title { font-size: 12.5px; font-weight: 650; color: var(--dsw-alias-state-error-primary); }
.kp-danger-text { font-size: 12px; line-height: 1.65; }
.kp-danger-actions { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; margin-top: 4px; }
.kp-toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 3000;
  display: flex;
  align-items: center;
  gap: 8px;
  max-width: min(520px, calc(100vw - 28px));
  padding: 10px 11px 10px 13px;
  border: 1px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-overlay);
  box-shadow: 0 12px 36px color-mix(in srgb, var(--dsw-alias-label-primary) 18%, transparent);
  font-size: 12.5px;
  line-height: 1.5;
  animation: kp-toast-in 190ms ease both;
}
.kp-toast-success > svg { color: var(--dsw-alias-state-success-primary); }
.kp-toast-error > svg { color: var(--dsw-alias-state-error-primary); }
.kp-toast-text { min-width: 0; overflow-wrap: anywhere; }
.kp-toast-close {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  padding: 0;
  border: 0;
  border-radius: 7px;
  color: var(--dsw-alias-label-secondary);
  background: transparent;
  cursor: pointer;
}
.kp-toast-close:hover { background: color-mix(in srgb, var(--dsw-alias-label-primary) 7%, transparent); }
.kp-boot { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; min-height: 56vh; padding: 30px 16px; text-align: center; color: var(--dsw-alias-label-secondary); }
.kp-boot h2 { margin-top: 4px; font-size: 18px; font-weight: 650; color: var(--dsw-alias-label-primary); }
.kp-boot-text { max-width: 420px; font-size: 12.5px; line-height: 1.65; color: var(--dsw-alias-label-secondary); }
.kp-boot-detail { font-size: 11.5px; line-height: 1.6; color: var(--dsw-alias-state-error-primary); }
.kp-boot-icon { display: grid; place-items: center; width: 56px; height: 56px; border-radius: 16px; color: var(--dsw-alias-state-error-primary); background: color-mix(in srgb, var(--dsw-alias-state-error-primary) 10%, transparent); }
.kp-boot .kp-btn { margin-top: 8px; }

@keyframes kp-spin { to { transform: rotate(360deg); } }
@keyframes kp-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.35; } }
@keyframes kp-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes kp-pop { from { opacity: 0; transform: translateY(8px) scale(0.985); } to { opacity: 1; transform: none; } }
@keyframes kp-toast-in { from { opacity: 0; transform: translate(-50%, 9px); } to { opacity: 1; transform: translate(-50%, 0); } }

@media (max-width: 1020px) {
  .kp-hero { grid-template-columns: 1fr; gap: 20px; padding: 26px; }
  .kp-grid { grid-template-columns: 1fr; }
  .kp-stat-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .kp-goal-grid { grid-template-columns: 1fr; }
}
@media (max-width: 760px) {
  .kp-top-inner { padding-top: 18px; }
  .kp-content { padding-top: 22px; }
  .kp-brand-sub { display: none; }
  .kp-save-state { display: none; }
  .kp-back-btn { width: 34px; padding: 0; }
  .kp-back-btn span { display: none; }
  .kp-hero { padding: 22px 20px; border-radius: 20px; }
  .kp-hero-focus { padding: 16px; }
  .kp-panel { padding: 17px; border-radius: 16px; }
  .kp-plan-summary { padding: 20px; }
  .kp-goal-card { padding: 18px; }
  .kp-modal-head { padding: 18px 18px 14px; }
  .kp-modal-body { padding: 18px; }
}
@media (max-width: 560px) {
  .kp-stat-grid { gap: 10px; }
  .kp-stat-card { padding: 14px; }
  .kp-stat-value strong { font-size: 27px; }
  .kp-form-grid-2 { grid-template-columns: 1fr; }
  .kp-repeat-days { gap: 4px; }
  .kp-day-toggle { height: 34px; padding: 0 1px; font-size: 11px; }
  .kp-plan-metrics { gap: 16px; }
  .kp-plan-summary-main { gap: 16px; }
  .kp-hero-actions .kp-btn { flex-basis: 100%; }
  .kp-section-title { font-size: 19px; }
  .kp-page-actions { width: 100%; justify-content: flex-start; }
  .kp-plan-actions { justify-content: space-between; }
  .kp-modal-backdrop { align-items: flex-end; padding: 10px; }
  .kp-modal { max-height: calc(100vh - 20px); border-radius: 18px; }
  .kp-settings-body { gap: 18px; }
  .kp-trend { gap: 3px; height: 164px; }
  .kp-log-main { gap: 5px 7px; }
  .kp-add-subject { align-items: stretch; flex-direction: column; }
  .kp-add-subject .kp-btn { width: 100%; }
  .kp-tt-legend { display: none; }
  .kp-week-chart { gap: 4px; }
}
@media (prefers-reduced-motion: reduce) {
  .kp-app *, .kp-app *::before, .kp-app *::after {
    animation-duration: 0.001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.001ms !important;
    scroll-behavior: auto !important;
  }
  .kp-app .kp-spinner { animation-duration: 1.2s !important; animation-iteration-count: infinite !important; }
}
`;

    return {
      inject: ['slots', 'locale', 'layout'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, MESSAGES), 'kaoyan-plan: locale');
        const t = ctx.locale.bind(NS);
        ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main', key: PANEL_ID, locale: NS,
          inject: () => ({
            getLocaleId: () => ctx.locale.getSnapshot().active,
            onBack: () => ctx.layout.selectPanel(null),
          }),
        }, KaoyanPage));
        ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist', id: PANEL_ID, order: 5, locale: NS,
          label: () => t('panel'),
        }, KaoyanNavIcon));
      },
      // Pure helpers exposed for the Node test suite; DSH only consumes inject/apply.
      activity: { ACTIVITY_WEEKS, ACTIVITY_LEVELS, activityLevel, buildActivityCalendar, activityMonthLabels },
      timetable: { TIMETABLE_HOUR_HEIGHT, timetableRange },
    };
  },
});
