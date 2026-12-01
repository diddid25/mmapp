import { Moon, Sun } from 'lucide-react';
import { ThemeMode } from '../types/app';

interface ThemeToggleButtonProps {
  theme: ThemeMode;
  onToggle: () => void;
}

export function ThemeToggleButton({ theme, onToggle }: ThemeToggleButtonProps) {
  const isDark = theme === 'dark';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
      title={isDark ? '라이트 모드로 전환' : '다크 모드로 전환'}
      className="min-h-[44px] min-w-[44px] px-3 inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#1E2025] text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930] hover:border-zinc-300 dark:hover:border-zinc-600 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16] whitespace-nowrap shrink-0"
    >
      {isDark ? (
        <>
          <Sun className="w-[18px] h-[18px] text-[#B8FF2A]" aria-hidden="true" />
          <span className="hidden sm:inline text-xs font-medium text-zinc-200">라이트</span>
        </>
      ) : (
        <>
          <Moon className="w-[18px] h-[18px] text-zinc-700" aria-hidden="true" />
          <span className="hidden sm:inline text-xs font-medium text-zinc-700">다크</span>
        </>
      )}
    </button>
  );
}
