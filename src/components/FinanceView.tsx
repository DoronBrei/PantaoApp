import React from 'react';
import { Download, Printer } from 'lucide-react';
import type {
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
  formatHoursBR,
  getEffectiveExtraRate,
} from '../utils/scheduleEngine';
import { POST_COLOR_MAP } from '../utils/postStyles';

interface FinanceViewProps {
  intersticio: IntersticioRange;
  settings: UserSettings;
  shifts: CalculatedShift[];
  extras: ExtraShift[];
  posts: ExtraPost[];
  summary: FinancialSummary;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  intersticio,
  settings,
  shifts,
  extras,
  posts,
  summary,
}) => {
  const postMap = new Map<string, ExtraPost>();
  posts.forEach((p) => postMap.set(p.id, p));

  const exportCsv = () => {
    const lines: string[] = [];
    lines.push('Categoria;Data;Local/Posto;Situacao;Horas Pretendidas;Horas Efetivadas;Valor (R$);Observacoes');

    for (const sh of shifts) {
      const val =
        (settings.compensationMode === 'per_shift' && sh.countsForPay ? sh.shiftValue : 0) +
        (sh.hasNightAllowance ? settings.nightAllowancePerShift : 0);
      lines.push(
        [
          'Plantao',
          formatDateBR(sh.date),
          sh.postName,
          sh.countsForPay ? 'Ativo' : sh.kind,
          sh.durationHours,
          sh.countsForPay ? sh.durationHours : 0,
          val.toFixed(2).replace('.', ','),
          (sh.notes || '').replace(/;/g, ','),
        ].join(';'),
      );
    }

    for (const ex of extras) {
      if (ex.status === 'cancelado') continue;
      const rate = getEffectiveExtraRate(ex, postMap.get(ex.postId), settings);
      const hrs = ex.status === 'efetivado' ? ex.actualHours : ex.intendedHours;
      const val = hrs * rate;
      lines.push(
        [
          'Hora Extra',
          formatDateBR(ex.date),
          ex.postName,
          ex.status === 'efetivado' ? 'Efetivado' : 'Pretendido',
          ex.intendedHours,
          ex.status === 'efetivado' ? ex.actualHours : 0,
          val.toFixed(2).replace('.', ','),
          (ex.notes || '').replace(/;/g, ','),
        ].join(';'),
      );
    }

    lines.push('');
    lines.push(`Subtotal Salario e Plantoes;;;;;;${summary.regularDutyTotal.toFixed(2).replace('.', ',')};`);
    lines.push(`Extras Efetivadas;;;;;;${summary.realizedExtraPay.toFixed(2).replace('.', ',')};`);
    lines.push(`Extras Pretendidas (Em Aberto);;;;;;${summary.pendingExtraPay.toFixed(2).replace('.', ',')};`);
    lines.push(`Total Consolidado Efetivado;;;;;;${summary.realizedGrandTotal.toFixed(2).replace('.', ',')};`);

    const csv = '\uFEFF' + lines.join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `relatorio-plantao-extras-${intersticio.startDate}-a-${intersticio.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header & Export Actions */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-wrap items-center justify-between gap-4 print-only-clean">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Fechamento Financeiro por Interstício
          </p>
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100 mt-0.5">
            {intersticio.label}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Separação explícita entre remuneração de plantões (salário + adicional noturno) e horas extras por posto
          </p>
        </div>

        <div className="flex items-center gap-2 no-print">
          <button
            type="button"
            onClick={exportCsv}
            className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Exportar CSV
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium hover:opacity-90 inline-flex items-center gap-2 whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Imprimir / PDF
          </button>
        </div>
      </div>

      {/* Strict Separation: 3 Financial Blocks */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Block 1: Salário / Plantões */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between print-only-clean">
          <div>
            <div className="text-xs font-semibold text-sky-700 dark:text-sky-400">
              01. Salário &amp; Plantões Ordinários
            </div>
            <div className="mt-2 text-2xl font-bold font-mono-tabular text-slate-900 dark:text-slate-100">
              {formatCurrencyBRL(summary.regularDutyTotal)}
            </div>

            <dl className="mt-4 space-y-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Escala configurada</dt>
                <dd className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                  {settings.workHours > 0
                    ? `${settings.workHours}h × ${settings.offHours}h`
                    : 'Não configurada'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Plantões no interstício</dt>
                <dd className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                  {summary.totalActiveShifts} plantões
                </dd>
              </div>
              {settings.compensationMode === 'salary' ? (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">Salário Base</dt>
                  <dd className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                    {formatCurrencyBRL(summary.baseSalaryAmount)}
                  </dd>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <dt className="text-slate-500 dark:text-slate-400">
                    Soma dos plantões ({summary.totalActiveShifts}×)
                  </dt>
                  <dd className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                    {formatCurrencyBRL(summary.shiftsPayAmount)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">
                  Adicional Noturno ({summary.nightShiftsCount} × {formatCurrencyBRL(settings.nightAllowancePerShift)})
                </dt>
                <dd className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                  {formatCurrencyBRL(summary.nightAllowanceAmount)}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Block 2: Horas Extras */}
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-between print-only-clean">
          <div>
            <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
              02. Horas Extras (Efetivado vs. Pretendido)
            </div>
            <div className="mt-2 text-2xl font-bold font-mono-tabular text-emerald-700 dark:text-emerald-400">
              {formatCurrencyBRL(summary.realizedExtraPay)}
            </div>

            <dl className="mt-4 space-y-2.5 text-xs border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">Valor padrão da hora</dt>
                <dd className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                  {formatCurrencyBRL(settings.extraHourlyRate)}/h
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">
                  Horas efetivadas ({summary.realizedExtrasCount} serv.)
                </dt>
                <dd className="font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                  {formatHoursBR(summary.totalRealizedHours)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">
                  Horas pretendidas totais ({summary.extrasCount} serv.)
                </dt>
                <dd className="font-mono-tabular font-medium text-slate-800 dark:text-slate-200">
                  {formatHoursBR(summary.totalIntendedHours)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-500 dark:text-slate-400">
                  Em aberto ({formatHoursBR(summary.totalPendingHours)})
                </dt>
                <dd className="font-mono-tabular font-medium text-amber-700 dark:text-amber-400">
                  + {formatCurrencyBRL(summary.pendingExtraPay)}
                </dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Block 3: Consolidated Total */}
        <section className="rounded-2xl bg-slate-900 dark:bg-slate-800 text-white p-5 flex flex-col justify-between print-only-clean">
          <div>
            <div className="text-xs font-semibold text-sky-300">
              03. Consolidado do Interstício
            </div>
            <div className="mt-2 text-3xl font-bold font-mono-tabular">
              {formatCurrencyBRL(summary.realizedGrandTotal)}
            </div>
            <p className="text-xs text-slate-300 mt-1">
              Total efetivado (Plantões + Extras já executadas)
            </p>

            <dl className="mt-4 space-y-2.5 text-xs border-t border-slate-700 pt-4">
              <div className="flex items-center justify-between">
                <dt className="text-slate-300">Parte Salário / Plantões</dt>
                <dd className="font-mono-tabular font-medium">
                  {formatCurrencyBRL(summary.regularDutyTotal)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-slate-300">Parte Extras Efetivadas</dt>
                <dd className="font-mono-tabular font-medium text-emerald-300">
                  {formatCurrencyBRL(summary.realizedExtraPay)}
                </dd>
              </div>
              <div className="flex items-center justify-between pt-1 border-t border-slate-700">
                <dt className="text-slate-300">Projeção se efetivar tudo</dt>
                <dd className="font-mono-tabular font-bold text-amber-300">
                  {formatCurrencyBRL(summary.projectedGrandTotal)}
                </dd>
              </div>
            </dl>
          </div>
        </section>
      </div>

      {/* Per-Post Financial Table */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden print-only-clean">
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Demonstrativo de Extras por Posto
          </h3>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Posto</th>
                <th className="py-3 px-4 text-right">Qtd.</th>
                <th className="py-3 px-4 text-right">H. Pretendidas</th>
                <th className="py-3 px-4 text-right">H. Efetivadas</th>
                <th className="py-3 px-4 text-right">Valor Efetivado</th>
                <th className="py-3 px-5 text-right">Projeção Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              {summary.byPost.map((ps) => {
                const styles = POST_COLOR_MAP[ps.color];
                return (
                  <tr key={ps.postId} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="py-3.5 px-5 font-medium text-slate-900 dark:text-slate-100">
                      <div className="flex items-center gap-2">
                        <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${styles.dot}`} />
                        <span>{ps.postName}</span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                      {ps.realizedCount}/{ps.totalActivities}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-700 dark:text-slate-300">
                      {formatHoursBR(ps.intendedHours)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatHoursBR(ps.realizedHours)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono-tabular font-semibold text-slate-900 dark:text-slate-100">
                      {formatCurrencyBRL(ps.realizedAmount)}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono-tabular text-slate-600 dark:text-slate-400">
                      {formatCurrencyBRL(ps.projectedAmount)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-950/60 text-sm font-bold">
                <td className="py-3.5 px-5 text-slate-900 dark:text-slate-100">Total de Extras</td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-900 dark:text-slate-100">
                  {summary.realizedExtrasCount}/{summary.extrasCount}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-slate-900 dark:text-slate-100">
                  {formatHoursBR(summary.totalIntendedHours)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-700 dark:text-emerald-400">
                  {formatHoursBR(summary.totalRealizedHours)}
                </td>
                <td className="py-3.5 px-4 text-right font-mono-tabular text-emerald-700 dark:text-emerald-400">
                  {formatCurrencyBRL(summary.realizedExtraPay)}
                </td>
                <td className="py-3.5 px-5 text-right font-mono-tabular text-slate-900 dark:text-slate-100">
                  {formatCurrencyBRL(summary.projectedExtraPay)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
