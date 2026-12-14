import React, { useMemo, useState } from 'react';
import {
  CalendarPlus,
  CheckCircle2,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import type {
  CalculatedShift,
  ExtraPost,
  ExtraShift,
  ExtraStatus,
  FinancialSummary,
  IntersticioRange,
  UserSettings,
} from '../types';
import {
  formatCurrencyBRL,
  formatDateShortBR,
  formatHoursBR,
  getEffectiveExtraRate,
  getWeekdayShortBR,
} from '../utils/scheduleEngine';
import { POST_COLOR_MAP } from '../utils/postStyles';

type ViewMode = 'por_data' | 'por_local' | 'horas_por_local';
type ActivityTypeFilter = 'extras_only' | 'all' | 'shifts_only';
type SortOrder = 'date_asc' | 'date_desc' | 'hours_desc' | 'post_asc';

interface ExtrasPlannerViewProps {
  intersticio: IntersticioRange;
  settings: UserSettings;
  shifts: CalculatedShift[];
  extras: ExtraShift[];
  posts: ExtraPost[];
  summary: FinancialSummary;
  onCreateExtra: () => void;
  onEditExtra: (extra: ExtraShift) => void;
  onExecuteExtra: (extra: ExtraShift) => void;
  onQuickExecuteSameHours: (extra: ExtraShift) => void;
  onRevertExtra: (extraId: string) => void;
  onOpenShiftOverride: (dateStr: string) => void;
  onLoadExamplePlan: () => Promise<void>;
}

interface TimelineItem {
  id: string;
  type: 'extra' | 'plantao';
  date: string;
  time: string;
  title: string;
  statusLabel: string;
  extraStatus?: ExtraStatus;
  hoursIntended: number;
  hoursRealized: number;
  amount: number;
  postId?: string;
  extra?: ExtraShift;
  shift?: CalculatedShift;
}

export const ExtrasPlannerView: React.FC<ExtrasPlannerViewProps> = ({
  intersticio,
  settings,
  shifts,
  extras,
  posts,
  summary,
  onCreateExtra,
  onEditExtra,
  onExecuteExtra,
  onQuickExecuteSameHours,
  onRevertExtra,
  onOpenShiftOverride,
  onLoadExamplePlan,
}) => {
  const [viewMode, setViewMode] = useState<ViewMode>('por_data');
  const [typeFilter, setTypeFilter] = useState<ActivityTypeFilter>('extras_only');
  const [postFilter, setPostFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | ExtraStatus>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('date_asc');
  const [searchQuery, setSearchQuery] = useState('');
  const [importing, setImporting] = useState(false);

  const postMap = useMemo(() => {
    const map = new Map<string, ExtraPost>();
    posts.forEach((p) => map.set(p.id, p));
    return map;
  }, [posts]);

  const timelineItems = useMemo(() => {
    const items: TimelineItem[] = [];

    if (typeFilter !== 'shifts_only') {
      for (const ex of extras) {
        if (postFilter !== 'all' && ex.postId !== postFilter) continue;
        if (statusFilter !== 'all' && ex.status !== statusFilter) continue;
        if (
          searchQuery.trim() &&
          !`${ex.postName} ${ex.notes} ${formatDateShortBR(ex.date)}`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase())
        ) {
          continue;
        }
        const post = postMap.get(ex.postId);
        const rate = getEffectiveExtraRate(ex, post, settings);
        const hrs = ex.status === 'efetivado' ? ex.actualHours : ex.intendedHours;
        items.push({
          id: ex.id,
          type: 'extra',
          date: ex.date,
          time: ex.startTime,
          title: ex.postName,
          statusLabel:
            ex.status === 'efetivado'
              ? 'Efetivado'
              : ex.status === 'cancelado'
                ? 'Cancelado'
                : 'Pretendido',
          extraStatus: ex.status,
          hoursIntended: ex.intendedHours,
          hoursRealized: ex.status === 'efetivado' ? ex.actualHours : 0,
          amount: ex.status === 'cancelado' ? 0 : hrs * rate,
          postId: ex.postId,
          extra: ex,
        });
      }
    }

    if (typeFilter !== 'extras_only' && postFilter === 'all' && statusFilter === 'all') {
      for (const sh of shifts) {
        if (
          searchQuery.trim() &&
          !`${sh.postName} ${sh.notes} ${formatDateShortBR(sh.date)}`
            .toLowerCase()
            .includes(searchQuery.trim().toLowerCase())
        ) {
          continue;
        }
        items.push({
          id: `shift_${sh.date}`,
          type: 'plantao',
          date: sh.date,
          time: sh.startTime,
          title: sh.postName,
          statusLabel: sh.countsForPay ? 'Plantão Ativo' : 'Permuta / Afast.',
          hoursIntended: sh.durationHours,
          hoursRealized: sh.countsForPay ? sh.durationHours : 0,
          amount:
            (settings.compensationMode === 'per_shift' && sh.countsForPay ? sh.shiftValue : 0) +
            (sh.hasNightAllowance ? settings.nightAllowancePerShift : 0),
          shift: sh,
        });
      }
    }

    items.sort((a, b) => {
      if (sortOrder === 'date_desc') {
        return b.date.localeCompare(a.date) || b.time.localeCompare(a.time);
      }
      if (sortOrder === 'hours_desc') {
        return (
          (b.hoursRealized || b.hoursIntended) - (a.hoursRealized || a.hoursIntended) ||
          a.date.localeCompare(b.date)
        );
      }
      if (sortOrder === 'post_asc') {
        return a.title.localeCompare(b.title) || a.date.localeCompare(b.date);
      }
      return a.date.localeCompare(b.date) || a.time.localeCompare(b.time);
    });

    return items;
  }, [extras, shifts, typeFilter, postFilter, statusFilter, searchQuery, sortOrder, postMap, settings]);

  const groupedByPost = useMemo(() => {
    const groups = new Map<string, { post?: ExtraPost; postName: string; items: ExtraShift[] }>();

    for (const p of posts) {
      if (postFilter !== 'all' && p.id !== postFilter) continue;
      groups.set(p.id, { post: p, postName: p.name, items: [] });
    }

    for (const ex of extras) {
      if (postFilter !== 'all' && ex.postId !== postFilter) continue;
      if (statusFilter !== 'all' && ex.status !== statusFilter) continue;
      if (
        searchQuery.trim() &&
        !`${ex.postName} ${ex.notes} ${formatDateShortBR(ex.date)}`
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase())
      ) {
        continue;
      }
      if (!groups.has(ex.postId)) {
        groups.set(ex.postId, { post: postMap.get(ex.postId), postName: ex.postName, items: [] });
      }
      groups.get(ex.postId)!.items.push(ex);
    }

    return Array.from(groups.values());
  }, [posts, extras, postFilter, statusFilter, searchQuery, postMap]);

  const filteredPostSummaries = useMemo(() => {
    return summary.byPost
      .filter((ps) => (postFilter === 'all' ? true : ps.postId === postFilter))
      .filter((ps) =>
        searchQuery.trim()
          ? ps.postName.toLowerCase().includes(searchQuery.trim().toLowerCase())
          : true,
      );
  }, [summary.byPost, postFilter, searchQuery]);

  const maxHoursForBar = Math.max(
    1,
    ...filteredPostSummaries.map((p) => Math.max(p.intendedHours, p.realizedHours)),
  );

  return (
    <div className="space-y-6">
      {/* Top Hours Summary Bar */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Horas Pretendidas</div>
            <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
              {formatHoursBR(summary.totalIntendedHours)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Horas Efetivadas</div>
            <div className="text-xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
              {formatHoursBR(summary.totalRealizedHours)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Pendentes</div>
            <div className="text-xl font-bold font-mono-tabular text-amber-600 dark:text-amber-400">
              {formatHoursBR(summary.totalPendingHours)}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500 dark:text-slate-400">Valor Efetivado</div>
            <div className="text-xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
              {formatCurrencyBRL(summary.realizedExtraPay)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={importing}
            onClick={async () => {
              setImporting(true);
              try {
                await onLoadExamplePlan();
              } finally {
                setImporting(false);
              }
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            {importing ? 'Importando...' : 'Importar Plano Exemplo'}
          </button>

          <button
            type="button"
            onClick={onCreateExtra}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap"
          >
            <CalendarPlus className="w-4 h-4" />
            Agendar Extra
          </button>
        </div>
      </div>

      {/* Controls: View Mode Switcher + Multi-Filters */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Segmented View Mode */}
          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setViewMode('por_data')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'por_data'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Por Data
            </button>
            <button
              type="button"
              onClick={() => setViewMode('por_local')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'por_local'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Por Local / Posto
            </button>
            <button
              type="button"
              onClick={() => setViewMode('horas_por_local')}
              className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'horas_por_local'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Horas por Local
            </button>
          </div>

          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
            Interstício: {intersticio.shortLabel}
          </div>
        </div>

        {/* Filters Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar posto, data ou obs..."
              className="w-full min-h-[40px] pl-9 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-950 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>

          <select
            value={postFilter}
            onChange={(e) => setPostFilter(e.target.value)}
            aria-label="Filtrar por local"
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">Todos os postos</option>
            {posts.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | ExtraStatus)}
            aria-label="Filtrar por situação"
            className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
          >
            <option value="all">Todas situações</option>
            <option value="pretendido">Somente Pretendidas</option>
            <option value="efetivado">Somente Efetivadas</option>
            <option value="cancelado">Canceladas</option>
          </select>

          {viewMode === 'por_data' && (
            <>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as ActivityTypeFilter)}
                aria-label="Filtrar tipo de atividade"
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="extras_only">Somente Extras</option>
                <option value="all">Extras + Plantões</option>
                <option value="shifts_only">Somente Plantões</option>
              </select>

              <select
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value as SortOrder)}
                aria-label="Ordenação"
                className="min-h-[40px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-800 dark:text-slate-200"
              >
                <option value="date_asc">Data crescente</option>
                <option value="date_desc">Data decrescente</option>
                <option value="hours_desc">Mais horas</option>
                <option value="post_asc">Local (A–Z)</option>
              </select>
            </>
          )}
        </div>
      </div>

      {/* View 1: Chronological Sequence by Date */}
      {viewMode === 'por_data' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Sequência de Atividades ({timelineItems.length})
            </h3>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Toque na linha para editar · Efetive com 1 toque
            </span>
          </div>

          {timelineItems.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhuma atividade encontrada com os filtros atuais.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {timelineItems.map((item) => {
                if (item.type === 'plantao' && item.shift) {
                  return (
                    <div
                      key={item.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 bg-sky-50/40 dark:bg-sky-950/20"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenShiftOverride(item.date)}
                        className="flex items-center gap-3.5 min-w-0 flex-1 text-left min-h-[44px]"
                      >
                        <div className="w-14 shrink-0 text-center font-mono-tabular">
                          <div className="text-sm font-bold text-sky-700 dark:text-sky-400">
                            {formatDateShortBR(item.date)}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {getWeekdayShortBR(item.date)}
                          </div>
                        </div>

                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {item.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {item.time} · {formatHoursBR(item.hoursIntended)} · {item.statusLabel}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenShiftOverride(item.date)}
                        className="min-h-[38px] px-3 rounded-xl border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 text-xs font-medium whitespace-nowrap"
                      >
                        Ajustar
                      </button>
                    </div>
                  );
                }

                const ex = item.extra!;
                const post = postMap.get(ex.postId);
                const styles = POST_COLOR_MAP[post?.color || 'slate'];

                return (
                  <div
                    key={item.id}
                    className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => onEditExtra(ex)}
                      className="flex items-center gap-3.5 min-w-0 flex-1 text-left min-h-[44px]"
                    >
                      <div className="w-14 shrink-0 text-center font-mono-tabular">
                        <div className="text-sm font-bold text-slate-900 dark:text-slate-100">
                          {formatDateShortBR(ex.date)}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {getWeekdayShortBR(ex.date)}
                        </div>
                      </div>

                      <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${styles.dot}`} />

                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {ex.postName}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular truncate">
                          {ex.startTime} ·{' '}
                          {ex.status === 'efetivado'
                            ? `${formatHoursBR(ex.actualHours)} efetivadas`
                            : `${formatHoursBR(ex.intendedHours)} pretendidas`}
                          {' · '}
                          <span
                            className={
                              ex.status === 'efetivado'
                                ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                                : ex.status === 'cancelado'
                                  ? 'text-slate-400'
                                  : 'text-amber-700 dark:text-amber-400 font-medium'
                            }
                          >
                            {item.statusLabel}
                          </span>
                          {' · '}
                          {formatCurrencyBRL(item.amount)}
                        </div>
                      </div>
                    </button>

                    <div className="flex items-center gap-2 shrink-0 ml-auto">
                      {ex.status === 'pretendido' ? (
                        <>
                          <button
                            type="button"
                            onClick={() => onQuickExecuteSameHours(ex)}
                            title={`Efetivar ${formatHoursBR(ex.intendedHours)} imediatamente`}
                            className="min-h-[40px] px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Efetivar ({formatHoursBR(ex.intendedHours)})
                          </button>
                          <button
                            type="button"
                            onClick={() => onExecuteExtra(ex)}
                            className="min-h-[40px] px-2.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                          >
                            Ajustar h
                          </button>
                        </>
                      ) : ex.status === 'efetivado' ? (
                        <button
                          type="button"
                          onClick={() => onRevertExtra(ex.id)}
                          className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Reverter
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* View 2: Grouped by Post / Location */}
      {viewMode === 'por_local' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {groupedByPost.map(({ post, postName, items }) => {
            const styles = POST_COLOR_MAP[post?.color || 'slate'];
            const totalIntended = items.reduce((a, b) => a + b.intendedHours, 0);
            const totalRealized = items
              .filter((b) => b.status === 'efetivado')
              .reduce((a, b) => a + b.actualHours, 0);

            return (
              <div
                key={post?.id || postName}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden flex flex-col"
              >
                <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`w-3 h-3 rounded-full shrink-0 ${styles.dot}`} />
                    <div className="min-w-0">
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {postName}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                        {items.length} marcada(s)
                        {post && post.targetCountPerCycle > 0
                          ? ` / meta ${post.targetCountPerCycle}`
                          : ''}{' '}
                        · {formatHoursBR(totalRealized)} efet. / {formatHoursBR(totalIntended)} pret.
                      </p>
                    </div>
                  </div>
                </div>

                {items.length === 0 ? (
                  <div className="p-5 text-xs text-slate-500 dark:text-slate-400">
                    Nenhuma extra marcada neste local para o filtro selecionado.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {items.map((ex) => (
                      <div
                        key={ex.id}
                        className="px-5 py-3 flex items-center justify-between gap-2 hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                      >
                        <button
                          type="button"
                          onClick={() => onEditExtra(ex)}
                          className="text-left min-w-0 flex-1 min-h-[40px]"
                        >
                          <div className="text-sm font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                            {formatDateShortBR(ex.date)} ({getWeekdayShortBR(ex.date)}) · {ex.startTime}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                            {ex.status === 'efetivado'
                              ? `${formatHoursBR(ex.actualHours)} efetivadas`
                              : `${formatHoursBR(ex.intendedHours)} pretendidas`}
                          </div>
                        </button>

                        {ex.status === 'pretendido' ? (
                          <button
                            type="button"
                            onClick={() => onQuickExecuteSameHours(ex)}
                            className="min-h-[38px] px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-medium inline-flex items-center gap-1 shrink-0"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Efetivar
                          </button>
                        ) : ex.status === 'efetivado' ? (
                          <button
                            type="button"
                            onClick={() => onRevertExtra(ex.id)}
                            className="min-h-[38px] px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-emerald-700 dark:text-emerald-400"
                          >
                            Efetivado
                          </button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* View 3: Hours Quantity & Comparison per Location */}
      {viewMode === 'horas_por_local' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Quantidade de Horas Efetuadas e Pretendidas por Local
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Compare a carga horária e quantidade de extras marcadas em cada posto no interstício
            </p>
          </div>

          <div className="p-5 space-y-5">
            {filteredPostSummaries.map((ps) => {
              const styles = POST_COLOR_MAP[ps.color];
              const intendedWidth = Math.round((ps.intendedHours / maxHoursForBar) * 100);
              const realizedWidth = Math.round((ps.realizedHours / maxHoursForBar) * 100);

              return (
                <div
                  key={ps.postId}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className={`w-3 h-3 rounded-full ${styles.dot}`} />
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {ps.postName}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                        ({ps.totalActivities} serviço{ps.totalActivities === 1 ? '' : 's'}
                        {ps.targetCountPerCycle > 0 ? ` · meta ${ps.targetCountPerCycle}` : ''})
                      </span>
                    </div>

                    <div className="text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
                      <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatHoursBR(ps.realizedHours)} efetivadas
                      </span>
                      {' · '}
                      <span>{formatHoursBR(ps.intendedHours)} pretendidas</span>
                      {' · '}
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {formatCurrencyBRL(ps.realizedAmount)}
                      </span>
                    </div>
                  </div>

                  {/* Dual Comparison Bar */}
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-3">
                      <span className="w-20 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        Pretendidas
                      </span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-amber-400 dark:bg-amber-500"
                          style={{ width: `${intendedWidth}%` }}
                        />
                      </div>
                      <span className="w-12 text-right text-xs font-mono-tabular text-slate-700 dark:text-slate-300">
                        {formatHoursBR(ps.intendedHours)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="w-20 text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        Efetivadas
                      </span>
                      <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500"
                          style={{ width: `${realizedWidth}%` }}
                        />
                      </div>
                      <span className="w-12 text-right text-xs font-mono-tabular text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatHoursBR(ps.realizedHours)}
                      </span>
                    </div>
                  </div>

                  {ps.dates.length > 0 && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular pt-1">
                      Datas: {ps.dates.map(formatDateShortBR).join(', ')}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
