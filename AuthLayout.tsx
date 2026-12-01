import { ReactNode, useState } from 'react';
import { ArrowLeft, Dumbbell } from 'lucide-react';
import { ThemeMode } from '../types/app';
import { ThemeToggleButton } from './ThemeToggleButton';

interface AuthLayoutProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  backLabel?: string;
  onBack?: () => void;
  topMeta?: ReactNode;
  children: ReactNode;
}

const HERO_IMAGE_SRC = '/src/assets/images/bon_studio_hero_1796064629333.jpg';

export function AuthLayout({
  theme,
  onToggleTheme,
  backLabel,
  onBack,
  topMeta,
  children,
}: AuthLayoutProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className="min-h-screen w-full bg-white dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 transition-colors duration-200 lg:grid lg:grid-cols-12">
      {/* Desktop Left Visual Editorial Panel */}
      <aside className="hidden lg:flex lg:col-span-5 relative overflow-hidden bg-[#181A1E] flex-col justify-between p-10 border-r border-zinc-200/80 dark:border-zinc-800/80">
        {!imgError ? (
          <img
            src={HERO_IMAGE_SRC}
            alt="B:ON 피트니스 스튜디오 전경"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="absolute inset-0 w-full h-full object-cover opacity-80"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1C1E22] via-[#141518] to-[#1F2418] flex items-center justify-center">
            <Dumbbell className="w-24 h-24 text-[#B8FF2A]/20" aria-hidden="true" />
          </div>
        )}

        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#111215]/95 via-[#111215]/45 to-[#111215]/55"
        />

        <div className="relative z-10 flex items-center gap-3">
          <span className="inline-block w-2.5 h-2.5 rounded-sm bg-[#B8FF2A]" aria-hidden="true" />
          <span className="font-display text-sm font-semibold tracking-wide text-zinc-200">
            B:ON FITNESS PLATFORM
          </span>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <h2 className="font-display text-3xl xl:text-4xl font-bold tracking-tight text-white leading-snug text-balance">
            트레이너와 회원이 연결되는
            <br />
            가장 직관적인 움직임의 시작
          </h2>
          <p className="text-sm xl:text-[15px] leading-relaxed text-zinc-300">
            수업 스케줄부터 운동 일지, 식단 피드백까지 한 곳에서 간편하게 관리하세요.
            오늘도 몸의 스위치를 켜는 시간입니다.
          </p>
          <div className="pt-4 border-t border-white/15 flex items-center gap-4 text-xs text-zinc-300">
            <span>실시간 수업 스케줄</span>
            <span aria-hidden="true">·</span>
            <span>맞춤형 운동 기록</span>
            <span aria-hidden="true">·</span>
            <span>1:1 트레이너 연동</span>
          </div>
        </div>
      </aside>

      {/* Main Content Area (Mobile & Desktop Right) */}
      <main className="lg:col-span-7 min-h-screen flex flex-col">
        {/* Top Utility Bar */}
        <header className="w-full px-5 sm:px-8 lg:px-12 pt-5 pb-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="min-h-[44px] px-3 -ml-3 inline-flex items-center gap-2 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-[#1E2025] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{backLabel || '뒤로 가기'}</span>
              </button>
            )}
            {topMeta}
          </div>

          <div className="ml-auto shrink-0">
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />
          </div>
        </header>

        {/* Centered Form Viewport */}
        <div className="flex-1 flex items-center justify-center px-5 sm:px-8 lg:px-12 py-8 sm:py-12">
          <div className="w-full max-w-[460px]">{children}</div>
        </div>
      </main>
    </div>
  );
}
