import type {
  CalculatedShift,
  ExtraPost,
  ExtraShift,
  FinancialSummary,
  IntersticioRange,
  PostSummary,
  ScaleType,
  ShiftOverride,
  UserSettings,
} from '../types';

const MONTHS_PT_SHORT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

const WEEKDAYS_PT_SHORT = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];

export const SCALE_PRESETS: Record<
  Exclude<ScaleType, ''>,
  { label: string; workHours: number; offHours: number; description: string }
> = {
  '24x72': {
    label: '24h × 72h',
    workHours: 24,
    offHours: 72,
    description: '1 dia de plantão a cada 4 dias (ciclo 96h)',
  },
  '48x144': {
    label: '48h × 144h',
    workHours: 48,
    offHours: 144,
    description: '2 dias consecutivos a cada 8 dias (ciclo 192h)',
  },
  '12x36': {
    label: '12h × 36h',
    workHours: 12,
    offHours: 36,
    description: 'Dia sim, dia não (ciclo 48h)',
  },
  '12x60': {
    label: '12h × 60h',
    workHours: 12,
    offHours: 60,
    description: '1 plantão a cada 3 dias (ciclo 72h)',
  },
  '24x48': {
    label: '24h × 48h',
    workHours: 24,
    offHours: 48,
    description: '1 plantão a cada 3 dias (ciclo 72h)',
  },
  custom: {
    label: 'Personalizada',
    workHours: 24,
    offHours: 72,
    description: 'Defina horas de serviço e folga manualmente',
  },
};

export function parseDateUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, (m || 1) - 1, d || 1, 12, 0, 0));
}

export function formatDateUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysUTC(dateStr: string, days: number): string {
  const dt = parseDateUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return formatDateUTC(dt);
}

export function diffDaysUTC(startStr: string, endStr: string): number {
  const a = parseDateUTC(startStr).getTime();
  const b = parseDateUTC(endStr).getTime();
  return Math.round((b - a) / 86400000);
}

export function getTodayLocalDateStr(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDateBR(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateShortBR(dateStr: string): string {
  if (!dateStr || dateStr.length < 10) return dateStr;
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

export function getWeekdayShortBR(dateStr: string): string {
  const dt = parseDateUTC(dateStr);
  return WEEKDAYS_PT_SHORT[dt.getUTCDay()] || '';
}

export function formatCurrencyBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatHoursBR(hours: number): string {
  const rounded = Math.round(hours * 100) / 100;
  return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1).replace('.', ',')}h`;
}

/**
 * Computes the inclusive payroll cycle (interstício) that contains `referenceDateStr`.
 * If startDay = 21 and referenceDate = 2026-12-14 -> 2026-11-21 .. 2026-12-20.
 * If startDay = 21 and referenceDate = 2026-12-21 -> 2026-12-21 .. 2027-01-20.
 * If startDay = 1 -> full calendar month 01 .. lastDay.
 */
export function getIntersticioForDate(
  referenceDateStr: string,
  startDay: number,
): IntersticioRange {
  const clampedStartDay = Math.max(1, Math.min(28, Math.floor(startDay || 1)));
  const ref = parseDateUTC(referenceDateStr);
  const y = ref.getUTCFullYear();
  const m = ref.getUTCMonth();
  const d = ref.getUTCDate();

  let startYear = y;
  let startMonth = m;

  if (d < clampedStartDay) {
    startMonth -= 1;
    if (startMonth < 0) {
      startMonth = 11;
      startYear -= 1;
    }
  }

  const startDt = new Date(Date.UTC(startYear, startMonth, clampedStartDay, 12, 0, 0));
  let endDt: Date;

  if (clampedStartDay === 1) {
    endDt = new Date(Date.UTC(startYear, startMonth + 1, 0, 12, 0, 0));
  } else {
    let endYear = startYear;
    let endMonth = startMonth + 1;
    if (endMonth > 11) {
      endMonth = 0;
      endYear += 1;
    }
    endDt = new Date(Date.UTC(endYear, endMonth, clampedStartDay - 1, 12, 0, 0));
  }

  const startDate = formatDateUTC(startDt);
  const endDate = formatDateUTC(endDt);

  const startLabel = `${String(startDt.getUTCDate()).padStart(2, '0')} ${MONTHS_PT_SHORT[startDt.getUTCMonth()]}`;
  const endLabel = `${String(endDt.getUTCDate()).padStart(2, '0')} ${MONTHS_PT_SHORT[endDt.getUTCMonth()]} ${endDt.getUTCFullYear()}`;
  const label =
    startDt.getUTCFullYear() !== endDt.getUTCFullYear()
      ? `${startLabel} ${startDt.getUTCFullYear()} – ${endLabel}`
      : `${startLabel} – ${endLabel}`;

  const shortLabel = `${formatDateShortBR(startDate)} – ${formatDateShortBR(endDate)}`;

  return {
    startDate,
    endDate,
    label,
    shortLabel,
    referenceYear: endDt.getUTCFullYear(),
    referenceMonth: endDt.getUTCMonth(),
  };
}

export function shiftIntersticio(
  current: IntersticioRange,
  deltaMonths: number,
  startDay: number,
): IntersticioRange {
  const startDt = parseDateUTC(current.startDate);
  const target = new Date(
    Date.UTC(
      startDt.getUTCFullYear(),
      startDt.getUTCMonth() + deltaMonths,
      Math.max(1, Math.min(28, Math.floor(startDay || 1))),
      12,
      0,
      0,
    ),
  );
  return getIntersticioForDate(formatDateUTC(target), startDay);
}

export function listDatesInRange(startDate: string, endDate: string): string[] {
  const result: string[] = [];
  const total = diffDaysUTC(startDate, endDate);
  for (let i = 0; i <= total; i++) {
    result.push(addDaysUTC(startDate, i));
  }
  return result;
}

/**
 * Generates automated regular shifts within [startDate, endDate] inclusive,
 * combining anchor-based cyclic math with manual overrides.
 */
export function generateRegularShiftsForRange(
  startDate: string,
  endDate: string,
  settings: UserSettings,
  overrides: Record<string, ShiftOverride>,
): CalculatedShift[] {
  const workHours = Number(settings.workHours) || 0;
  const offHours = Math.max(0, Number(settings.offHours) || 0);
  const autoShiftMap = new Map<string, CalculatedShift>();

  const hasAutomatedScale = Boolean(settings.anchorDate && workHours > 0);
  const coveredDaySpan = Math.max(1, Math.ceil((workHours || 24) / 24));

  if (hasAutomatedScale) {
    const cycleHours = workHours + offHours;
    const cycleDays = Math.max(1, cycleHours / 24);

    // Walk slightly before startDate in case a multi-day shift (e.g. 48h) started the day prior
    const lookbackStart = addDaysUTC(startDate, -coveredDaySpan);
    const diffFromAnchor = diffDaysUTC(settings.anchorDate, lookbackStart);
    const firstStep = Math.floor(diffFromAnchor / cycleDays);
    const endDiff = diffDaysUTC(settings.anchorDate, endDate);

    for (let step = firstStep; step * cycleDays <= endDiff + 1; step++) {
      const dayOffset = Math.round(step * cycleDays);
      const shiftDate = addDaysUTC(settings.anchorDate, dayOffset);

      if (shiftDate < startDate || shiftDate > endDate) {
        continue;
      }

      const coveredDates: string[] = [];
      for (let d = 0; d < coveredDaySpan; d++) {
        coveredDates.push(addDaysUTC(shiftDate, d));
      }

      const override = overrides[shiftDate];
      const kind = override ? override.kind : 'previsto';
      const countsForPay = kind !== 'permuta_saida' && kind !== 'afastamento';
      const hasNightAllowance = override
        ? override.hasNightAllowance && countsForPay
        : settings.nightAllowancePerShift > 0 && countsForPay;
      const shiftValue =
        override && override.customShiftValue > 0
          ? override.customShiftValue
          : settings.perShiftValue;

      autoShiftMap.set(shiftDate, {
        date: shiftDate,
        coveredDates,
        startTime: settings.shiftStartTime || '07:00',
        durationHours: workHours,
        isAutoGenerated: true,
        kind,
        countsForPay,
        hasNightAllowance,
        shiftValue,
        postName: settings.defaultShiftPost || 'Plantão Ordinário',
        notes: override?.notes || '',
      });
    }
  }

  // Add manual permuta_entrada / confirmado shifts on dates outside auto cycle
  for (const [dateKey, override] of Object.entries(overrides)) {
    if (dateKey < startDate || dateKey > endDate) continue;
    if (autoShiftMap.has(dateKey)) continue;
    if (override.kind === 'permuta_entrada' || override.kind === 'confirmado') {
      const coveredDates: string[] = [];
      for (let d = 0; d < coveredDaySpan; d++) {
        coveredDates.push(addDaysUTC(dateKey, d));
      }
      const shiftValue =
        override.customShiftValue > 0 ? override.customShiftValue : settings.perShiftValue;
      autoShiftMap.set(dateKey, {
        date: dateKey,
        coveredDates,
        startTime: settings.shiftStartTime || '07:00',
        durationHours: workHours,
        isAutoGenerated: false,
        kind: override.kind,
        countsForPay: true,
        hasNightAllowance: override.hasNightAllowance,
        shiftValue,
        postName: settings.defaultShiftPost || 'Plantão Ordinário',
        notes: override.notes || '',
      });
    }
  }

  return Array.from(autoShiftMap.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getEffectiveExtraRate(
  extra: ExtraShift,
  post: ExtraPost | undefined,
  settings: UserSettings,
): number {
  if (extra.hourlyRateOverride > 0) return extra.hourlyRateOverride;
  if (post && post.customHourlyRate > 0) return post.customHourlyRate;
  return settings.extraHourlyRate;
}

export function computeFinancialSummary(
  shifts: CalculatedShift[],
  extras: ExtraShift[],
  posts: ExtraPost[],
  settings: UserSettings,
): FinancialSummary {
  const activeShifts = shifts.filter((s) => s.countsForPay);
  const totalActiveShifts = activeShifts.length;
  const nightShiftsCount = activeShifts.filter((s) => s.hasNightAllowance).length;

  const baseSalaryAmount = settings.compensationMode === 'salary' ? settings.baseSalary : 0;
  const shiftsPayAmount =
    settings.compensationMode === 'per_shift'
      ? activeShifts.reduce((acc, s) => acc + s.shiftValue, 0)
      : 0;
  const nightAllowanceAmount = nightShiftsCount * settings.nightAllowancePerShift;
  const regularDutyTotal = baseSalaryAmount + shiftsPayAmount + nightAllowanceAmount;

  const postMap = new Map<string, ExtraPost>();
  posts.forEach((p) => postMap.set(p.id, p));

  const nonCancelledExtras = extras.filter((e) => e.status !== 'cancelado');

  let intendedExtrasCount = 0;
  let realizedExtrasCount = 0;
  let totalIntendedHours = 0;
  let totalRealizedHours = 0;
  let totalPendingHours = 0;
  let realizedExtraPay = 0;
  let pendingExtraPay = 0;

  const summaryByPost = new Map<string, PostSummary>();
  for (const post of posts) {
    summaryByPost.set(post.id, {
      postId: post.id,
      postName: post.name,
      color: post.color,
      targetCountPerCycle: post.targetCountPerCycle,
      totalActivities: 0,
      intendedCount: 0,
      realizedCount: 0,
      intendedHours: 0,
      realizedHours: 0,
      pendingHours: 0,
      realizedAmount: 0,
      pendingAmount: 0,
      projectedAmount: 0,
      dates: [],
    });
  }

  for (const extra of nonCancelledExtras) {
    const post = postMap.get(extra.postId);
    const rate = getEffectiveExtraRate(extra, post, settings);
    const intendedH = Math.max(0, extra.intendedHours);
    const actualH = extra.status === 'efetivado' ? Math.max(0, extra.actualHours) : 0;

    totalIntendedHours += intendedH;

    if (!summaryByPost.has(extra.postId)) {
      summaryByPost.set(extra.postId, {
        postId: extra.postId,
        postName: extra.postName,
        color: post?.color || 'slate',
        targetCountPerCycle: post?.targetCountPerCycle || 0,
        totalActivities: 0,
        intendedCount: 0,
        realizedCount: 0,
        intendedHours: 0,
        realizedHours: 0,
        pendingHours: 0,
        realizedAmount: 0,
        pendingAmount: 0,
        projectedAmount: 0,
        dates: [],
      });
    }

    const ps = summaryByPost.get(extra.postId)!;
    ps.totalActivities += 1;
    ps.intendedHours += intendedH;
    ps.dates.push(extra.date);

    if (extra.status === 'efetivado') {
      realizedExtrasCount += 1;
      totalRealizedHours += actualH;
      const amt = actualH * rate;
      realizedExtraPay += amt;

      ps.realizedCount += 1;
      ps.realizedHours += actualH;
      ps.realizedAmount += amt;
    } else {
      intendedExtrasCount += 1;
      totalPendingHours += intendedH;
      const amt = intendedH * rate;
      pendingExtraPay += amt;

      ps.intendedCount += 1;
      ps.pendingHours += intendedH;
      ps.pendingAmount += amt;
    }
    ps.projectedAmount = ps.realizedAmount + ps.pendingAmount;
  }

  const byPost = Array.from(summaryByPost.values())
    .map((p) => ({
      ...p,
      dates: [...p.dates].sort(),
    }))
    .sort((a, b) => b.realizedHours - a.realizedHours || b.intendedHours - a.intendedHours);

  const projectedExtraPay = realizedExtraPay + pendingExtraPay;

  return {
    totalActiveShifts,
    nightShiftsCount,
    baseSalaryAmount,
    shiftsPayAmount,
    nightAllowanceAmount,
    regularDutyTotal,
    extrasCount: nonCancelledExtras.length,
    intendedExtrasCount,
    realizedExtrasCount,
    totalIntendedHours,
    totalRealizedHours,
    totalPendingHours,
    realizedExtraPay,
    pendingExtraPay,
    projectedExtraPay,
    realizedGrandTotal: regularDutyTotal + realizedExtraPay,
    projectedGrandTotal: regularDutyTotal + projectedExtraPay,
    byPost,
  };
}

/**
 * Generates the exact 18-item example sequence described by the user
 * anchored to the Dec 21 - Jan 20 interstício starting on `cycleStartDate`.
 */
export function buildExampleIntersticioPlan(
  cycleStartDate: string,
  posts: ExtraPost[],
): Array<{
  date: string;
  postId: string;
  postName: string;
  startTime: string;
  intendedHours: number;
}> {
  const startDt = parseDateUTC(cycleStartDate);
  const year1 = startDt.getUTCFullYear();
  const month1 = startDt.getUTCMonth(); // e.g. 11 for Dec
  const nextMonthDt = new Date(Date.UTC(year1, month1 + 1, 1, 12, 0, 0));
  const year2 = nextMonthDt.getUTCFullYear();
  const month2 = nextMonthDt.getUTCMonth(); // e.g. 0 for Jan

  const mkDate = (y: number, mZero: number, day: number) =>
    `${y}-${String(mZero + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

  const findPost = (keyword: string) =>
    posts.find((p) => p.name.toLowerCase().includes(keyword.toLowerCase())) || posts[0];

  const items: Array<{ dayOffset: number; monthOffset: 0 | 1; day: number; keyword: string; time: string }> = [
    { dayOffset: 0, monthOffset: 0, day: 21, keyword: 'nuesc', time: '08:00' },
    { dayOffset: 1, monthOffset: 0, day: 22, keyword: 'ceman', time: '08:00' },
    { dayOffset: 1, monthOffset: 0, day: 22, keyword: 'guarita', time: '14:00' },
    { dayOffset: 3, monthOffset: 0, day: 24, keyword: 'coispe', time: '08:00' },
    { dayOffset: 7, monthOffset: 0, day: 28, keyword: 'coispe', time: '08:00' },
    { dayOffset: 8, monthOffset: 0, day: 29, keyword: 'nuesc', time: '08:00' },
    { dayOffset: 9, monthOffset: 0, day: 30, keyword: 'ceman', time: '08:00' },
    { dayOffset: 9, monthOffset: 0, day: 30, keyword: 'guarita', time: '14:00' },
    { dayOffset: 15, monthOffset: 1, day: 5, keyword: 'coispe', time: '08:00' },
    { dayOffset: 16, monthOffset: 1, day: 6, keyword: 'nuesc', time: '08:00' },
    { dayOffset: 17, monthOffset: 1, day: 7, keyword: 'ceman', time: '08:00' },
    { dayOffset: 17, monthOffset: 1, day: 7, keyword: 'guarita', time: '14:00' },
    { dayOffset: 21, monthOffset: 1, day: 11, keyword: 'ceman', time: '08:00' },
    { dayOffset: 21, monthOffset: 1, day: 11, keyword: 'guarita', time: '14:00' },
    { dayOffset: 23, monthOffset: 1, day: 13, keyword: 'coispe', time: '08:00' },
    { dayOffset: 24, monthOffset: 1, day: 14, keyword: 'nuesc', time: '08:00' },
    { dayOffset: 25, monthOffset: 1, day: 15, keyword: 'guarita', time: '08:00' },
    { dayOffset: 29, monthOffset: 1, day: 19, keyword: 'guarita', time: '08:00' },
  ];

  const isDay21Cycle = startDt.getUTCDate() === 21;

  return items.map((item) => {
    const post = findPost(item.keyword);
    const date = isDay21Cycle
      ? item.monthOffset === 0
        ? mkDate(year1, month1, item.day)
        : mkDate(year2, month2, item.day)
      : addDaysUTC(cycleStartDate, item.dayOffset);
    return {
      date,
      postId: post.id,
      postName: post.name,
      startTime: post.defaultStartTime || item.time,
      intendedHours: post.defaultHours || 6,
    };
  });
}
