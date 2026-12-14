import type { PostColor } from '../types';

export const POST_COLOR_MAP: Record<
  PostColor,
  {
    label: string;
    dot: string;
    bar: string;
    subtleBg: string;
    text: string;
    border: string;
  }
> = {
  blue: {
    label: 'Azul',
    dot: 'bg-sky-500',
    bar: 'bg-sky-600 dark:bg-sky-500',
    subtleBg: 'bg-sky-50 dark:bg-sky-950/50',
    text: 'text-sky-700 dark:text-sky-300',
    border: 'border-sky-200 dark:border-sky-800',
  },
  emerald: {
    label: 'Esmeralda',
    dot: 'bg-emerald-500',
    bar: 'bg-emerald-600 dark:bg-emerald-500',
    subtleBg: 'bg-emerald-50 dark:bg-emerald-950/50',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800',
  },
  amber: {
    label: 'Âmbar',
    dot: 'bg-amber-500',
    bar: 'bg-amber-500 dark:bg-amber-400',
    subtleBg: 'bg-amber-50 dark:bg-amber-950/50',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800',
  },
  violet: {
    label: 'Violeta',
    dot: 'bg-violet-500',
    bar: 'bg-violet-600 dark:bg-violet-500',
    subtleBg: 'bg-violet-50 dark:bg-violet-950/50',
    text: 'text-violet-700 dark:text-violet-300',
    border: 'border-violet-200 dark:border-violet-800',
  },
  rose: {
    label: 'Rosa',
    dot: 'bg-rose-500',
    bar: 'bg-rose-600 dark:bg-rose-500',
    subtleBg: 'bg-rose-50 dark:bg-rose-950/50',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800',
  },
  cyan: {
    label: 'Ciano',
    dot: 'bg-cyan-500',
    bar: 'bg-cyan-600 dark:bg-cyan-500',
    subtleBg: 'bg-cyan-50 dark:bg-cyan-950/50',
    text: 'text-cyan-700 dark:text-cyan-300',
    border: 'border-cyan-200 dark:border-cyan-800',
  },
  slate: {
    label: 'Grafite',
    dot: 'bg-slate-500',
    bar: 'bg-slate-600 dark:bg-slate-400',
    subtleBg: 'bg-slate-100 dark:bg-slate-800/60',
    text: 'text-slate-700 dark:text-slate-300',
    border: 'border-slate-200 dark:border-slate-700',
  },
};
