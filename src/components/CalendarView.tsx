import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  Clock,
  Moon,
  RotateCcw,
  Shield,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  CalculatedShift,
  ExtraPost,
  ExtraShift,
  IntersticioRange,
  UserSettings,
} from '../types';
import {
  addDaysUTC,
  diffDaysUTC,
  formatCurrencyBRL,
  formatDateBR,
  formatDateShortBR,
  formatHoursBR,
  getEffectiveExtraRate,
  getTodayLocalDateStr,
  getWeekdayShortBR,
  parseDateUTC,
} from '../utils/scheduleEngine';
import { POST_COLOR_MAP } from '../utils/postStyles';

interface CalendarViewProps {
  intersticio: IntersticioRange;
  settings: UserSettings;
  shifts: CalculatedShift[];
  extras: ExtraShift[];
  posts: ExtraPost[];
  onCreateExtra: (dateStr: string) => void;
  onEditExtra: (extra: ExtraShift) => void;
  onExecuteExtra: (extra: ExtraShift) => void;
  onRevertExtra: (extraId: string) => void;
  onOpenShiftOverride: (dateStr: string) => void;
}

const WEEK_HEADERS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
const MONTHS_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export const CalendarView: React.FC<CalendarViewProps> = ({
  intersticio,
  settings,
  shifts,
  extras,
  posts,
  onCreateExtra,
  onEditExtra,
  onExecuteExtra,
  onRevertExtra,
  onOpenShiftOverride,
}) => {
  const today = getTodayLocalDateStr();
  const initialSelected =
    today >= intersticio.startDate && today <= intersticio.endDate
      ? today
      : intersticio.startDate;

  const [selectedDate, setSelectedDate] = useState(initialSelected);

  // Sync selected date when intersticio shifts out of range
  const activeSelectedDate =
    selectedDate >= intersticio.startDate && selectedDate <= intersticio.endDate
      ? selectedDate
      : intersticio.startDate;

  const calendarDays = useMemo(() => {
    const startDt = parseDateUTC(intersticio.startDate);
    const endDt = parseDateUTC(intersticio.endDate);
    const leadingBlanks = startDt.getUTCDay();
    const trailingBlanks = 6 - endDt.getUTCDay();

    const firstCellDate = addDaysUTC(intersticio.startDate, -leadingBlanks);
    const totalCells =
      leadingBlanks + diffDaysUTC(intersticio.startDate, intersticio.endDate) + 1 + trailingBlanks;

    const cells: Array<{ date: string; inIntersticio: boolean }> = [];
    for (let i = 0; i < totalCells; i++) {
      const date = addDaysUTC(firstCellDate, i);
      cells.push({
        date,
        inIntersticio: date >= intersticio.startDate && date <= intersticio.endDate,
      });
    }
    return cells;
  }, [intersticio.startDate, intersticio.endDate]);

  const shiftByCoveredDate = useMemo(() => {
    const map = new Map<string, CalculatedShift>();
    for (const s of shifts) {
      for (const d of s.coveredDates) {
        map.set(d, s);
      }
    }
    return map;
  }, [shifts]);

  const extrasByDate = useMemo(() => {
    const map = new Map<string, ExtraShift[]>();
    for (const e of extras) {
      if (e.status === 'cancelado') continue;
      const list = map.get(e.date) || [];
      list.push(e);
      map.set(e.date, list);
    }
    return map;
  }, [extras]);

  const postMap = useMemo(() => {
    const map = new Map<string, ExtraPost>();
    posts.forEach((p) => map.set(p.id, p));
    return map;
  }, [posts]);

  const selectedShift = shiftByCoveredDate.get(activeSelectedDate);
  const selectedExtras = extrasByDate.get(activeSelectedDate) || [];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Calendar Grid (Left 8 cols) */}
      <div className="lg:col-span-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Calendário do Interstício · {intersticio.label}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Toque em qualquer dia para gerenciar plantão ou agendar múltiplas extras
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-sky-600" />
              Plantão
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              Pretendido
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Efetivado
            </span>
          </div>
        </div>

        {/* Day of week headers */}
        <div className="grid grid-cols-7 border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40">
          {WEEK_HEADERS.map((h) => (
            <div
              key={h}
              className="py-2 text-center text-[11px] font-semibold text-slate-500 dark:text-slate-400"
            >
              {h}
            </div>
          ))}
        </div>

        {/* Cells */}
        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
          {calendarDays.map(({ date, inIntersticio }) => {
            const dt = parseDateUTC(date);
            const dayNum = dt.getUTCDate();
            const monthShort = MONTHS_SHORT[dt.getUTCMonth()];
            const showMonthTag = dayNum === 1 || date === intersticio.startDate;

            const shift = inIntersticio ? shiftByCoveredDate.get(date) : undefined;
            const dayExtras = inIntersticio ? extrasByDate.get(date) || [] : [];
            const isSelected = date === activeSelectedDate;
            const isToday = date === today;

            return (
              <button
                key={date}
                type="button"
                disabled={!inIntersticio}
                onClick={() => inIntersticio && setSelectedDate(date)}
                className={`min-h-[76px] sm:min-h-[96px] p-1.5 sm:p-2 text-left flex flex-col justify-between transition-colors relative ${
                  !inIntersticio
                    ? 'bg-slate-50/60 dark:bg-slate-950/40 text-slate-300 dark:text-slate-700 cursor-default'
                    : isSelected
                      ? 'bg-sky-50/80 dark:bg-sky-950/40 ring-2 ring-inset ring-sky-600 dark:ring-sky-500'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 w-full">
                  <span
                    className={`text-xs font-mono-tabular font-semibold inline-flex items-center justify-center ${
                      isToday
                        ? 'w-6 h-6 rounded-full bg-slate-900 dark:bg-sky-500 text-white'
                        : inIntersticio
                          ? 'text-slate-800 dark:text-slate-200'
                          : 'text-slate-300 dark:text-slate-700'
                    }`}
                  >
                    {dayNum}
                  </span>
                  {showMonthTag && inIntersticio && (
                    <span className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate">
                      {monthShort}
                    </span>
                  )}
                </div>

                {inIntersticio && (
                  <div className="mt-1 space-y-1 w-full">
                    {shift && (
                      <div
                        className={`text-[10px] leading-tight px-1.5 py-0.5 rounded font-medium truncate flex items-center gap-1 ${
                          shift.countsForPay
                            ? 'bg-sky-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-500 line-through'
                        }`}
                      >
                        <span className="truncate">
                          {shift.kind === 'permuta_entrada' ? 'Perm.' : 'Plantão'}
                        </span>
                      </div>
                    )}

                    {dayExtras.slice(0, 2).map((ex) => {
                      const post = postMap.get(ex.postId);
                      const dotColor = POST_COLOR_MAP[post?.color || 'slate'].dot;
                      return (
                        <div
                          key={ex.id}
                          className={`text-[10px] leading-tight px-1 py-0.5 rounded truncate flex items-center gap-1 border ${
                            ex.status === 'efetivado'
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                              : 'bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/80 text-amber-900 dark:text-amber-200'
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotColor}`} />
                          <span className="truncate">{ex.postName}</span>
                        </div>
                      );
                    })}

                    {dayExtras.length > 2 && (
                      <div className="text-[10px] font-mono-tabular text-slate-500 dark:text-slate-400 px-1">
                        +{dayExtras.length - 2} extras
                      </div>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Day Detail Panel (Right 4 cols) */}
      <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Detalhes do Dia
            </p>
            <h3 className="text-lg font-bold text-slate-900 dark:text-slate-100 mt-0.5">
              {getWeekdayShortBR(activeSelectedDate)}, {formatDateBR(activeSelectedDate)}
            </h3>
          </div>

          <button
            type="button"
            onClick={() => onCreateExtra(activeSelectedDate)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 shrink-0 whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4" />
            Agendar Extra
          </button>
        </div>

        {/* Regular Duty on Selected Day */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-300">
              <Shield className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Escala de Plantão</span>
            </div>
            <button
              type="button"
              onClick={() => onOpenShiftOverride(activeSelectedDate)}
              className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 min-h-[32px]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              {selectedShift ? 'Ajustar' : 'Inserir Permuta'}
            </button>
          </div>

          {selectedShift ? (
            <div className="space-y-1">
              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {selectedShift.postName} · {selectedShift.durationHours}h
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                <span>Início {selectedShift.startTime}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {selectedShift.kind === 'previsto'
                    ? 'Previsto pela escala'
                    : selectedShift.kind === 'confirmado'
                      ? 'Confirmado'
                      : selectedShift.kind === 'permuta_entrada'
                        ? 'Permuta (Entrada)'
                        : selectedShift.kind === 'permuta_saida'
                          ? 'Permuta (Saída)'
                          : 'Afastamento'}
                </span>
                {selectedShift.hasNightAllowance && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
                      <Moon className="w-3 h-3" />
                      Adicional Noturno
                    </span>
                  </>
                )}
              </div>
              {selectedShift.notes && (
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                  Obs.: {selectedShift.notes}
                </p>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {settings.workHours > 0 && settings.anchorDate
                ? `Folga programada na escala ${settings.workHours}h×${settings.offHours}h. Dia livre para agendar extras.`
                : 'Nenhuma escala de plantão configurada ainda. Configure em Ajustes ou adicione uma permuta/extra.'}
            </p>
          )}
        </div>

        {/* Extras on Selected Day */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Extras em {formatDateShortBR(activeSelectedDate)} ({selectedExtras.length})
            </h4>
          </div>

          {selectedExtras.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nenhuma extra agendada para esta data.
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {selectedExtras.map((extra) => {
                const post = postMap.get(extra.postId);
                const styles = POST_COLOR_MAP[post?.color || 'slate'];
                const rate = getEffectiveExtraRate(extra, post, settings);
                const hoursShown =
                  extra.status === 'efetivado' ? extra.actualHours : extra.intendedHours;

                return (
                  <div
                    key={extra.id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onEditExtra(extra)}
                        className="text-left min-w-0 flex-1"
                      >
                        <div className="flex items-center gap-2">
                          <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${styles.dot}`} />
                          <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {extra.postName}
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                          {extra.startTime} ·{' '}
                          {extra.status === 'efetivado'
                            ? `${formatHoursBR(extra.actualHours)} efetivadas (pret. ${formatHoursBR(extra.intendedHours)})`
                            : `${formatHoursBR(extra.intendedHours)} pretendidas`}
                        </div>
                      </button>

                      <div className="text-right shrink-0">
                        <div
                          className={`text-xs font-semibold ${
                            extra.status === 'efetivado'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {extra.status === 'efetivado' ? 'Efetivado' : 'Pretendido'}
                        </div>
                        <div className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300 mt-0.5">
                          {formatCurrencyBRL(hoursShown * rate)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      {extra.status === 'pretendido' ? (
                        <button
                          type="button"
                          onClick={() => onExecuteExtra(extra)}
                          className="flex-1 min-h-[40px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Efetivar Execução
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onRevertExtra(extra.id)}
                          className="flex-1 min-h-[40px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center justify-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Voltar p/ Pretendido
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => onEditExtra(extra)}
                        className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1"
                      >
                        <Clock className="w-3.5 h-3.5" />
                        Editar
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
