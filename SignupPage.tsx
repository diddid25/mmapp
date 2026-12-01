import { FormEvent, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Dumbbell,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  User,
} from 'lucide-react';
import {
  mapFirebaseAuthError,
  registerMemberWithFirebase,
  registerTrainerWithFirebase,
} from '../services/authService';
import { lookupTrainerByCode } from '../services/workspaceService';
import { ScreenRoute, ThemeMode } from '../types/app';
import { AuthLayout } from '../components/AuthLayout';

interface SignupFlowProps {
  route: Extract<
    ScreenRoute,
    'signup-role' | 'signup-trainer' | 'signup-member-info' | 'signup-member-code'
  >;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigate: (route: ScreenRoute) => void;
  onCompleteSignup: (noticeMessage: string) => void;
}

interface TrainerFormState {
  name: string;
  email: string;
  password: string;
  passwordConfirm: string;
  birthdate: string;
  phone: string;
  centerName: string;
}

interface MemberFormState {
  name: string;
  email: string;
  password: string;
  passwordConfirm: string;
  birthdate: string;
  phone: string;
  gender: 'male' | 'female' | '';
}

const TRAINER_AVATAR_SRC = `${import.meta.env.BASE_URL}src/assets/images/trainer_kim_avatar_1796064629153.jpg`;

function formatPhoneNumber(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}`;
}

function generateTrainerCode(): string {
  const digits = '0123456789';
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const chars = [
    digits[Math.floor(Math.random() * digits.length)],
    digits[Math.floor(Math.random() * digits.length)],
    digits[Math.floor(Math.random() * digits.length)],
    letters[Math.floor(Math.random() * letters.length)],
  ];
  return `TR-${chars.join('')}`;
}

export function SignupFlow({
  route,
  theme,
  onToggleTheme,
  onNavigate,
  onCompleteSignup,
}: SignupFlowProps) {
  const [trainerForm, setTrainerForm] = useState<TrainerFormState>({
    name: '',
    email: '',
    password: '',
    passwordConfirm: '',
    birthdate: '',
    phone: '',
    centerName: '',
  });

  const [memberForm, setMemberForm] = useState<MemberFormState>({
    name: '',
    email: '',
    password: '',
    passwordConfirm: '',
    birthdate: '',
    phone: '',
    gender: '',
  });

  const [showTrainerPw, setShowTrainerPw] = useState(false);
  const [showTrainerPwConfirm, setShowTrainerPwConfirm] = useState(false);
  const [showMemberPw, setShowMemberPw] = useState(false);
  const [showMemberPwConfirm, setShowMemberPwConfirm] = useState(false);

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Trainer completion modal state
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [codeCopied, setCodeCopied] = useState(false);

  // Member trainer-code step state
  const [trainerCodeInput, setTrainerCodeInput] = useState('');
  const [verifiedTrainer, setVerifiedTrainer] = useState<{
    code: string;
    name: string;
    center: string;
  } | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const [memberCompletedModal, setMemberCompletedModal] = useState(false);

  const handleBack = () => {
    setFormError(null);
    setCodeError(null);
    if (route === 'signup-role') {
      onNavigate('login');
    } else if (route === 'signup-trainer' || route === 'signup-member-info') {
      onNavigate('signup-role');
    } else if (route === 'signup-member-code') {
      onNavigate('signup-member-info');
    }
  };

  const backLabel = route === 'signup-role' ? '로그인으로 돌아가기' : '이전 단계';

  const stepMeta = (() => {
    if (route === 'signup-role') return { current: 1, total: 2, label: '가입 목적 선택' };
    if (route === 'signup-trainer') return { current: 2, total: 2, label: '트레이너 정보 입력' };
    if (route === 'signup-member-info') return { current: 2, total: 3, label: '기본 정보 입력' };
    return { current: 3, total: 3, label: '트레이너 연동' };
  })();

  const validateEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleTrainerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!trainerForm.name.trim()) {
      setFormError('이름을 입력해 주세요.');
      return;
    }
    if (!validateEmail(trainerForm.email)) {
      setFormError('올바른 이메일 주소를 입력해 주세요.');
      return;
    }
    if (trainerForm.password.length < 6) {
      setFormError('비밀번호는 6자 이상으로 설정해 주세요.');
      return;
    }
    if (trainerForm.password !== trainerForm.passwordConfirm) {
      setFormError('비밀번호가 일치하지 않습니다.');
      return;
    }
    if (!trainerForm.birthdate) {
      setFormError('생년월일을 선택해 주세요.');
      return;
    }
    if (trainerForm.phone.replace(/\D/g, '').length < 10) {
      setFormError('유효한 전화번호를 입력해 주세요.');
      return;
    }

    setFormError(null);
    setIsSubmitting(true);
    const issuedCode = generateTrainerCode();

    try {
      await registerTrainerWithFirebase({
        name: trainerForm.name,
        email: trainerForm.email,
        password: trainerForm.password,
        birthdate: trainerForm.birthdate,
        phone: trainerForm.phone,
        centerName: trainerForm.centerName,
        trainerCode: issuedCode,
      });
      setCodeCopied(false);
      setGeneratedCode(issuedCode);
    } catch (error) {
      setFormError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMemberInfoSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!memberForm.name.trim()) {
      setFormError('이름을 입력해 주세요.');
      return;
    }
    if (!validateEmail(memberForm.email)) {
      setFormError('올바른 이메일 주소를 입력해 주세요.');
      return;
    }
    if (memberForm.password.length < 6) {
      setFormError('비밀번호는 6자 이상으로 설정해 주세요.');
      return;
    }
    if (memberForm.password !== memberForm.passwordConfirm) {
      setFormError('비밀번호가 일치하지 않습니다.');
      return;
    }
    if (!memberForm.birthdate) {
      setFormError('생년월일을 선택해 주세요.');
      return;
    }
    if (memberForm.phone.replace(/\D/g, '').length < 10) {
      setFormError('유효한 전화번호를 입력해 주세요.');
      return;
    }
    if (!memberForm.gender) {
      setFormError('성별을 선택해 주세요.');
      return;
    }

    setFormError(null);
    onNavigate('signup-member-code');
  };

  const handleVerifyTrainerCode = async () => {
    const trimmed = trainerCodeInput.trim().toUpperCase();
    if (!trimmed) {
      setCodeError('담당 트레이너의 고유 코드를 입력해 주세요.');
      setVerifiedTrainer(null);
      return;
    }

    setCodeError(null);
    setIsVerifyingCode(true);
    try {
      const matched = await lookupTrainerByCode(trimmed);
      if (!matched) {
        setVerifiedTrainer(null);
        setCodeError(
          '등록되지 않은 트레이너 코드입니다. 코드를 다시 확인해 주세요. (테스트: TR-892A)',
        );
        return;
      }
      setVerifiedTrainer({
        code: matched.code,
        name: matched.name,
        center: matched.centerName,
      });
    } catch {
      setVerifiedTrainer(null);
      setCodeError('트레이너 코드 조회 중 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleCompleteMemberSignup = async () => {
    if (!verifiedTrainer || isSubmitting) return;

    setCodeError(null);
    setIsSubmitting(true);

    try {
      await registerMemberWithFirebase({
        name: memberForm.name,
        email: memberForm.email,
        password: memberForm.password,
        birthdate: memberForm.birthdate,
        phone: memberForm.phone,
        gender: memberForm.gender,
        assignedTrainerCode: verifiedTrainer.code,
        assignedTrainerName: verifiedTrainer.name,
        centerName: verifiedTrainer.center,
      });
      setMemberCompletedModal(true);
    } catch (error) {
      setCodeError(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode);
      setCodeCopied(true);
      setTimeout(() => setCodeCopied(false), 2000);
    } catch {
      setCodeCopied(true);
    }
  };

  const renderPasswordMatchIndicator = (pw: string, pwConfirm: string) => {
    if (!pwConfirm) return null;
    const isMatch = pw.length > 0 && pw === pwConfirm;
    return (
      <p
        className={`mt-1.5 flex items-center gap-1.5 text-xs font-medium ${
          isMatch
            ? 'text-[#4D7C0F] dark:text-[#B8FF2A]'
            : 'text-red-600 dark:text-red-400'
        }`}
      >
        {isMatch ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>비밀번호가 일치합니다.</span>
          </>
        ) : (
          <>
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>비밀번호가 일치하지 않습니다.</span>
          </>
        )}
      </p>
    );
  };

  const inputBaseClass =
    'w-full min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#1C1E23] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 text-[15px] focus:outline-none focus:bg-white dark:focus:bg-[#202329] focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25 transition-colors';

  return (
    <>
      <AuthLayout
        theme={theme}
        onToggleTheme={onToggleTheme}
        backLabel={backLabel}
        onBack={handleBack}
      >
        <div className="space-y-6">
          {/* Step Progress Bar */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-zinc-500 dark:text-zinc-400">
              <span>{stepMeta.label}</span>
              <span className="font-mono tabular-nums">
                {stepMeta.current} / {stepMeta.total}
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-[#A3E635] dark:bg-[#B8FF2A] transition-all duration-300"
                style={{ width: `${(stepMeta.current / stepMeta.total) * 100}%` }}
              />
            </div>
          </div>

          {/* Step 1: Role Selection */}
          {route === 'signup-role' && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                  어떤 목적으로 사용하시나요?
                </h1>
                <p className="text-sm sm:text-[15px] text-zinc-600 dark:text-zinc-400">
                  사용하실 역할에 맞춰 맞춤형 회원 관리 환경을 준비해 드립니다.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4">
                {/* Card A: Trainer / Admin */}
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    onNavigate('signup-trainer');
                  }}
                  className="group w-full text-left p-5 sm:p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] hover:border-[#84CC16] dark:hover:border-[#B8FF2A] hover:bg-[#FAFFF0] dark:hover:bg-[#1E2318] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 group-hover:bg-[#B8FF2A] text-zinc-800 dark:text-zinc-200 group-hover:text-[#111315] flex items-center justify-center shrink-0 transition-colors">
                        <Dumbbell className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                          트레이너 / 관리자
                        </h2>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          회원을 등록하고 운동 일지 및 스케줄을 관리합니다.
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="w-5 h-5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-[#B8FF2A] group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
                      aria-hidden="true"
                    />
                  </div>
                </button>

                {/* Card B: Member */}
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    onNavigate('signup-member-info');
                  }}
                  className="group w-full text-left p-5 sm:p-6 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] hover:border-[#84CC16] dark:hover:border-[#B8FF2A] hover:bg-[#FAFFF0] dark:hover:bg-[#1E2318] transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-4">
                      <div className="w-12 h-12 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 group-hover:bg-[#B8FF2A] text-zinc-800 dark:text-zinc-200 group-hover:text-[#111315] flex items-center justify-center shrink-0 transition-colors">
                        <User className="w-6 h-6" aria-hidden="true" />
                      </div>
                      <div className="space-y-1.5">
                        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">
                          일반 회원
                        </h2>
                        <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                          담당 트레이너와 연결하여 수업 및 식단 관리를 받습니다.
                        </p>
                      </div>
                    </div>
                    <ArrowRight
                      className="w-5 h-5 text-zinc-400 group-hover:text-zinc-900 dark:group-hover:text-[#B8FF2A] group-hover:translate-x-0.5 transition-all shrink-0 mt-1"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </div>
            </div>
          )}

          {/* Step 2-A: Trainer Signup Form */}
          {route === 'signup-trainer' && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  트레이너 회원가입
                </h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  가입 완료 시 회원 연동에 사용할 고유 트레이너 코드가 즉시 발급됩니다.
                </p>
              </div>

              <form onSubmit={handleTrainerSubmit} noValidate className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="trainer-name"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      이름 <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="trainer-name"
                      type="text"
                      value={trainerForm.name}
                      onChange={(e) => {
                        setTrainerForm({ ...trainerForm, name: e.target.value });
                        if (formError) setFormError(null);
                      }}
                      placeholder="김민수"
                      className={inputBaseClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="trainer-birth"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      생년월일 <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="trainer-birth"
                      type="date"
                      value={trainerForm.birthdate}
                      onChange={(e) => {
                        setTrainerForm({ ...trainerForm, birthdate: e.target.value });
                        if (formError) setFormError(null);
                      }}
                      className={`${inputBaseClass} tabular-nums`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="trainer-email"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    이메일 <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="trainer-email"
                    type="email"
                    value={trainerForm.email}
                    onChange={(e) => {
                      setTrainerForm({ ...trainerForm, email: e.target.value });
                      if (formError) setFormError(null);
                    }}
                    placeholder="trainer@bonfitness.kr"
                    className={inputBaseClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="trainer-phone"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    전화번호 <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="trainer-phone"
                    type="tel"
                    inputMode="numeric"
                    value={trainerForm.phone}
                    onChange={(e) => {
                      setTrainerForm({
                        ...trainerForm,
                        phone: formatPhoneNumber(e.target.value),
                      });
                      if (formError) setFormError(null);
                    }}
                    placeholder="010-0000-0000"
                    className={`${inputBaseClass} tabular-nums`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="trainer-pw"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    비밀번호 <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="trainer-pw"
                      type={showTrainerPw ? 'text' : 'password'}
                      value={trainerForm.password}
                      onChange={(e) => {
                        setTrainerForm({ ...trainerForm, password: e.target.value });
                        if (formError) setFormError(null);
                      }}
                      placeholder="6자 이상 입력"
                      className={`${inputBaseClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowTrainerPw((v) => !v)}
                      aria-label={showTrainerPw ? '비밀번호 숨기기' : '비밀번호 표시'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                    >
                      {showTrainerPw ? (
                        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="trainer-pw-confirm"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    비밀번호 확인 <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="trainer-pw-confirm"
                      type={showTrainerPwConfirm ? 'text' : 'password'}
                      value={trainerForm.passwordConfirm}
                      onChange={(e) => {
                        setTrainerForm({
                          ...trainerForm,
                          passwordConfirm: e.target.value,
                        });
                        if (formError) setFormError(null);
                      }}
                      placeholder="비밀번호를 다시 입력하세요"
                      className={`${inputBaseClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowTrainerPwConfirm((v) => !v)}
                      aria-label={
                        showTrainerPwConfirm ? '비밀번호 확인 숨기기' : '비밀번호 확인 표시'
                      }
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                    >
                      {showTrainerPwConfirm ? (
                        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {renderPasswordMatchIndicator(
                    trainerForm.password,
                    trainerForm.passwordConfirm,
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="trainer-center"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    소속 센터명{' '}
                    <span className="text-xs font-normal text-zinc-400 dark:text-zinc-500">
                      (선택 사항)
                    </span>
                  </label>
                  <input
                    id="trainer-center"
                    type="text"
                    value={trainerForm.centerName}
                    onChange={(e) =>
                      setTrainerForm({ ...trainerForm, centerName: e.target.value })
                    }
                    placeholder="예: 비온 피트니스 강남점"
                    className={inputBaseClass}
                  />
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400 pt-1"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.99] disabled:opacity-60 disabled:cursor-not-allowed text-[#111315] font-semibold text-[15px] border border-[#96E00E] transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65A30D]"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Firebase 계정 등록 중...</span>
                      </>
                    ) : (
                      <>
                        <span>가입 완료</span>
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Step 2-B (1/2): Member Basic Info Form */}
          {route === 'signup-member-info' && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  일반 회원 가입
                </h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  기본 정보를 입력한 뒤 다음 단계에서 담당 트레이너를 연동합니다.
                </p>
              </div>

              <form onSubmit={handleMemberInfoSubmit} noValidate className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label
                      htmlFor="member-name"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      이름 <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="member-name"
                      type="text"
                      value={memberForm.name}
                      onChange={(e) => {
                        setMemberForm({ ...memberForm, name: e.target.value });
                        if (formError) setFormError(null);
                      }}
                      placeholder="홍길동"
                      className={inputBaseClass}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="member-birth"
                      className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                    >
                      생년월일 <span className="text-red-500">*</span>
                    </label>
                    <input
                      id="member-birth"
                      type="date"
                      value={memberForm.birthdate}
                      onChange={(e) => {
                        setMemberForm({ ...memberForm, birthdate: e.target.value });
                        if (formError) setFormError(null);
                      }}
                      className={`${inputBaseClass} tabular-nums`}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="member-email"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    이메일 <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="member-email"
                    type="email"
                    value={memberForm.email}
                    onChange={(e) => {
                      setMemberForm({ ...memberForm, email: e.target.value });
                      if (formError) setFormError(null);
                    }}
                    placeholder="member@example.com"
                    className={inputBaseClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="member-phone"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    전화번호 <span className="text-red-500">*</span>
                  </label>
                  <input
                    id="member-phone"
                    type="tel"
                    inputMode="numeric"
                    value={memberForm.phone}
                    onChange={(e) => {
                      setMemberForm({
                        ...memberForm,
                        phone: formatPhoneNumber(e.target.value),
                      });
                      if (formError) setFormError(null);
                    }}
                    placeholder="010-0000-0000"
                    className={`${inputBaseClass} tabular-nums`}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="member-pw"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    비밀번호 <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="member-pw"
                      type={showMemberPw ? 'text' : 'password'}
                      value={memberForm.password}
                      onChange={(e) => {
                        setMemberForm({ ...memberForm, password: e.target.value });
                        if (formError) setFormError(null);
                      }}
                      placeholder="6자 이상 입력"
                      className={`${inputBaseClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowMemberPw((v) => !v)}
                      aria-label={showMemberPw ? '비밀번호 숨기기' : '비밀번호 표시'}
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                    >
                      {showMemberPw ? (
                        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="member-pw-confirm"
                    className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                  >
                    비밀번호 확인 <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="member-pw-confirm"
                      type={showMemberPwConfirm ? 'text' : 'password'}
                      value={memberForm.passwordConfirm}
                      onChange={(e) => {
                        setMemberForm({
                          ...memberForm,
                          passwordConfirm: e.target.value,
                        });
                        if (formError) setFormError(null);
                      }}
                      placeholder="비밀번호를 다시 입력하세요"
                      className={`${inputBaseClass} pr-12`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowMemberPwConfirm((v) => !v)}
                      aria-label={
                        showMemberPwConfirm ? '비밀번호 확인 숨기기' : '비밀번호 확인 표시'
                      }
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200"
                    >
                      {showMemberPwConfirm ? (
                        <EyeOff className="w-[18px] h-[18px]" aria-hidden="true" />
                      ) : (
                        <Eye className="w-[18px] h-[18px]" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                  {renderPasswordMatchIndicator(
                    memberForm.password,
                    memberForm.passwordConfirm,
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="block text-sm font-medium text-zinc-700 dark:text-zinc-200">
                    성별 <span className="text-red-500">*</span>
                  </span>
                  <div className="grid grid-cols-2 gap-3" role="group" aria-label="성별 선택">
                    <button
                      type="button"
                      onClick={() => {
                        setMemberForm({ ...memberForm, gender: 'male' });
                        if (formError) setFormError(null);
                      }}
                      className={`min-h-[46px] rounded-xl border font-medium text-[15px] transition-colors ${
                        memberForm.gender === 'male'
                          ? 'bg-[#B8FF2A] border-[#84CC16] text-[#111315] font-semibold'
                          : 'border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#1C1E23] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#23262C]'
                      }`}
                    >
                      남성
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMemberForm({ ...memberForm, gender: 'female' });
                        if (formError) setFormError(null);
                      }}
                      className={`min-h-[46px] rounded-xl border font-medium text-[15px] transition-colors ${
                        memberForm.gender === 'female'
                          ? 'bg-[#B8FF2A] border-[#84CC16] text-[#111315] font-semibold'
                          : 'border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#1C1E23] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-[#23262C]'
                      }`}
                    >
                      여성
                    </button>
                  </div>
                </div>

                {formError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400 pt-1"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="pt-2">
                  <button
                    type="submit"
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.99] text-[#111315] font-semibold text-[15px] border border-[#96E00E] transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65A30D]"
                  >
                    <span>다음</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Step 2-B (2/2): Trainer Code Connection */}
          {route === 'signup-member-code' && (
            <div className="space-y-6">
              <div className="space-y-1.5">
                <h1 className="font-display text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50 text-balance">
                  담당 트레이너의 고유 코드를 입력해 주세요.
                </h1>
                <p className="text-sm text-zinc-600 dark:text-zinc-400">
                  트레이너에게 전달받은 6자리 코드(예: TR-892A)를 입력하면 담당 트레이너와 연결됩니다.
                </p>
              </div>

              <div className="space-y-3">
                <label
                  htmlFor="trainer-code-input"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                >
                  트레이너 고유 코드
                </label>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <div className="relative flex-1">
                    <KeyRound
                      className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="trainer-code-input"
                      type="text"
                      value={trainerCodeInput}
                      onChange={(e) => {
                        setTrainerCodeInput(e.target.value.toUpperCase());
                        if (codeError) setCodeError(null);
                      }}
                      placeholder="예: TR-892A"
                      className={`${inputBaseClass} pl-10 font-mono uppercase tracking-wider`}
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isVerifyingCode}
                    onClick={() => void handleVerifyTrainerCode()}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-60 text-white dark:text-zinc-900 font-semibold text-sm transition-colors whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                  >
                    {isVerifyingCode ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>확인 중...</span>
                      </>
                    ) : (
                      '코드 확인'
                    )}
                  </button>
                </div>

                {codeError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{codeError}</span>
                  </div>
                )}
              </div>

              {/* Verified Trainer Confirmation Card */}
              {verifiedTrainer && (
                <div className="p-5 rounded-2xl border border-[#A3E635] dark:border-[#65A30D] bg-[#F7FEE7] dark:bg-[#1B2214] space-y-4">
                  <div className="flex items-center gap-4">
                    {!avatarError ? (
                      <img
                        src={TRAINER_AVATAR_SRC}
                        alt={`${verifiedTrainer.name} 트레이너 프로필 사진`}
                        referrerPolicy="no-referrer"
                        onError={() => setAvatarError(true)}
                        className="w-14 h-14 rounded-full object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                      />
                    ) : (
                      <div className="w-14 h-14 rounded-full bg-[#B8FF2A] text-[#111315] font-bold text-base flex items-center justify-center shrink-0">
                        {verifiedTrainer.name.slice(0, 2)}
                      </div>
                    )}

                    <div className="min-w-0 space-y-1">
                      <p className="text-[15px] font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                        {verifiedTrainer.name} 트레이너 ({verifiedTrainer.center})님이 맞나요?
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {verifiedTrainer.center}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">코드 {verifiedTrainer.code}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2">
                <button
                  type="button"
                  disabled={!verifiedTrainer || isSubmitting}
                  onClick={handleCompleteMemberSignup}
                  className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-[15px] transition-all duration-150 inline-flex items-center justify-center gap-2 whitespace-nowrap ${
                    verifiedTrainer && !isSubmitting
                      ? 'bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.99] text-[#111315] border border-[#96E00E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65A30D]'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 border border-zinc-200 dark:border-zinc-800 cursor-not-allowed'
                  }`}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Firebase 계정 등록 중...</span>
                    </>
                  ) : (
                    <>
                      <span>연동하고 시작하기</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </AuthLayout>

      {/* Trainer Signup Completion Modal (Shows Generated Code) */}
      {generatedCode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="trainer-code-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-6 sm:p-7 space-y-6 shadow-xl">
            <div className="space-y-2 text-center">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#B8FF2A] text-[#111315] flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2
                id="trainer-code-modal-title"
                className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50"
              >
                트레이너 가입이 완료되었습니다
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                아래 고유 코드를 회원에게 공유해 주세요.
                <br />
                회원이 가입 시 코드를 입력하면 자동으로 연동됩니다.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#141518] border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
              <div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">발급된 트레이너 코드</p>
                <p className="font-mono text-2xl font-bold tracking-widest text-zinc-900 dark:text-[#B8FF2A] mt-0.5">
                  {generatedCode}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyCode}
                className="min-h-[40px] px-3.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-xs font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-[#262930] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
              >
                {codeCopied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#B8FF2A]" aria-hidden="true" />
                    <span>복사됨</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>복사</span>
                  </>
                )}
              </button>
            </div>

            <button
              type="button"
              onClick={() => {
                const code = generatedCode;
                setGeneratedCode(null);
                onCompleteSignup(
                  `트레이너 가입이 완료되었습니다. (고유 코드: ${code}) 로그인해 주세요.`,
                );
              }}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] font-semibold text-[15px] border border-[#96E00E] transition-colors"
            >
              확인
            </button>
          </div>
        </div>
      )}

      {/* Member Signup Completion Modal */}
      {memberCompletedModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-complete-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-6 sm:p-7 space-y-6 shadow-xl">
            <div className="space-y-2 text-center">
              <div className="mx-auto w-12 h-12 rounded-2xl bg-[#B8FF2A] text-[#111315] flex items-center justify-center">
                <CheckCircle2 className="w-6 h-6" aria-hidden="true" />
              </div>
              <h2
                id="member-complete-modal-title"
                className="font-display text-xl font-bold text-zinc-900 dark:text-zinc-50"
              >
                회원가입 및 연동 완료
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
                김민수 트레이너 (비온 피트니스 강남점)님과 연동되었습니다.
                <br />
                로그인 후 B:ON 서비스를 이용해 보세요.
              </p>
            </div>

            <button
              type="button"
              onClick={() => {
                setMemberCompletedModal(false);
                onCompleteSignup(
                  '회원가입 및 김민수 트레이너 연동이 완료되었습니다. 로그인해 주세요.',
                );
              }}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] font-semibold text-[15px] border border-[#96E00E] transition-colors"
            >
              로그인 화면으로 이동
            </button>
          </div>
        </div>
      )}
    </>
  );
}
