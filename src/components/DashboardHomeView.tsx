import React from 'react';
import {
  ArrowRight,
  CalendarPlus,
  CheckCircle2,
  Clock,
  Moon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AppTab,
  CalculatedShift,
  ExtraPost,
  ExtraShift,
  FinancialSummary,
  IntersticioRange,
  UserSettings,
} from '../types';
import {
  formatCurrencyBRL,
  formatDateBR,
  formatDateShortBR,
  formatHoursBR,
  getTodayLocalDateStr,
  getWeekdayShortBR,
} from '../utils/scheduleEngine';
import { POST_COLOR_MAP } from '../utils/postStyles';

interface DashboardHomeViewProps {
  intersticio: IntersticioRange;
  settings: UserSettings;
  shifts: CalculatedShift[];
  extras: ExtraShift[];
  posts: ExtraPost[];
  summary: FinancialSummary;
  onQuickCreateExtra: (dateStr?: string) => void;
  onExecuteExtra: (extra: ExtraShift) => void;
  onEditExtra: (extra: ExtraShift) => void;
  onOpenShiftOverride: (dateStr: string) => void;
  onNavigateTab: (tab: AppTab) => void;
  onLoadExamplePlan: () => Promise<void>;
}

export const DashboardHomeView: React.FC<DashboardHomeViewProps> = ({
  intersticio,
  settings,
  shifts,
  extras,
  posts,
  summary,
  onQuickCreateExtra,
  onExecuteExtra,
  onEditExtra,
  onOpenShiftOverride,
  onNavigateTab,
  onLoadExamplePlan,
}) => {
  const today = getTodayLocalDateStr();
  const activeShifts = shifts.filter((s) => s.countsForPay);
  const nextShift =
    activeShifts.find((s) => s.coveredDates.includes(today) || s.date >= today) ||
    activeShifts[activeShifts.length - 1];

  const pendingExtras = extras.filter((e) => e.status === 'pretendido');
  const realizedExtras = extras.filter((e) => e.status === 'efetivado');

  const completionPct =
    summary.totalIntendedHours > 0
      ? Math.min(100, Math.round((summary.totalRealizedHours / summary.totalIntendedHours) * 100))
      : 0;

  return (
    <div className="space-y-6">
      {/* 4-column KPI Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Plantões no Interstício</span>
            <ShieldCheck className="w-4 h-4 text-sky-600 dark:text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
              {summary.totalActiveShifts}
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {settings.workHours > 0
                ? `Escala ${settings.workHours}h×${settings.offHours}h`
                : 'Escala não configurada'}
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            {summary.nightShiftsCount} com adicional noturno
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Horas Extras (Efet. / Pret.)</span>
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
              {formatHoursBR(summary.totalRealizedHours)}
            </span>
            <span className="text-sm font-mono-tabular text-slate-400">
              / {formatHoursBR(summary.totalIntendedHours)}
            </span>
          </div>
          <div className="mt-2.5 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Salário + Adicional (Plantões)</span>
            <Moon className="w-4 h-4 text-slate-500 dark:text-slate-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
            {formatCurrencyBRL(summary.regularDutyTotal)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
            {settings.compensationMode === 'salary'
              ? `Base ${formatCurrencyBRL(summary.baseSalaryAmount)} + Not. ${formatCurrencyBRL(summary.nightAllowanceAmount)}`
              : `${summary.totalActiveShifts} plantões + Not. ${formatCurrencyBRL(summary.nightAllowanceAmount)}`}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Extras Efetivadas</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
            {formatCurrencyBRL(summary.realizedExtraPay)}
          </div>
          <div className="mt-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            + {formatCurrencyBRL(summary.pendingExtraPay)} pretendido ({pendingExtras.length} itens)
          </div>
        </div>
      </section>

      {/* Main 2-column operational workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: Next Duty + Punch-in Pending Extras */}
        <div className="lg:col-span-7 space-y-6">
          {/* Next Regular Duty Card */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Próximo Plantão Ordinário · {intersticio.shortLabel}
                </p>
                {nextShift ? (
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    {getWeekdayShortBR(nextShift.date)}, {formatDateBR(nextShift.date)} · {nextShift.startTime}
                  </h2>
                ) : !settings.anchorDate || settings.workHours <= 0 ? (
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    Configure sua escala e valores em Ajustes
                  </h2>
                ) : (
                  <h2 className="mt-1 text-lg font-bold text-slate-900 dark:text-slate-100">
                    Nenhum plantão ativo neste interstício
                  </h2>
                )}
              </div>

              {!settings.anchorDate || settings.workHours <= 0 ? (
                <button
                  type="button"
                  onClick={() => onNavigateTab('config')}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-xs font-medium text-white hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  Configurar Ajustes
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab('calendario')}
                  className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  Ver Calendário
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {nextShift && (
              <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2 flex-wrap">
                  <span>{nextShift.postName}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono-tabular">{nextShift.durationHours}h</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {nextShift.hasNightAllowance
                      ? `Adicional noturno (+${formatCurrencyBRL(settings.nightAllowancePerShift)})`
                      : 'Sem adicional noturno'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onOpenShiftOverride(nextShift.date)}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 transition-colors whitespace-nowrap"
                >
                  Confirmar / Permutar
                </button>
              </div>
            )}
          </div>

          {/* Pending Extras Punch-In List */}
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Extras Pretendidas — Prontas para Efetivar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Toque em Efetivar quando concluir o serviço para contabilizar no financeiro
                </p>
              </div>

              <button
                type="button"
                onClick={() => onQuickCreateExtra()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap shrink-0"
              >
                <CalendarPlus className="w-4 h-4" />
                Nova Extra
              </button>
            </div>

            {extras.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Nenhuma hora extra cadastrada no interstício {intersticio.shortLabel}.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => onQuickCreateExtra(intersticio.startDate)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <CalendarPlus className="w-4 h-4" />
                    Agendar Primeira Extra
                  </button>
                  <button
                    type="button"
                    onClick={onLoadExamplePlan}
                    className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    <Sparkles className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    Carregar Plano Exemplo (18 extras)
                  </button>
                </div>
              </div>
            ) : pendingExtras.length === 0 ? (
              <div className="p-6 text-center space-y-2">
                <p className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
                  Todas as {realizedExtras.length} extras deste interstício já foram efetivadas.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigateTab('extras')}
                  className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Ver sequência completa em Extras
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {pendingExtras.slice(0, 8).map((extra) => {
                  const post = posts.find((p) => p.id === extra.postId);
                  const styles = POST_COLOR_MAP[post?.color || 'slate'];
                  return (
                    <div
                      key={extra.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onEditExtra(extra)}
                        className="flex items-center gap-3 min-w-0 text-left flex-1 min-h-[44px]"
                      >
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${styles.dot}`} />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {extra.postName}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                            {getWeekdayShortBR(extra.date)}, {formatDateShortBR(extra.date)} · {extra.startTime} · {formatHoursBR(extra.intendedHours)} pretendidas
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onExecuteExtra(extra)}
                        className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 shrink-0 whitespace-nowrap transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Efetivar
                      </button>
                    </div>
                  );
                })}
                {pendingExtras.length > 8 && (
                  <div className="px-5 py-3 text-center">
                    <button
                      type="button"
                      onClick={() => onNavigateTab('extras')}
                      className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      Ver todas as {pendingExtras.length} extras pretendidas
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right column: Post Breakdown & Targets */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Conferência por Posto
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Quantidade marcada e horas por local no interstício
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('extras')}
              className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline whitespace-nowrap"
            >
              Filtrar
            </button>
          </div>

          <div className="p-5 space-y-4">
            {summary.byPost.map((postSum) => {
              const styles = POST_COLOR_MAP[postSum.color];
              const pct =
                postSum.intendedHours > 0
                  ? Math.min(100, Math.round((postSum.realizedHours / postSum.intendedHours) * 100))
                  : 0;

              return (
                <div key={postSum.postId} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${styles.dot}`} />
                      <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {postSum.postName}
                      </span>
                    </div>
                    <div className="text-xs font-mono-tabular text-slate-600 dark:text-slate-300 shrink-0">
                      <strong className="text-slate-900 dark:text-slate-100">
                        {postSum.totalActivities}
                      </strong>
                      {postSum.targetCountPerCycle > 0 && (
                        <span className="text-slate-400">/{postSum.targetCountPerCycle}</span>
                      )}{' '}
                      serv. · {formatHoursBR(postSum.realizedHours)}/{formatHoursBR(postSum.intendedHours)}
                    </div>
                  </div>

                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${styles.bar} transition-all`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
                    <span>
                      {postSum.realizedCount} efet. · {postSum.intendedCount} pret.
                    </span>
                    <span>{formatCurrencyBRL(postSum.realizedAmount)} efetivado</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
