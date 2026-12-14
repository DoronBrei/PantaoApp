import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Settings, Trash2, X } from 'lucide-react';
import type { ExtraPost, ExtraShift, UserSettings } from '../types';
import { formatCurrencyBRL, getTodayLocalDateStr } from '../utils/scheduleEngine';

interface ExtraModalProps {
  isOpen: boolean;
  mode: 'create' | 'edit' | 'execute';
  initialDate?: string;
  editingExtra?: ExtraShift | null;
  posts: ExtraPost[];
  settings: UserSettings;
  hasRegularShiftOnDate?: (dateStr: string) => boolean;
  onClose: () => void;
  onGoToSettings?: () => void;
  onSaveCreate: (input: {
    date: string;
    postId: string;
    postName: string;
    startTime: string;
    intendedHours: number;
    hourlyRateOverride: number;
    notes: string;
  }) => Promise<void>;
  onSaveEdit: (
    extraId: string,
    patch: Partial<ExtraShift>,
  ) => Promise<void>;
  onConfirmExecute: (
    extra: ExtraShift,
    actualHours: number,
    executedDateStr: string,
  ) => Promise<void>;
  onDelete?: (extraId: string) => Promise<void>;
}

export const ExtraModal: React.FC<ExtraModalProps> = ({
  isOpen,
  mode,
  initialDate,
  editingExtra,
  posts,
  settings,
  hasRegularShiftOnDate,
  onClose,
  onGoToSettings,
  onSaveCreate,
  onSaveEdit,
  onConfirmExecute,
  onDelete,
}) => {
  const activePosts = posts.filter((p) => p.active);
  const selectablePosts = activePosts.length > 0 ? activePosts : posts;
  const firstPost = selectablePosts[0];

  const [date, setDate] = useState(initialDate || getTodayLocalDateStr());
  const [postId, setPostId] = useState(firstPost?.id || '');
  const [startTime, setStartTime] = useState('08:00');
  const [intendedHours, setIntendedHours] = useState(6);
  const [actualHours, setActualHours] = useState(6);
  const [executedDateStr, setExecutedDateStr] = useState(getTodayLocalDateStr());
  const [hourlyRateOverride, setHourlyRateOverride] = useState(0);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    if (editingExtra) {
      setDate(editingExtra.date);
      setPostId(editingExtra.postId);
      setStartTime(editingExtra.startTime || '08:00');
      setIntendedHours(editingExtra.intendedHours);
      setActualHours(
        editingExtra.actualHours > 0
          ? editingExtra.actualHours
          : editingExtra.intendedHours,
      );
      setExecutedDateStr(editingExtra.executedDateStr || editingExtra.date);
      setHourlyRateOverride(editingExtra.hourlyRateOverride || 0);
      setNotes(editingExtra.notes || '');
    } else {
      const targetPost = selectablePosts[0];
      setDate(initialDate || getTodayLocalDateStr());
      setPostId(targetPost?.id || '');
      setStartTime(targetPost?.defaultStartTime || '08:00');
      setIntendedHours(targetPost?.defaultHours || 6);
      setActualHours(targetPost?.defaultHours || 6);
      setExecutedDateStr(initialDate || getTodayLocalDateStr());
      setHourlyRateOverride(0);
      setNotes('');
    }
  }, [isOpen, editingExtra, initialDate]);

  if (!isOpen) return null;

  const selectedPost = posts.find((p) => p.id === postId) || firstPost;
  const effectiveRate =
    hourlyRateOverride > 0
      ? hourlyRateOverride
      : selectedPost && selectedPost.customHourlyRate > 0
        ? selectedPost.customHourlyRate
        : settings.extraHourlyRate;

  const conflictWithShift = hasRegularShiftOnDate ? hasRegularShiftOnDate(date) : false;

  const handlePostChange = (nextPostId: string) => {
    setPostId(nextPostId);
    const p = posts.find((item) => item.id === nextPostId);
    if (p && mode === 'create') {
      setIntendedHours(p.defaultHours);
      if (p.defaultStartTime) {
        setStartTime(p.defaultStartTime);
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPost) return;
    setSubmitting(true);
    try {
      if (mode === 'execute' && editingExtra) {
        await onConfirmExecute(
          editingExtra,
          Math.max(0.5, actualHours),
          executedDateStr || editingExtra.date,
        );
      } else if (mode === 'edit' && editingExtra) {
        await onSaveEdit(editingExtra.id, {
          date,
          postId: selectedPost.id,
          postName: selectedPost.name,
          startTime,
          intendedHours: Math.max(0.5, intendedHours),
          hourlyRateOverride: Math.max(0, hourlyRateOverride),
          notes,
        });
      } else {
        await onSaveCreate({
          date,
          postId: selectedPost.id,
          postName: selectedPost.name,
          startTime,
          intendedHours: Math.max(0.5, intendedHours),
          hourlyRateOverride: Math.max(0, hourlyRateOverride),
          notes,
        });
      }
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xl max-h-[92vh] flex flex-col">
        <div className="sm:hidden w-10 h-1.5 bg-slate-300 dark:bg-slate-700 rounded-full mx-auto mt-3" />

        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {mode === 'execute'
                ? 'Efetivar Serviço Extra'
                : mode === 'edit'
                  ? 'Editar Serviço Extra'
                  : 'Agendar Pretenção de Extra'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {mode === 'execute'
                ? 'Confirme as horas executadas para gerar impacto financeiro'
                : 'Inscreva-se com pretenção de horas; efetive após cumprir o serviço'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {mode === 'create' && posts.length === 0 ? (
          <div className="p-6 text-center space-y-4">
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Cadastre ao menos um posto de hora extra em <strong>Ajustes</strong> antes de agendar um serviço.
            </p>
            <div className="flex items-center justify-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300"
              >
                Fechar
              </button>
              {onGoToSettings && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onGoToSettings();
                  }}
                  className="min-h-[44px] px-4 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-sm font-medium inline-flex items-center gap-2"
                >
                  <Settings className="w-4 h-4" />
                  Ir para Ajustes
                </button>
              )}
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 overflow-y-auto space-y-4">
            {mode === 'execute' && editingExtra ? (
              <>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 space-y-1">
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {editingExtra.postName}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                    Previsto: {editingExtra.date.split('-').reverse().join('/')} · {editingExtra.startTime} · {editingExtra.intendedHours}h pretendidas
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Horas efetivadas
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="48"
                      required
                      value={actualHours}
                      onChange={(e) => setActualHours(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Data de efetivação
                    </span>
                    <input
                      type="date"
                      required
                      value={executedDateStr}
                      onChange={(e) => setExecutedDateStr(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </label>
                </div>

                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 p-3.5 flex items-center justify-between">
                  <span className="text-xs font-medium text-emerald-800 dark:text-emerald-200">
                    Impacto financeiro a contabilizar
                  </span>
                  <span className="text-base font-bold font-mono-tabular text-emerald-700 dark:text-emerald-300">
                    {formatCurrencyBRL(Math.max(0, actualHours) * effectiveRate)}
                  </span>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                    Posto / Local da Extra
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(mode === 'edit' ? posts : selectablePosts).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => handlePostChange(p.id)}
                        className={`min-h-[44px] px-3 py-2 rounded-xl border text-left text-xs font-medium transition-colors truncate ${
                          postId === p.id
                            ? 'border-slate-900 dark:border-sky-500 bg-slate-900 dark:bg-sky-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  {selectedPost?.description && (
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                      {selectedPost.description}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Data
                    </span>
                    <input
                      type="date"
                      required
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Hora inicial
                    </span>
                    <input
                      type="time"
                      required
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>

                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Pretenção (horas)
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="0.5"
                      max="48"
                      required
                      value={intendedHours}
                      onChange={(e) => setIntendedHours(Number(e.target.value))}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>
                </div>

                {conflictWithShift && (
                  <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 px-3.5 py-2.5 text-xs text-amber-800 dark:text-amber-200">
                    Atenção: há um plantão ordinário calculado nesta data. Verifique o horário para evitar conflito de escala.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Valor/hora específico (opcional)
                    </span>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      placeholder={`Padrão: ${formatCurrencyBRL(effectiveRate)}`}
                      value={hourlyRateOverride || ''}
                      onChange={(e) => setHourlyRateOverride(Number(e.target.value) || 0)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                  </label>

                  <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 flex flex-col justify-center">
                    <span className="text-[11px] text-slate-500 dark:text-slate-400">
                      Previsão financeira (se efetivada)
                    </span>
                    <span className="text-sm font-semibold font-mono-tabular text-slate-900 dark:text-slate-100">
                      {formatCurrencyBRL(Math.max(0, intendedHours) * effectiveRate)}
                    </span>
                  </div>
                </div>

                <label className="block">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Observações (opcional)
                  </span>
                  <input
                    type="text"
                    maxLength={240}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Ex.: Cobertura tarde, turno rotativo..."
                    className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </label>
              </>
            )}

            <div className="pt-2 flex items-center gap-2">
              {mode === 'edit' && editingExtra && onDelete && (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={async () => {
                    setSubmitting(true);
                    try {
                      await onDelete(editingExtra.id);
                      onClose();
                    } finally {
                      setSubmitting(false);
                    }
                  }}
                  className="min-h-[44px] px-3.5 rounded-xl border border-rose-200 dark:border-rose-800 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Trash2 className="w-4 h-4" />
                  Excluir
                </button>
              )}

              <button
                type="button"
                onClick={onClose}
                className="flex-1 min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>

              <button
                type="submit"
                disabled={submitting || !selectedPost}
                className={`flex-[1.4] min-h-[44px] rounded-xl text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-opacity disabled:opacity-50 ${
                  mode === 'execute'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-slate-900 dark:bg-sky-600 hover:opacity-90'
                }`}
              >
                {mode === 'execute' ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    Confirmar Efetivação
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4" />
                    {mode === 'edit' ? 'Salvar Alterações' : 'Inscrever Pretenção'}
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
