import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Building2,
  CalendarRange,
  Check,
  Clock,
  Copy,
  LogOut,
  Mail,
  ShieldAlert,
} from 'lucide-react';
import {
  BOOKING_HORIZON_OPTIONS,
  CANCELLATION_RULE_OPTIONS,
  DayOfWeek,
  ORDERED_DAYS,
  TrainerOperatingSettings,
} from '../types/settings';

interface MyPageViewProps {
  trainerName: string;
  trainerEmail: string;
  inviteCode: string;
  codeCopiedRecently: boolean;
  onCopyInviteCode: () => void;
  onLogout: () => void;
  operatingSettings: TrainerOperatingSettings;
  onSaveOperatingSettings: (nextSettings: TrainerOperatingSettings) => void;
}

const TIME_OPTIONS: string[] = (() => {
  const list: string[] = [];
  for (let h = 8; h <= 22; h += 1) {
    list.push(`${String(h).padStart(2, '0')}:00`);
    if (h < 22) {
      list.push(`${String(h).padStart(2, '0')}:30`);
    }
  }
  return list;
})();

export function MyPageView({
  trainerName,
  trainerEmail,
  inviteCode,
  codeCopiedRecently,
  onCopyInviteCode,
  onLogout,
  operatingSettings,
  onSaveOperatingSettings,
}: MyPageViewProps) {
  const [draft, setDraft] = useState<TrainerOperatingSettings>(operatingSettings);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    setDraft(operatingSettings);
  }, [operatingSettings]);

  const handleToggleWorkingDay = (day: DayOfWeek) => {
    setDraft((prev) => ({
      ...prev,
      weeklySchedule: {
        ...prev.weeklySchedule,
        [day]: {
          ...prev.weeklySchedule[day],
          isWorking: !prev.weeklySchedule[day].isWorking,
        },
      },
    }));
    if (validationError) setValidationError(null);
  };

  const handleDayTimeChange = (
    day: DayOfWeek,
    field: 'startTime' | 'endTime',
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      weeklySchedule: {
        ...prev.weeklySchedule,
        [day]: {
          ...prev.weeklySchedule[day],
          [field]: value,
        },
      },
    }));
    if (validationError) setValidationError(null);
  };

  const handleSaveAll = () => {
    // Validate working hours
    for (const item of ORDERED_DAYS) {
      const rule = draft.weeklySchedule[item.day];
      if (rule.isWorking && rule.startTime >= rule.endTime) {
        setValidationError(
          `${item.label} 종료 시간은 시작 시간보다 늦어야 합니다.`,
        );
        return;
      }
    }

    if (
      draft.lunchBreak.enabled &&
      draft.lunchBreak.startTime >= draft.lunchBreak.endTime
    ) {
      setValidationError(
        '점심/휴게 종료 시간은 시작 시간보다 늦어야 합니다.',
      );
      return;
    }

    const hasAnyWorkingDay = ORDERED_DAYS.some(
      (item) => draft.weeklySchedule[item.day].isWorking,
    );
    if (!hasAnyWorkingDay) {
      setValidationError('최소 1개 이상의 근무 요일을 선택해 주세요.');
      return;
    }

    setValidationError(null);
    onSaveOperatingSettings(draft);
  };

  return (
    <div className="space-y-6">
      {/* ① Trainer Profile & Invite Code Summary Card */}
      <section
        aria-label="트레이너 프로필 요약"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8FF2A]">
                트레이너 프로필
              </p>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                {trainerName} 트레이너
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300">
              <span className="inline-flex items-center gap-1.5">
                <Building2 className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                {draft.centerName}
              </span>
              <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                ·
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Mail className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                {trainerEmail}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="self-start min-h-[42px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#141518] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs sm:text-sm font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors"
          >
            <LogOut className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
            <span>로그아웃</span>
          </button>
        </div>

        {/* Invite Code Bar */}
        <div className="pt-4 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
              회원 연동용 고유 초대 코드
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              신규 회원이 가입 시 이 코드를 입력하면 자동으로 담당 회원으로 연결됩니다.
            </p>
          </div>

          <button
            type="button"
            onClick={onCopyInviteCode}
            aria-label={`초대 코드 ${inviteCode} 복사하기`}
            className="self-start sm:self-auto min-h-[44px] px-4 py-2 rounded-full border border-[#A3E635] dark:border-[#65A30D] bg-[#F4FDE8] dark:bg-[#1E2614] hover:bg-[#EAFCC9] dark:hover:bg-[#263218] text-zinc-900 dark:text-zinc-50 inline-flex items-center gap-2.5 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
          >
            <span className="text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-300">
              코드:
            </span>
            <span className="font-mono text-sm sm:text-[15px] font-bold tracking-wider text-zinc-900 dark:text-[#B8FF2A]">
              {inviteCode}
            </span>
            {codeCopiedRecently ? (
              <Check
                className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8FF2A]"
                aria-hidden="true"
              />
            ) : (
              <Copy
                className="w-4 h-4 text-zinc-500 dark:text-zinc-300"
                aria-hidden="true"
              />
            )}
          </button>
        </div>
      </section>

      {/* ② Operating Rules Section 1: Reservation & Cancellation Rules */}
      <section
        aria-label="예약 및 취소 규칙 설정"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 flex items-center justify-center text-zinc-700 dark:text-[#B8FF2A] shrink-0">
            <ShieldAlert className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
              1. 예약 및 취소 규칙 설정
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              무료 취소 가능 기한과 회원에게 안내할 공지 문구를 설정합니다.
            </p>
          </div>
        </div>

        <div className="space-y-4 pt-1">
          <div className="space-y-1.5">
            <label
              htmlFor="cancellation-rule-select"
              className="block text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200"
            >
              무료 취소 가능 기준
            </label>
            <select
              id="cancellation-rule-select"
              value={draft.cancellationRule}
              onChange={(e) =>
                setDraft((prev) => ({
                  ...prev,
                  cancellationRule: e.target.value as TrainerOperatingSettings['cancellationRule'],
                }))
              }
              className="w-full min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 text-sm font-medium focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
            >
              {CANCELLATION_RULE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="cancellation-notice-input"
              className="block text-xs sm:text-sm font-medium text-zinc-700 dark:text-zinc-200"
            >
              회원 공지용 추가 안내 문구{' '}
              <span className="text-xs font-normal text-zinc-400 dark:text-zinc-500">
                (선택)
              </span>
            </label>
            <input
              id="cancellation-notice-input"
              type="text"
              value={draft.cancellationNotice}
              onChange={(e) =>
                setDraft((prev) => ({ ...prev, cancellationNotice: e.target.value }))
              }
              placeholder="예: 당일 취소 시 수업 횟수가 정상 차감됩니다."
              className="w-full min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 text-sm focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
            />
          </div>
        </div>
      </section>

      {/* ② Operating Rules Section 2: Weekly Schedule & Lunch Break */}
      <section
        aria-label="요일별 기본 근무 시간 및 휴무 설정"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 flex items-center justify-center text-zinc-700 dark:text-[#B8FF2A] shrink-0">
            <Clock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
              2. 요일별 기본 근무 시간 및 휴무 설정
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              저장 시 일정표의 휴무일, 근무 외 시간, 점심시간이 자동으로 잠금 처리됩니다.
            </p>
          </div>
        </div>

        {/* Mon ~ Sun Rows */}
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
          {ORDERED_DAYS.map(({ day, label }) => {
            const rule = draft.weeklySchedule[day];
            return (
              <div
                key={day}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-center justify-between sm:justify-start gap-4">
                  <span className="w-14 text-sm font-semibold text-zinc-800 dark:text-zinc-100">
                    {label}
                  </span>

                  {/* Work / Off Toggle Switch */}
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.isWorking}
                    aria-label={`${label} 근무 여부 전환`}
                    onClick={() => handleToggleWorkingDay(day)}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg border inline-flex items-center gap-2 text-xs font-semibold transition-colors ${
                      rule.isWorking
                        ? 'border-[#A3E635] dark:border-[#65A30D] bg-[#F4FDE8] dark:bg-[#1E2614] text-[#3F6212] dark:text-[#B8FF2A]'
                        : 'border-zinc-200 dark:border-zinc-700 bg-zinc-100 dark:bg-[#141518] text-zinc-500 dark:text-zinc-400'
                    }`}
                  >
                    <span
                      className={`w-7 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                        rule.isWorking
                          ? 'bg-[#84CC16] dark:bg-[#B8FF2A] justify-end'
                          : 'bg-zinc-300 dark:bg-zinc-700 justify-start'
                      }`}
                    >
                      <span className="w-3 h-3 rounded-full bg-white dark:bg-[#141518]" />
                    </span>
                    <span>{rule.isWorking ? '근무' : '휴무'}</span>
                  </button>
                </div>

                {/* Working Hours Selectors */}
                {rule.isWorking ? (
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`${label} 시작 시간`}
                      value={rule.startTime}
                      onChange={(e) =>
                        handleDayTimeChange(day, 'startTime', e.target.value)
                      }
                      className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 font-mono text-xs sm:text-sm tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                    >
                      {TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <span className="text-zinc-400 text-sm">~</span>
                    <select
                      aria-label={`${label} 종료 시간`}
                      value={rule.endTime}
                      onChange={(e) =>
                        handleDayTimeChange(day, 'endTime', e.target.value)
                      }
                      className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 font-mono text-xs sm:text-sm tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
                    >
                      {TIME_OPTIONS.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <span className="text-xs sm:text-sm text-zinc-400 dark:text-zinc-500">
                    일정표에서 예약이 차단되는 휴무일입니다.
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Lunch / Break Exclusion */}
        <div className="pt-4 border-t border-zinc-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2.5 cursor-pointer select-none min-h-[36px]">
            <input
              type="checkbox"
              checked={draft.lunchBreak.enabled}
              onChange={(e) => {
                setDraft((prev) => ({
                  ...prev,
                  lunchBreak: { ...prev.lunchBreak, enabled: e.target.checked },
                }));
                if (validationError) setValidationError(null);
              }}
              className="w-4.5 h-4.5 rounded accent-[#84CC16]"
            />
            <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
              점심/휴게 시간 제외
            </span>
          </label>

          {draft.lunchBreak.enabled ? (
            <div className="flex items-center gap-2">
              <select
                aria-label="휴게 시작 시간"
                value={draft.lunchBreak.startTime}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    lunchBreak: { ...prev.lunchBreak, startTime: e.target.value },
                  }));
                  if (validationError) setValidationError(null);
                }}
                className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 font-mono text-xs sm:text-sm tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
              >
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <span className="text-zinc-400 text-sm">~</span>
              <select
                aria-label="휴게 종료 시간"
                value={draft.lunchBreak.endTime}
                onChange={(e) => {
                  setDraft((prev) => ({
                    ...prev,
                    lunchBreak: { ...prev.lunchBreak, endTime: e.target.value },
                  }));
                  if (validationError) setValidationError(null);
                }}
                className="min-h-[40px] px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 font-mono text-xs sm:text-sm tabular-nums focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A]"
              >
                {TIME_OPTIONS.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <span className="text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">
                제외
              </span>
            </div>
          ) : (
            <span className="text-xs text-zinc-400 dark:text-zinc-500">
              별도 휴게 시간 차단이 적용되지 않습니다.
            </span>
          )}
        </div>
      </section>

      {/* ② Operating Rules Section 3: Booking Horizon Limit */}
      <section
        aria-label="예약 오픈 기간 제한 설정"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800/90 flex items-center justify-center text-zinc-700 dark:text-[#B8FF2A] shrink-0">
            <CalendarRange className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
              3. 예약 오픈 기간 제한 설정
            </h2>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
              회원이 캘린더에서 미리 예약을 신청할 수 있는 최대 미래 날짜 범위를 제한합니다.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {BOOKING_HORIZON_OPTIONS.map((opt) => {
            const isSelected = draft.bookingHorizonWeeks === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({ ...prev, bookingHorizonWeeks: opt.value }))
                }
                className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#B8FF2A] border-[#84CC16] text-[#111315]'
                    : 'border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Validation Error & ③ Save Settings CTA */}
      <div className="space-y-3">
        {validationError && (
          <div
            role="alert"
            className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400 px-1"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{validationError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={handleSaveAll}
          className="w-full min-h-[52px] px-6 py-3.5 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.99] text-[#111315] font-bold text-[15px] border border-[#96E00E] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65A30D]"
        >
          운영 설정 저장하기
        </button>
      </div>
    </div>
  );
}
