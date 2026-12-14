import React, { useEffect, useState } from 'react';
import { Check, Pencil, Plus, Save, Trash2, X } from 'lucide-react';
import type {
  CompensationMode,
  ExtraPost,
  PostColor,
  ScaleType,
  UserSettings,
} from '../types';
import {
  formatDateBR,
  getIntersticioForDate,
  getTodayLocalDateStr,
  SCALE_PRESETS,
} from '../utils/scheduleEngine';
import { POST_COLOR_MAP } from '../utils/postStyles';

interface SettingsViewProps {
  settings: UserSettings;
  posts: ExtraPost[];
  onSaveSettings: (patch: Partial<UserSettings>) => Promise<void>;
  onCreatePost: (input: Omit<ExtraPost, 'id' | 'ownerId'>) => Promise<void>;
  onUpdatePost: (postId: string, patch: Partial<Omit<ExtraPost, 'id' | 'ownerId'>>) => Promise<void>;
  onDeletePost: (postId: string) => Promise<void>;
}

const COLOR_OPTIONS: PostColor[] = ['blue', 'emerald', 'amber', 'violet', 'rose', 'cyan', 'slate'];

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  posts,
  onSaveSettings,
  onCreatePost,
  onUpdatePost,
  onDeletePost,
}) => {
  const [scaleType, setScaleType] = useState<ScaleType>(settings.scaleType);
  const [workHours, setWorkHours] = useState<string>(
    settings.workHours > 0 ? String(settings.workHours) : '',
  );
  const [offHours, setOffHours] = useState<string>(
    settings.offHours > 0 || settings.workHours > 0 ? String(settings.offHours) : '',
  );
  const [anchorDate, setAnchorDate] = useState(settings.anchorDate);
  const [shiftStartTime, setShiftStartTime] = useState(settings.shiftStartTime);
  const [defaultShiftPost, setDefaultShiftPost] = useState(settings.defaultShiftPost);

  const [intersticioStartDay, setIntersticioStartDay] = useState<string>(
    settings.intersticioStartDay > 0 ? String(settings.intersticioStartDay) : '',
  );

  const [compensationMode, setCompensationMode] = useState<CompensationMode>(
    settings.compensationMode,
  );
  const [baseSalary, setBaseSalary] = useState<string>(
    settings.baseSalary > 0 ? String(settings.baseSalary) : '',
  );
  const [perShiftValue, setPerShiftValue] = useState<string>(
    settings.perShiftValue > 0 ? String(settings.perShiftValue) : '',
  );
  const [nightAllowancePerShift, setNightAllowancePerShift] = useState<string>(
    settings.nightAllowancePerShift > 0 ? String(settings.nightAllowancePerShift) : '',
  );
  const [extraHourlyRate, setExtraHourlyRate] = useState<string>(
    settings.extraHourlyRate > 0 ? String(settings.extraHourlyRate) : '',
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // New Post form (blank initial state)
  const [newPostName, setNewPostName] = useState('');
  const [newPostDescription, setNewPostDescription] = useState('');
  const [newPostStartTime, setNewPostStartTime] = useState('');
  const [newPostColor, setNewPostColor] = useState<PostColor>('blue');
  const [newPostHours, setNewPostHours] = useState<string>('');
  const [newPostRate, setNewPostRate] = useState<string>('');
  const [newPostTarget, setNewPostTarget] = useState<string>('');
  const [addingPost, setAddingPost] = useState(false);

  // Editing existing post state
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editColor, setEditColor] = useState<PostColor>('blue');
  const [editHours, setEditHours] = useState<string>('');
  const [editRate, setEditRate] = useState<string>('');
  const [editTarget, setEditTarget] = useState<string>('');
  const [editActive, setEditActive] = useState(true);
  const [savingPostEdit, setSavingPostEdit] = useState(false);

  useEffect(() => {
    setScaleType(settings.scaleType);
    setWorkHours(settings.workHours > 0 ? String(settings.workHours) : '');
    setOffHours(
      settings.offHours > 0 || settings.workHours > 0 ? String(settings.offHours) : '',
    );
    setAnchorDate(settings.anchorDate);
    setShiftStartTime(settings.shiftStartTime);
    setDefaultShiftPost(settings.defaultShiftPost);
    setIntersticioStartDay(
      settings.intersticioStartDay > 0 ? String(settings.intersticioStartDay) : '',
    );
    setCompensationMode(settings.compensationMode);
    setBaseSalary(settings.baseSalary > 0 ? String(settings.baseSalary) : '');
    setPerShiftValue(settings.perShiftValue > 0 ? String(settings.perShiftValue) : '');
    setNightAllowancePerShift(
      settings.nightAllowancePerShift > 0 ? String(settings.nightAllowancePerShift) : '',
    );
    setExtraHourlyRate(
      settings.extraHourlyRate > 0 ? String(settings.extraHourlyRate) : '',
    );
  }, [settings]);

  const handleScaleSelect = (next: Exclude<ScaleType, ''>) => {
    setScaleType(next);
    if (next !== 'custom') {
      setWorkHours(String(SCALE_PRESETS[next].workHours));
      setOffHours(String(SCALE_PRESETS[next].offHours));
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(false);
    try {
      const parsedWork = Number(workHours) || 0;
      const parsedOff = Number(offHours) || 0;
      const parsedDay = Number(intersticioStartDay) || 0;

      await onSaveSettings({
        scaleType,
        workHours: Math.max(0, Math.min(168, parsedWork)),
        offHours: Math.max(0, Math.min(336, parsedOff)),
        anchorDate: anchorDate || '',
        shiftStartTime: shiftStartTime || '',
        defaultShiftPost: defaultShiftPost.trim().slice(0, 60),
        intersticioStartDay:
          parsedDay > 0 ? Math.max(1, Math.min(28, Math.round(parsedDay))) : 0,
        compensationMode,
        baseSalary: Math.max(0, Number(baseSalary) || 0),
        perShiftValue: Math.max(0, Number(perShiftValue) || 0),
        nightAllowancePerShift: Math.max(0, Number(nightAllowancePerShift) || 0),
        extraHourlyRate: Math.max(0, Number(extraHourlyRate) || 0),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleAddPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPostName.trim()) return;
    setAddingPost(true);
    try {
      await onCreatePost({
        name: newPostName.trim(),
        description: newPostDescription.trim(),
        color: newPostColor,
        defaultStartTime: newPostStartTime || '',
        defaultHours: Math.min(48, Math.max(0.5, Number(newPostHours) || 6)),
        customHourlyRate: Math.max(0, Number(newPostRate) || 0),
        targetCountPerCycle: Math.min(62, Math.max(0, Math.round(Number(newPostTarget) || 0))),
        active: true,
      });
      setNewPostName('');
      setNewPostDescription('');
      setNewPostStartTime('');
      setNewPostHours('');
      setNewPostRate('');
      setNewPostTarget('');
    } finally {
      setAddingPost(false);
    }
  };

  const startEditingPost = (post: ExtraPost) => {
    setEditingPostId(post.id);
    setEditName(post.name);
    setEditDescription(post.description || '');
    setEditStartTime(post.defaultStartTime || '');
    setEditColor(post.color);
    setEditHours(String(post.defaultHours));
    setEditRate(post.customHourlyRate > 0 ? String(post.customHourlyRate) : '');
    setEditTarget(post.targetCountPerCycle > 0 ? String(post.targetCountPerCycle) : '');
    setEditActive(post.active);
  };

  const handleSavePostEdit = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    if (!editName.trim()) return;
    setSavingPostEdit(true);
    try {
      await onUpdatePost(postId, {
        name: editName.trim(),
        description: editDescription.trim(),
        color: editColor,
        defaultStartTime: editStartTime || '',
        defaultHours: Math.min(48, Math.max(0.5, Number(editHours) || 6)),
        customHourlyRate: Math.max(0, Number(editRate) || 0),
        targetCountPerCycle: Math.min(62, Math.max(0, Math.round(Number(editTarget) || 0))),
        active: editActive,
      });
      setEditingPostId(null);
    } finally {
      setSavingPostEdit(false);
    }
  };

  const previewDay = Number(intersticioStartDay) || 1;
  const previewCycle = getIntersticioForDate(getTodayLocalDateStr(), previewDay);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left 7 cols: Scale, Intersticio & Financial Rates */}
      <form
        onSubmit={handleSaveAll}
        className="lg:col-span-7 space-y-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6"
      >
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Escala Automatizada &amp; Valores
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Preencha sua escala de plantão, dia de corte do interstício e valores financeiros
          </p>
        </div>

        {/* Scale Presets */}
        <div className="space-y-2.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Regime de Escala
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {(Object.keys(SCALE_PRESETS) as Array<Exclude<ScaleType, ''>>).map((key) => {
              const preset = SCALE_PRESETS[key];
              const active = scaleType === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleScaleSelect(key)}
                  className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                    active
                      ? 'border-slate-900 dark:border-sky-500 bg-slate-900 dark:bg-sky-600 text-white'
                      : 'border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-bold">{preset.label}</div>
                  <div
                    className={`text-[11px] truncate ${
                      active ? 'text-slate-200' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {key === 'custom' ? 'Configurar horas' : `${preset.workHours}h / ${preset.offHours}h`}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Horas serviço
            </span>
            <input
              type="number"
              min="0"
              max="168"
              placeholder="Ex.: 24"
              value={workHours}
              onChange={(e) => {
                setScaleType('custom');
                setWorkHours(e.target.value);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Horas folga
            </span>
            <input
              type="number"
              min="0"
              max="336"
              placeholder="Ex.: 72"
              value={offHours}
              onChange={(e) => {
                setScaleType('custom');
                setOffHours(e.target.value);
              }}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Data-base plantão
            </span>
            <input
              type="date"
              value={anchorDate}
              onChange={(e) => setAnchorDate(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
            />
          </label>

          <label className="block">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Hora início
            </span>
            <input
              type="time"
              value={shiftStartTime}
              onChange={(e) => setShiftStartTime(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
            />
          </label>
        </div>

        <label className="block">
          <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
            Nome da unidade / posto ordinário do plantão
          </span>
          <input
            type="text"
            maxLength={60}
            placeholder="Ex.: Unidade Central, Plantão Ordinário..."
            value={defaultShiftPost}
            onChange={(e) => setDefaultShiftPost(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
          />
        </label>

        {/* Interstício Start Day */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Dia de Início do Interstício (Fechamento de Folha)
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ex.: Dia 21 calcula ciclos de 21/MM até 20/(MM+1). Em branco ou 1 usa mês fechado.
              </p>
            </div>
            <input
              type="number"
              min="1"
              max="28"
              placeholder="Ex.: 21"
              value={intersticioStartDay}
              onChange={(e) => setIntersticioStartDay(e.target.value)}
              className="w-24 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono-tabular text-center font-bold"
            />
          </div>

          <div className="rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 px-3.5 py-2.5 text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
            Ciclo vigente hoje: {formatDateBR(previewCycle.startDate)} até {formatDateBR(previewCycle.endDate)}
          </div>
        </div>

        {/* Compensation & Rates */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div>
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Forma de Remuneração dos Plantões
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setCompensationMode('salary')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                  compensationMode === 'salary'
                    ? 'border-slate-900 dark:border-sky-500 bg-slate-900 dark:bg-sky-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Salário Mensal Fixo
              </button>
              <button
                type="button"
                onClick={() => setCompensationMode('per_shift')}
                className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-medium transition-colors ${
                  compensationMode === 'per_shift'
                    ? 'border-slate-900 dark:border-sky-500 bg-slate-900 dark:bg-sky-600 text-white'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                Valor por Plantão
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {compensationMode === 'salary' ? (
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Salário mensal (R$)
                </span>
                <input
                  type="number"
                  min="0"
                  step="50"
                  placeholder="Ex.: 5000"
                  value={baseSalary}
                  onChange={(e) => setBaseSalary(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
                />
              </label>
            ) : (
              <label className="block">
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Valor por plantão (R$)
                </span>
                <input
                  type="number"
                  min="0"
                  step="10"
                  placeholder="Ex.: 650"
                  value={perShiftValue}
                  onChange={(e) => setPerShiftValue(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
                />
              </label>
            )}

            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Adicional noturno / plantão
              </span>
              <input
                type="number"
                min="0"
                step="10"
                placeholder="Ex.: 100"
                value={nightAllowancePerShift}
                onChange={(e) => setNightAllowancePerShift(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
              />
            </label>

            <label className="block">
              <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                Valor da hora extra (R$)
              </span>
              <input
                type="number"
                min="0"
                step="1"
                placeholder="Ex.: 45"
                value={extraHourlyRate}
                onChange={(e) => setExtraHourlyRate(e.target.value)}
                className="mt-1.5 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2.5 text-sm font-mono-tabular"
              />
            </label>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-between gap-3">
          {savedNotice ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
              <Check className="w-4 h-4" />
              Configurações salvas e escala recalculada
            </span>
          ) : (
            <span className="text-xs text-slate-400">Alterações refletem em todos os relatórios</span>
          )}

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-sm font-medium inline-flex items-center gap-2 hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
          >
            <Save className="w-4 h-4" />
            {saving ? 'Salvando...' : 'Salvar Parâmetros'}
          </button>
        </div>
      </form>

      {/* Right 5 cols: Separate Extra Posts CRUD with full edit & start time */}
      <div className="lg:col-span-5 space-y-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Postos de Horas Extras
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Cadastre e edite locais, cores, descrição, horário inicial padrão e metas
          </p>
        </div>

        {posts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-700 p-4 text-xs text-slate-500 dark:text-slate-400 text-center">
            Nenhum posto cadastrado ainda. Adicione seu primeiro posto abaixo.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800 border-y border-slate-100 dark:border-slate-800">
            {posts.map((post) => {
              const styles = POST_COLOR_MAP[post.color];
              const isEditing = editingPostId === post.id;

              if (isEditing) {
                return (
                  <form
                    key={post.id}
                    onSubmit={(e) => handleSavePostEdit(e, post.id)}
                    className="py-4 space-y-3 bg-slate-50/60 dark:bg-slate-950/50 -mx-2 px-3 rounded-xl my-2 border border-slate-200 dark:border-slate-800"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Editar Posto
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingPostId(null)}
                        aria-label="Cancelar edição"
                        className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200 dark:hover:bg-slate-800"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <input
                      type="text"
                      required
                      maxLength={60}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      placeholder="Nome do posto"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
                    />

                    <input
                      type="text"
                      maxLength={160}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      placeholder="Descrição (opcional)"
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                    />

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Hora inicial</span>
                        <input
                          type="time"
                          value={editStartTime}
                          onChange={(e) => setEditStartTime(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono-tabular"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Horas padrão</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          max="48"
                          required
                          value={editHours}
                          onChange={(e) => setEditHours(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono-tabular"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">Meta/ciclo</span>
                        <input
                          type="number"
                          min="0"
                          max="62"
                          placeholder="0"
                          value={editTarget}
                          onChange={(e) => setEditTarget(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono-tabular"
                        />
                      </label>
                      <label className="block">
                        <span className="text-[11px] text-slate-500">R$/h (opc.)</span>
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          placeholder="Padrão"
                          value={editRate}
                          onChange={(e) => setEditRate(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono-tabular"
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex items-center gap-1.5">
                        {COLOR_OPTIONS.map((c) => (
                          <button
                            key={c}
                            type="button"
                            onClick={() => setEditColor(c)}
                            aria-label={`Cor ${POST_COLOR_MAP[c].label}`}
                            className={`w-6 h-6 rounded-full ${POST_COLOR_MAP[c].dot} ${
                              editColor === c
                                ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white'
                                : ''
                            }`}
                          />
                        ))}
                      </div>

                      <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={editActive}
                          onChange={(e) => setEditActive(e.target.checked)}
                          className="rounded border-slate-300 text-sky-600"
                        />
                        Ativo
                      </label>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingPostId(null)}
                        className="flex-1 min-h-[38px] rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-300"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={savingPostEdit || !editName.trim()}
                        className="flex-[1.3] min-h-[38px] rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                      >
                        <Save className="w-3.5 h-3.5" />
                        {savingPostEdit ? 'Salvando...' : 'Salvar Posto'}
                      </button>
                    </div>
                  </form>
                );
              }

              return (
                <div key={post.id} className="py-3 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className={`w-3 h-3 rounded-full shrink-0 mt-1.5 ${styles.dot}`} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {post.name}
                        {!post.active && (
                          <span className="ml-2 text-[11px] font-normal text-slate-400">
                            (Inativo)
                          </span>
                        )}
                      </div>
                      {post.description && (
                        <div className="text-xs text-slate-600 dark:text-slate-300 truncate">
                          {post.description}
                        </div>
                      )}
                      <div className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular mt-0.5">
                        {post.defaultStartTime ? `Início ${post.defaultStartTime} · ` : ''}
                        Padrão {post.defaultHours}h
                        {post.customHourlyRate > 0 ? ` · R$ ${post.customHourlyRate}/h` : ''}
                        {post.targetCountPerCycle > 0 ? ` · Meta ${post.targetCountPerCycle}/ciclo` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditingPost(post)}
                      aria-label={`Editar posto ${post.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-500 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePost(post.id)}
                      aria-label={`Remover posto ${post.name}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Add Post Form */}
        <form onSubmit={handleAddPost} className="space-y-3 pt-1">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Adicionar Novo Posto
          </div>
          <input
            type="text"
            required
            maxLength={60}
            value={newPostName}
            onChange={(e) => setNewPostName(e.target.value)}
            placeholder="Nome do posto (ex.: Nuesc, Guarita...)"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
          />

          <input
            type="text"
            maxLength={160}
            value={newPostDescription}
            onChange={(e) => setNewPostDescription(e.target.value)}
            placeholder="Descrição (opcional, ex.: Controle de acesso turno tarde)"
            className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2 text-xs"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <label className="block">
              <span className="text-[11px] text-slate-500">Hora inicial</span>
              <input
                type="time"
                value={newPostStartTime}
                onChange={(e) => setNewPostStartTime(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-2 text-xs font-mono-tabular"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Horas padrão</span>
              <input
                type="number"
                step="0.5"
                min="0.5"
                max="48"
                placeholder="Ex.: 6"
                value={newPostHours}
                onChange={(e) => setNewPostHours(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono-tabular"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">Meta/ciclo</span>
              <input
                type="number"
                min="0"
                max="62"
                placeholder="Ex.: 4"
                value={newPostTarget}
                onChange={(e) => setNewPostTarget(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono-tabular"
              />
            </label>
            <label className="block">
              <span className="text-[11px] text-slate-500">R$/h (opc.)</span>
              <input
                type="number"
                min="0"
                step="1"
                value={newPostRate}
                placeholder="Padrão"
                onChange={(e) => setNewPostRate(e.target.value)}
                className="mt-1 w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs font-mono-tabular"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {COLOR_OPTIONS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewPostColor(c)}
                  aria-label={`Cor ${POST_COLOR_MAP[c].label}`}
                  className={`w-6 h-6 rounded-full ${POST_COLOR_MAP[c].dot} ${
                    newPostColor === c ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white' : ''
                  }`}
                />
              ))}
            </div>

            <button
              type="submit"
              disabled={addingPost || !newPostName.trim()}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 disabled:opacity-50 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
