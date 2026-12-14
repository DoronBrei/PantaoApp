import { useEffect, useMemo, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  Home,
  LogOut,
  Moon,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CalendarView } from './components/CalendarView';
import { DashboardHomeView } from './components/DashboardHomeView';
import { ExtraModal } from './components/ExtraModal';
import { ExtrasPlannerView } from './components/ExtrasPlannerView';
import { FinanceView } from './components/FinanceView';
import { SettingsView } from './components/SettingsView';
import { ShiftOverrideModal } from './components/ShiftOverrideModal';
import { DEFAULT_SETTINGS, useDutyData } from './hooks/useDutyData';
import { OfflineIndicator, PWAInstallButton } from './hooks/usePWAInstall';
import type { AppTab, ExtraShift } from './types';
import {
  computeFinancialSummary,
  generateRegularShiftsForRange,
  getIntersticioForDate,
  getTodayLocalDateStr,
  shiftIntersticio,
} from './utils/scheduleEngine';

const NAV_ITEMS: Array<{ id: AppTab; label: string; icon: typeof Home }> = [
  { id: 'hoje', label: 'Hoje', icon: Home },
  { id: 'calendario', label: 'Calendário', icon: Calendar },
  { id: 'extras', label: 'Extras', icon: Clock },
  { id: 'financeiro', label: 'Financeiro', icon: Wallet },
  { id: 'config', label: 'Ajustes', icon: Settings },
];

function AppContent() {
  const {
    user,
    authReady,
    authLoading,
    authError,
    dataReady,
    settings,
    posts,
    extras,
    overrides,
    signInWithGoogle,
    logout,
    saveSettings,
    createPost,
    updatePost,
    deletePost,
    createExtra,
    updateExtra,
    executeExtra,
    revertExtraToPretendido,
    deleteExtra,
    upsertShiftOverride,
    removeShiftOverride,
    importExampleCyclePlan,
  } = useDutyData();

  const [activeTab, setActiveTab] = useState<AppTab>('hoje');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('plantao_theme') === 'dark';
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('plantao_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const effectiveSettings = settings || (user ? DEFAULT_SETTINGS(user.uid) : null);
  const startDay = effectiveSettings?.intersticioStartDay || 21;

  const [cycleRefDate, setCycleRefDate] = useState<string>(getTodayLocalDateStr);

  const intersticio = useMemo(
    () => getIntersticioForDate(cycleRefDate, startDay),
    [cycleRefDate, startDay],
  );

  // Regular shifts & extras scoped to the active interstício
  const shiftsInCycle = useMemo(() => {
    if (!effectiveSettings) return [];
    return generateRegularShiftsForRange(
      intersticio.startDate,
      intersticio.endDate,
      effectiveSettings,
      overrides,
    );
  }, [intersticio.startDate, intersticio.endDate, effectiveSettings, overrides]);

  const extrasInCycle = useMemo(() => {
    return extras.filter(
      (e) => e.date >= intersticio.startDate && e.date <= intersticio.endDate,
    );
  }, [extras, intersticio.startDate, intersticio.endDate]);

  const financialSummary = useMemo(() => {
    if (!effectiveSettings) return null;
    return computeFinancialSummary(shiftsInCycle, extrasInCycle, posts, effectiveSettings);
  }, [shiftsInCycle, extrasInCycle, posts, effectiveSettings]);

  // Modal states
  const [extraModalState, setExtraModalState] = useState<{
    isOpen: boolean;
    mode: 'create' | 'edit' | 'execute';
    initialDate?: string;
    editingExtra?: ExtraShift | null;
  }>({ isOpen: false, mode: 'create' });

  const [shiftModalState, setShiftModalState] = useState<{
    isOpen: boolean;
    dateStr: string;
  }>({ isOpen: false, dateStr: getTodayLocalDateStr() });

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3200);
  };

  const hasRegularShiftOnDate = (dateStr: string) => {
    return shiftsInCycle.some((s) => s.countsForPay && s.coveredDates.includes(dateStr));
  };

  const handleLoadExamplePlan = async () => {
    const count = await importExampleCyclePlan(intersticio.startDate);
    if (count) {
      showToast(`${count} extras carregadas no interstício ${intersticio.shortLabel}.`);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Carregando Plantão &amp; Extras...
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-between">
        <header className="w-full max-w-6xl mx-auto px-6 py-5 flex items-center justify-between gap-8">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
            Plantão &amp; Extras
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((v) => !v)}
              aria-label="Alternar tema"
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <PWAInstallButton />
          </div>
        </header>

        <main className="w-full max-w-5xl mx-auto px-6 py-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance">
              Escalas automatizadas, horas extras por posto e fechamento por interstício.
            </h1>
            <p className="text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Planeje seus plantões (24×72, 48×144, 12×36 ou personalizado), inscreva-se em extras com pretenção de horas, efetive quando cumprir e acompanhe o financeiro separado entre salário e extras.
            </p>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={authLoading}
                onClick={signInWithGoogle}
                className="min-h-[48px] px-6 py-3 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-sm font-semibold hover:opacity-90 transition-opacity disabled:opacity-60 inline-flex items-center gap-2.5"
              >
                {authLoading ? 'Conectando...' : 'Entrar com Google'}
              </button>
              <PWAInstallButton />
            </div>

            {authError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {authError}
              </p>
            )}
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Recursos principais
            </div>
            <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-300">
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-600 mt-2 shrink-0" />
                <span>Cálculo automático de escalas 24×72, 48×144 e adicional noturno por plantão.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mt-2 shrink-0" />
                <span>Inscrição de extras como pretenção de horas e efetivação com 1 toque.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-2 shrink-0" />
                <span>Separação de postos (Nuesc, Ceman, Guarita, Coispe) e visualização por data ou local.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <span className="w-1.5 h-1.5 rounded-full bg-slate-600 mt-2 shrink-0" />
                <span>Fechamento configurável por interstício (ex.: dia 21 a 20) com relatório CSV e PDF.</span>
              </li>
            </ul>
          </div>
        </main>

        <footer className="w-full max-w-6xl mx-auto px-6 py-5 text-xs text-slate-400">
          Plantão &amp; Extras · Sincronização segura na nuvem
        </footer>
      </div>
    );
  }

  if (!dataReady || !effectiveSettings || !financialSummary) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="text-sm font-medium text-slate-600 dark:text-slate-300">
          Preparando sua escala e postos de serviço...
        </div>
      </div>
    );
  }

  const currentCycle = getIntersticioForDate(getTodayLocalDateStr(), startDay);
  const isViewingCurrentCycle = intersticio.startDate === currentCycle.startDate;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-24 md:pb-10">
      {/* Desktop & Mobile Header — 3-Zone Contract */}
      <header className="sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200 dark:border-slate-800 no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[54px] md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('hoje')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0"
          >
            Plantão &amp; Extras
          </button>

          {/* Zone 2: Desktop single-line nav links */}
          <nav className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    active
                      ? 'border-slate-900 dark:border-sky-400 text-slate-900 dark:text-white'
                      : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setExtraModalState({
                  isOpen: true,
                  mode: 'create',
                  initialDate: intersticio.startDate,
                })
              }
              className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-sky-600 text-white text-xs font-medium inline-flex items-center gap-1.5 hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <CalendarPlus className="w-4 h-4" />
              <span>Nova Extra</span>
            </button>
          </div>
        </div>
      </header>

      {/* Workspace Toolbar: Interstício Switcher + Theme / PWA / Account */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-2 flex flex-wrap items-center justify-between gap-3 no-print">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex items-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-1">
            <button
              type="button"
              aria-label="Interstício anterior"
              onClick={() =>
                setCycleRefDate(shiftIntersticio(intersticio, -1, startDay).startDate)
              }
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="px-3 text-xs sm:text-sm font-semibold font-mono-tabular text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Interstício: {intersticio.label}
            </div>
            <button
              type="button"
              aria-label="Próximo interstício"
              onClick={() =>
                setCycleRefDate(shiftIntersticio(intersticio, 1, startDay).startDate)
              }
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {!isViewingCurrentCycle && (
            <button
              type="button"
              onClick={() => setCycleRefDate(getTodayLocalDateStr())}
              className="min-h-[38px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-sky-700 dark:text-sky-400 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              Ciclo Atual
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={() => setDarkMode((v) => !v)}
            aria-label={darkMode ? 'Usar modo claro' : 'Usar modo escuro'}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={logout}
            title={`Sair (${user.email || 'conta'})`}
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sair</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
        {activeTab === 'hoje' && (
          <DashboardHomeView
            intersticio={intersticio}
            settings={effectiveSettings}
            shifts={shiftsInCycle}
            extras={extrasInCycle}
            posts={posts}
            summary={financialSummary}
            onQuickCreateExtra={(dateStr) =>
              setExtraModalState({
                isOpen: true,
                mode: 'create',
                initialDate: dateStr || intersticio.startDate,
              })
            }
            onExecuteExtra={(extra) =>
              setExtraModalState({
                isOpen: true,
                mode: 'execute',
                editingExtra: extra,
              })
            }
            onEditExtra={(extra) =>
              setExtraModalState({
                isOpen: true,
                mode: 'edit',
                editingExtra: extra,
              })
            }
            onOpenShiftOverride={(dateStr) =>
              setShiftModalState({ isOpen: true, dateStr })
            }
            onNavigateTab={setActiveTab}
            onLoadExamplePlan={handleLoadExamplePlan}
          />
        )}

        {activeTab === 'calendario' && (
          <CalendarView
            intersticio={intersticio}
            settings={effectiveSettings}
            shifts={shiftsInCycle}
            extras={extrasInCycle}
            posts={posts}
            onCreateExtra={(dateStr) =>
              setExtraModalState({
                isOpen: true,
                mode: 'create',
                initialDate: dateStr,
              })
            }
            onEditExtra={(extra) =>
              setExtraModalState({
                isOpen: true,
                mode: 'edit',
                editingExtra: extra,
              })
            }
            onExecuteExtra={(extra) =>
              setExtraModalState({
                isOpen: true,
                mode: 'execute',
                editingExtra: extra,
              })
            }
            onRevertExtra={async (id) => {
              await revertExtraToPretendido(id);
              showToast('Extra revertida para pretendida.');
            }}
            onOpenShiftOverride={(dateStr) =>
              setShiftModalState({ isOpen: true, dateStr })
            }
          />
        )}

        {activeTab === 'extras' && (
          <ExtrasPlannerView
            intersticio={intersticio}
            settings={effectiveSettings}
            shifts={shiftsInCycle}
            extras={extrasInCycle}
            posts={posts}
            summary={financialSummary}
            onCreateExtra={() =>
              setExtraModalState({
                isOpen: true,
                mode: 'create',
                initialDate: intersticio.startDate,
              })
            }
            onEditExtra={(extra) =>
              setExtraModalState({
                isOpen: true,
                mode: 'edit',
                editingExtra: extra,
              })
            }
            onExecuteExtra={(extra) =>
              setExtraModalState({
                isOpen: true,
                mode: 'execute',
                editingExtra: extra,
              })
            }
            onQuickExecuteSameHours={async (extra) => {
              await executeExtra(extra, extra.intendedHours, extra.date);
              showToast(`${extra.postName} efetivada (${extra.intendedHours}h).`);
            }}
            onRevertExtra={async (id) => {
              await revertExtraToPretendido(id);
              showToast('Extra revertida para pretendida.');
            }}
            onOpenShiftOverride={(dateStr) =>
              setShiftModalState({ isOpen: true, dateStr })
            }
            onLoadExamplePlan={handleLoadExamplePlan}
          />
        )}

        {activeTab === 'financeiro' && (
          <FinanceView
            intersticio={intersticio}
            settings={effectiveSettings}
            shifts={shiftsInCycle}
            extras={extrasInCycle}
            posts={posts}
            summary={financialSummary}
          />
        )}

        {activeTab === 'config' && (
          <SettingsView
            settings={effectiveSettings}
            posts={posts}
            onSaveSettings={saveSettings}
            onCreatePost={createPost}
            onUpdatePost={updatePost}
            onDeletePost={deletePost}
          />
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (Natural Thumb Zone, <=15% Sticky Cap) */}
      <nav
        aria-label="Navegação principal"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 no-print pb-safe"
      >
        <div className="grid grid-cols-5 h-[58px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 min-h-[44px] transition-colors ${
                  active
                    ? 'text-sky-600 dark:text-sky-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[10px] tracking-tight whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals */}
      <ExtraModal
        isOpen={extraModalState.isOpen}
        mode={extraModalState.mode}
        initialDate={extraModalState.initialDate}
        editingExtra={extraModalState.editingExtra}
        posts={posts}
        settings={effectiveSettings}
        hasRegularShiftOnDate={hasRegularShiftOnDate}
        onClose={() => setExtraModalState({ isOpen: false, mode: 'create' })}
        onGoToSettings={() => setActiveTab('config')}
        onSaveCreate={async (input) => {
          await createExtra(input);
          showToast(`Extra agendada em ${input.postName}.`);
        }}
        onSaveEdit={async (id, patch) => {
          await updateExtra(id, patch);
          showToast('Extra atualizada.');
        }}
        onConfirmExecute={async (extra, actualHours, executedDateStr) => {
          await executeExtra(extra, actualHours, executedDateStr);
          showToast(`${extra.postName} efetivada (${actualHours}h).`);
        }}
        onDelete={async (id) => {
          await deleteExtra(id);
          showToast('Extra excluída.');
        }}
      />

      <ShiftOverrideModal
        isOpen={shiftModalState.isOpen}
        dateStr={shiftModalState.dateStr}
        calculatedShift={shiftsInCycle.find(
          (s) => s.date === shiftModalState.dateStr || s.coveredDates.includes(shiftModalState.dateStr),
        )}
        existingOverride={overrides[shiftModalState.dateStr]}
        settings={effectiveSettings}
        onClose={() => setShiftModalState((s) => ({ ...s, isOpen: false }))}
        onSave={async (input) => {
          await upsertShiftOverride(input);
          showToast('Ajuste de plantão salvo.');
        }}
        onResetToAuto={async (dateKey) => {
          await removeShiftOverride(dateKey);
          showToast('Plantão restaurado para cálculo automático.');
        }}
      />

      {/* Feedback Toast */}
      {toastMessage && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-4 py-2.5 text-xs font-medium shadow-lg no-print">
          {toastMessage}
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
