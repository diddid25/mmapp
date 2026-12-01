import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Play,
} from 'lucide-react';
import { loginWithFirebase, mapFirebaseAuthError } from '../services/authService';
import { SessionInfo, ThemeMode } from '../types/app';
import { AuthLayout } from '../components/AuthLayout';
import { BrandLogo } from '../components/BrandLogo';

interface LoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigateSignup: () => void;
  onEnterDemoDashboard: () => void;
  onLoginSuccess: (session: SessionInfo) => void;
  bannerNotice?: string | null;
  onDismissBanner?: () => void;
}

export function LoginScreen({
  theme,
  onToggleTheme,
  onNavigateSignup,
  onEnterDemoDashboard,
  onLoginSuccess,
  bannerNotice,
  onDismissBanner,
}: LoginScreenProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isLoggingIn) return;

    const trimmedEmail = email.trim();

    if (!trimmedEmail) {
      setErrorMessage('이메일 주소를 입력해 주세요.');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(trimmedEmail)) {
      setErrorMessage('올바른 이메일 형식을 입력해 주세요.');
      return;
    }

    if (!password) {
      setErrorMessage('비밀번호를 입력해 주세요.');
      return;
    }

    setErrorMessage(null);
    setIsLoggingIn(true);

    try {
      const nextSession = await loginWithFirebase(trimmedEmail, password);
      onLoginSuccess(nextSession);
    } catch (error) {
      setErrorMessage(mapFirebaseAuthError(error));
    } finally {
      setIsLoggingIn(false);
    }
  };

  return (
    <AuthLayout theme={theme} onToggleTheme={onToggleTheme}>
      <div className="space-y-8">
        {/* Branding Header */}
        <div className="space-y-2.5">
          <BrandLogo size="lg" />
          <p className="text-base sm:text-lg font-medium text-zinc-600 dark:text-zinc-300 tracking-tight">
            몸의 스위치를 켜다
          </p>
        </div>

        {/* Signup / Info Notice Banner */}
        {bannerNotice && (
          <div
            role="status"
            className="flex items-start justify-between gap-3 p-4 rounded-2xl bg-[#F4FDE8] dark:bg-[#1E2614] border border-[#BEF264] dark:border-[#4D7C0F]/60 text-sm text-zinc-800 dark:text-zinc-100"
          >
            <div className="flex items-start gap-2.5">
              <CheckCircle2
                className="w-5 h-5 text-[#4D7C0F] dark:text-[#B8FF2A] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span className="leading-snug">{bannerNotice}</span>
            </div>
            {onDismissBanner && (
              <button
                type="button"
                onClick={onDismissBanner}
                className="text-xs font-medium text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200 shrink-0"
              >
                닫기
              </button>
            )}
          </div>
        )}

        {/* Login Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="login-email"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
            >
              이메일
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                if (errorMessage) setErrorMessage(null);
              }}
              placeholder="name@example.com"
              className="w-full min-h-[48px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#1C1E23] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-[15px] focus:outline-none focus:bg-white dark:focus:bg-[#202329] focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25 transition-colors"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="login-password"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
            >
              비밀번호
            </label>
            <div className="relative">
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="비밀번호를 입력하세요"
                className="w-full min-h-[48px] pl-4 pr-12 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#1C1E23] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-[15px] focus:outline-none focus:bg-white dark:focus:bg-[#202329] focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25 transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? '비밀번호 숨기기' : '비밀번호 표시'}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-700/50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
              >
                {showPassword ? (
                  <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                ) : (
                  <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400 pt-0.5"
            >
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Primary & Secondary Actions */}
          <div className="pt-2 space-y-3">
            <button
              type="submit"
              disabled={isLoggingIn}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-[#111315] font-semibold text-[15px] border border-[#96E00E] transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65A30D] focus-visible:ring-offset-2 dark:focus-visible:ring-offset-[#141518]"
            >
              {isLoggingIn ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>로그인 중...</span>
                </>
              ) : (
                <>
                  <span>로그인</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onNavigateSignup}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#1C1E23] hover:bg-zinc-50 dark:hover:bg-[#23262C] text-zinc-900 dark:text-zinc-100 font-semibold text-[15px] transition-colors duration-150 inline-flex items-center justify-center whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
            >
              회원가입
            </button>
          </div>
        </form>

        {/* Divider */}
        <div className="relative flex items-center py-1">
          <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
          <span className="px-3 text-xs font-medium text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
            또는 빠른 미리보기
          </span>
          <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
        </div>

        {/* Prominent Demo Preview CTA */}
        <div className="space-y-2">
          <button
            type="button"
            onClick={onEnterDemoDashboard}
            className="w-full min-h-[50px] px-5 py-3 rounded-xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 font-semibold text-[15px] transition-all duration-150 inline-flex items-center justify-center gap-2.5 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
          >
            <Play className="w-4 h-4 fill-current text-[#B8FF2A] dark:text-[#65A30D]" aria-hidden="true" />
            <span>화면 체험하기</span>
          </button>
          <p className="text-center text-xs text-zinc-500 dark:text-zinc-400">
            별도 로그인 없이 B:ON 대시보드 레이아웃을 바로 둘러볼 수 있습니다.
          </p>
        </div>
      </div>
    </AuthLayout>
  );
}
