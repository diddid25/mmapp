import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  ArrowLeftRight,
  Building2,
  Calendar,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Dumbbell,
  FileText,
  Home,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MessageSquareText,
  Phone,
  RefreshCw,
  UserCircle,
  X,
} from 'lucide-react';
import {
  addDays,
  formatKoreanDateWithWeekday,
  formatShortKoreanDate,
  parseDateKey,
  toDateKey,
  WEEKDAYS_KO,
} from '../data/initialSchedule';
import { lookupTrainerByCode } from '../services/workspaceService';
import { AssignedTrainerInfo, ThemeMode } from '../types/app';
import { MemberProfile } from '../types/member';
import { ScheduleMap, ScheduleSlot } from '../types/schedule';
import {
  CANCELLATION_RULE_OPTIONS,
  DayOfWeek,
  TrainerOperatingSettings,
} from '../types/settings';
import { BrandLogo } from '../components/BrandLogo';
import { InBodyTrendChart } from '../components/InBodyTrendChart';
import { ThemeToggleButton } from '../components/ThemeToggleButton';

interface MemberDashboardScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchToTrainer: () => void;
  onLogout: () => void;
  member: MemberProfile;
  trainerName: string;
  trainerEmail: string;
  trainerCenterName: string;
  trainerCode: string;
  defaultWorkspaceTrainer: AssignedTrainerInfo;
  onChangeTrainer: (nextTrainer: AssignedTrainerInfo) => void;
  todayKey: string;
  scheduleMap: ScheduleMap;
  operatingSettings: TrainerOperatingSettings;
  onRequestBooking: (dateKey: string, time: string, member: MemberProfile) => void;
  onCancelBooking: (dateKey: string, time: string, member: MemberProfile) => void;
}

type MemberTab = 'home' | 'booking' | 'mypage';

// 09:00 ~ 22:00 30-min intervals
const TIME_SLOTS: string[] = (() => {
  const slots: string[] = [];
  for (let hour = 9; hour <= 22; hour += 1) {
    slots.push(`${String(hour).padStart(2, '0')}:00`);
    if (hour < 22) {
      slots.push(`${String(hour).padStart(2, '0')}:30`);
    }
  }
  return slots;
})();

function getCancellationRuleText(rule: TrainerOperatingSettings['cancellationRule']): string {
  switch (rule) {
    case '24h':
      return '수업 시작 24시간 전까지만 무료 취소가 가능합니다.';
    case '12h':
      return '수업 시작 12시간 전까지만 무료 취소가 가능합니다.';
    case '6h':
      return '수업 시작 6시간 전까지만 무료 취소가 가능합니다.';
    case 'no-same-day':
      return '당일 취소는 불가하며 사전 문의가 필요합니다.';
  }
}

export function MemberDashboardScreen({
  theme,
  onToggleTheme,
  onSwitchToTrainer,
  onLogout,
  member,
  trainerName,
  trainerEmail,
  trainerCenterName,
  trainerCode,
  defaultWorkspaceTrainer,
  onChangeTrainer,
  todayKey,
  scheduleMap,
  operatingSettings,
  onRequestBooking,
  onCancelBooking,
}: MemberDashboardScreenProps) {
  const [activeTab, setActiveTab] = useState<MemberTab>('home');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Cancel confirmation modal state
  const [cancelTarget, setCancelTarget] = useState<ScheduleSlot | null>(null);

  // All workout logs modal state
  const [isAllLogsOpen, setIsAllLogsOpen] = useState(false);

  // Change trainer modal state
  const [isChangeTrainerOpen, setIsChangeTrainerOpen] = useState(false);
  const [changeCodeInput, setChangeCodeInput] = useState('');
  const [changeCodeError, setChangeCodeError] = useState<string | null>(null);
  const [isVerifyingCode, setIsVerifyingCode] = useState(false);
  const [verifiedTrainerCandidate, setVerifiedTrainerCandidate] =
    useState<AssignedTrainerInfo | null>(null);

  // Booking calendar & slot selection state
  const maxBookableDateKey = useMemo(() => {
    const todayDate = parseDateKey(todayKey);
    return toDateKey(addDays(todayDate, operatingSettings.bookingHorizonWeeks * 7));
  }, [todayKey, operatingSettings.bookingHorizonWeeks]);

  const findFirstBookableDateKey = useMemo(() => {
    const todayDate = parseDateKey(todayKey);
    const maxDays = operatingSettings.bookingHorizonWeeks * 7;
    for (let offset = 0; offset <= maxDays; offset += 1) {
      const candidate = addDays(todayDate, offset);
      const weekday = candidate.getDay() as DayOfWeek;
      if (operatingSettings.weeklySchedule[weekday].isWorking) {
        return toDateKey(candidate);
      }
    }
    return todayKey;
  }, [todayKey, operatingSettings]);

  const [selectedBookingDate, setSelectedBookingDate] = useState<string>(
    findFirstBookableDateKey,
  );
  const [selectedBookingTime, setSelectedBookingTime] = useState<string | null>(null);

  const initialCalDate = parseDateKey(findFirstBookableDateKey);
  const [calYear, setCalYear] = useState(initialCalDate.getFullYear());
  const [calMonth, setCalMonth] = useState(initialCalDate.getMonth());

  // Keep selectedBookingDate valid if Trainer updates working days / horizon
  useEffect(() => {
    const d = parseDateKey(selectedBookingDate);
    const weekday = d.getDay() as DayOfWeek;
    const isWorking = operatingSettings.weeklySchedule[weekday].isWorking;
    if (
      selectedBookingDate < todayKey ||
      selectedBookingDate > maxBookableDateKey ||
      !isWorking
    ) {
      setSelectedBookingDate(findFirstBookableDateKey);
      setSelectedBookingTime(null);
    }
  }, [
    selectedBookingDate,
    todayKey,
    maxBookableDateKey,
    operatingSettings,
    findFirstBookableDateKey,
  ]);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => setToastMessage(msg);

  // Derived Member Home Data
  const usedSessions = Math.max(0, member.totalSessions - member.remainingSessions);
  const progressPercent =
    member.totalSessions > 0
      ? Math.min(100, Math.round((usedSessions / member.totalSessions) * 100))
      : 0;

  const { upcomingLessons, recentLogs } = useMemo(() => {
    const allSlots: ScheduleSlot[] = [];
    Object.values(scheduleMap).forEach((dayRecord) => {
      Object.values(dayRecord).forEach((slot) => {
        if (slot.memberName === member.name) {
          allSlots.push(slot);
        }
      });
    });

    const upcoming = allSlots
      .filter(
        (s) =>
          (s.status === 'confirmed' || s.status === 'pending') &&
          !s.isSessionCompleted &&
          s.dateKey >= todayKey,
      )
      .sort((a, b) =>
        a.dateKey === b.dateKey
          ? a.time.localeCompare(b.time)
          : a.dateKey.localeCompare(b.dateKey),
      );

    const logs = allSlots
      .filter((s) => Boolean(s.workoutExercises || s.workoutMemo))
      .sort((a, b) =>
        a.dateKey === b.dateKey
          ? b.time.localeCompare(a.time)
          : b.dateKey.localeCompare(a.dateKey),
      );

    return { upcomingLessons: upcoming, recentLogs: logs };
  }, [scheduleMap, member.name, todayKey]);

  // Booking Calendar Grid
  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(calYear, calMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

    const cells: {
      dateKey: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isBookable: boolean;
      reason?: string;
    }[] = [];

    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(calYear, calMonth, 1 - startWeekday + i);
      const dateKey = toDateKey(cellDate);
      const weekday = cellDate.getDay() as DayOfWeek;
      const isWorkingDay = operatingSettings.weeklySchedule[weekday].isWorking;
      const isPast = dateKey < todayKey;
      const isBeyondHorizon = dateKey > maxBookableDateKey;

      const isBookable = !isPast && !isBeyondHorizon && isWorkingDay;
      const reason = isPast
        ? '지난 날짜'
        : !isWorkingDay
          ? '트레이너 휴무'
          : isBeyondHorizon
            ? '예약 오픈 기간 외'
            : undefined;

      cells.push({
        dateKey,
        dayNumber: cellDate.getDate(),
        isCurrentMonth: cellDate.getMonth() === calMonth,
        isBookable,
        reason,
      });
    }

    return cells;
  }, [calYear, calMonth, operatingSettings, todayKey, maxBookableDateKey]);

  const selectedDayMap = scheduleMap[selectedBookingDate] ?? {};
  const selectedDayRule =
    operatingSettings.weeklySchedule[
      parseDateKey(selectedBookingDate).getDay() as DayOfWeek
    ];

  const handleConfirmBookingRequest = () => {
    if (!selectedBookingTime) return;
    if (member.remainingSessions <= 0) {
      showToast('잔여 PT 회차가 없습니다. 담당 트레이너에게 재등록을 문의해 주세요.');
      return;
    }

    onRequestBooking(selectedBookingDate, selectedBookingTime, member);
    showToast(
      `${formatShortKoreanDate(selectedBookingDate)} ${selectedBookingTime} 수업 예약이 신청되었습니다. 트레이너 승인 후 확정됩니다.`,
    );
    setSelectedBookingTime(null);
  };

  const handleConfirmCancelLesson = () => {
    if (!cancelTarget) return;
    onCancelBooking(cancelTarget.dateKey, cancelTarget.time, member);
    showToast(
      `${formatShortKoreanDate(cancelTarget.dateKey)} ${cancelTarget.time} 수업이 취소되었습니다.`,
    );
    setCancelTarget(null);
  };

  const handleOpenChangeTrainerModal = () => {
    setChangeCodeInput('');
    setChangeCodeError(null);
    setVerifiedTrainerCandidate(null);
    setIsChangeTrainerOpen(true);
  };

  const handleVerifyTrainerCode = async (e?: FormEvent) => {
    if (e) e.preventDefault();
    const normalized = changeCodeInput.trim().toUpperCase();
    if (!normalized) {
      setChangeCodeError('변경할 트레이너의 고유 코드를 입력해 주세요.');
      setVerifiedTrainerCandidate(null);
      return;
    }
    if (normalized.length < 4) {
      setChangeCodeError('올바른 형식의 트레이너 코드를 입력해 주세요. (예: TR-999B)');
      setVerifiedTrainerCandidate(null);
      return;
    }
    if (normalized === trainerCode) {
      setChangeCodeError('현재 연동된 담당 트레이너와 동일한 코드입니다.');
      setVerifiedTrainerCandidate(null);
      return;
    }

    setChangeCodeError(null);
    if (normalized === defaultWorkspaceTrainer.code) {
      setVerifiedTrainerCandidate(defaultWorkspaceTrainer);
      return;
    }

    setIsVerifyingCode(true);
    try {
      const matched = await lookupTrainerByCode(normalized);
      if (!matched) {
        setVerifiedTrainerCandidate(null);
        setChangeCodeError(
          '등록되지 않은 트레이너 코드입니다. 코드를 다시 확인해 주세요. (예: TR-999B, TR-774C)',
        );
        return;
      }
      setVerifiedTrainerCandidate({
        code: matched.code,
        name: matched.name,
        centerName: matched.centerName,
        email: matched.email || `${matched.code.toLowerCase()}@bonfitness.kr`,
      });
    } catch {
      setVerifiedTrainerCandidate(null);
      setChangeCodeError('트레이너 코드 조회 중 오류가 발생했습니다. 다시 시도해 주세요.');
    } finally {
      setIsVerifyingCode(false);
    }
  };

  const handleConfirmChangeTrainer = () => {
    if (!verifiedTrainerCandidate) return;
    onChangeTrainer(verifiedTrainerCandidate);
    setIsChangeTrainerOpen(false);
    setChangeCodeInput('');
    setChangeCodeError(null);
    showToast(
      `담당 트레이너가 ${verifiedTrainerCandidate.name} 트레이너님으로 변경되었습니다.`,
    );
    setVerifiedTrainerCandidate(null);
  };

  const cancellationShortLabel =
    CANCELLATION_RULE_OPTIONS.find((o) => o.value === operatingSettings.cancellationRule)
      ?.shortLabel ?? '12시간 전까지';

  const latestInBody = member.inBodyHistory[0] ?? null;
  const previousInBody = member.inBodyHistory[1] ?? null;

  const formatDelta = (curr: number, prev: number | undefined, unit: string) => {
    if (prev === undefined) return null;
    const diff = Number((curr - prev).toFixed(1));
    if (diff === 0) return `변동 없음`;
    return `${diff > 0 ? '+' : ''}${diff}${unit}`;
  };

  const navTabs: { id: MemberTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: '홈', icon: Home },
    { id: 'booking', label: '수업 예약', icon: CalendarPlus },
    { id: 'mypage', label: '마이페이지', icon: UserCircle },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 transition-colors duration-200 pb-24">
      {/* Top Header */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white/95 dark:bg-[#181A1F]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-5xl mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <BrandLogo size="sm" onClick={() => setActiveTab('home')} />

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSwitchToTrainer}
              title="트레이너 화면으로 전환"
              className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border border-[#A3E635] dark:border-[#65A30D] bg-[#F4FDE8] dark:bg-[#1E2614] hover:bg-[#EAFCC9] dark:hover:bg-[#263218] text-[#3F6212] dark:text-[#B8FF2A] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">트레이너 전환</span>
              <span className="hidden sm:inline">트레이너 화면 전환</span>
            </button>

            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#1E2025] hover:bg-zinc-100 dark:hover:bg-[#262930] text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
            >
              <LogOut className="w-4 h-4 text-zinc-500 dark:text-zinc-400" aria-hidden="true" />
              <span className="hidden sm:inline">로그아웃</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-5 sm:pt-7 space-y-6">
        {/* ======================== TAB 1: [홈] ======================== */}
        {activeTab === 'home' && (
          <>
            {/* ① Greeting & PT Remaining Sessions Card */}
            <section aria-label="회원 인사말 및 수강권 현황" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8FF2A]">
                    담당: {trainerName} 트레이너 · {trainerCenterName}
                  </p>
                  <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                    안녕하세요, {member.name} 회원님
                  </h1>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('booking')}
                  className="self-start sm:self-auto min-h-[42px] px-4 py-2 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-xs sm:text-sm font-semibold border border-[#96E00E] inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                >
                  <CalendarPlus className="w-4 h-4" aria-hidden="true" />
                  <span>수업 예약하기</span>
                </button>
              </div>

              {/* PT Pass Progress Card */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm font-bold text-zinc-700 dark:text-zinc-200">
                    내 PT 수강권 현황
                  </span>
                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                    진행 {usedSessions}회 · {progressPercent}% 완료
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-4">
                  <p className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight tabular-nums">
                    <span className="text-[#4D7C0F] dark:text-[#B8FF2A]">
                      잔여 {member.remainingSessions}회
                    </span>{' '}
                    <span className="text-base sm:text-lg font-semibold text-zinc-500 dark:text-zinc-400">
                      / 총 {member.totalSessions}회
                    </span>
                  </p>
                </div>

                {/* Progress Bar */}
                <div className="space-y-1.5">
                  <div
                    role="progressbar"
                    aria-valuenow={progressPercent}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-label="PT 수강권 진행률"
                    className="h-3 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden"
                  >
                    <div
                      className="h-full rounded-full bg-[#A3E635] dark:bg-[#B8FF2A] transition-all duration-300"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-[11px] text-zinc-400 dark:text-zinc-500 tabular-nums">
                    <span>0회</span>
                    <span>{member.totalSessions}회</span>
                  </div>
                </div>
              </div>
            </section>

            {/* ② Upcoming Lessons Card */}
            <section
              aria-label="다가오는 내 수업 일정"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <div className="space-y-0.5">
                  <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    다가오는 내 수업 일정
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    {cancellationShortLabel} 무료 취소 가능 · {operatingSettings.cancellationNotice}
                  </p>
                </div>
                <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0">
                  예정 {upcomingLessons.length}건
                </span>
              </div>

              {upcomingLessons.length === 0 ? (
                <div className="py-8 text-center space-y-3">
                  <p className="text-sm text-zinc-500 dark:text-zinc-400">
                    현재 예정된 수업이 없습니다. 원하는 날짜에 수업을 신청해 보세요.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('booking')}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-xs sm:text-sm font-semibold border border-[#96E00E] transition-colors"
                  >
                    수업 예약하러 가기
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {upcomingLessons.map((lesson) => {
                    const isPending = lesson.status === 'pending';
                    return (
                      <article
                        key={`${lesson.dateKey}-${lesson.time}`}
                        className={`rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                          isPending
                            ? 'border-amber-300 dark:border-amber-700/80 bg-amber-50/70 dark:bg-amber-950/30'
                            : 'border-sky-300 dark:border-sky-700/80 bg-sky-50/70 dark:bg-sky-950/30'
                        }`}
                      >
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-bold ${
                                isPending
                                  ? 'bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200'
                                  : 'bg-sky-200/80 dark:bg-sky-900/70 text-sky-900 dark:text-sky-200'
                              }`}
                            >
                              {isPending ? '승인 대기중' : '예약 확정'}
                            </span>
                            <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                              ({lesson.completedCount}/{lesson.totalCount}회차)
                            </span>
                          </div>

                          <p className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">
                            {formatKoreanDateWithWeekday(lesson.dateKey)} {lesson.time}{' '}
                            <span className="text-zinc-300 dark:text-zinc-700 mx-1">|</span>{' '}
                            <span className="font-semibold text-sm sm:text-base text-zinc-700 dark:text-zinc-200">
                              {trainerName} 트레이너
                            </span>
                          </p>
                        </div>

                        <div className="flex justify-end shrink-0">
                          <button
                            type="button"
                            onClick={() => setCancelTarget(lesson)}
                            className="min-h-[42px] px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] hover:bg-red-50 dark:hover:bg-red-950/40 hover:border-red-300 dark:hover:border-red-800 text-zinc-700 dark:text-zinc-200 hover:text-red-700 dark:hover:text-red-300 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors"
                          >
                            수업 취소
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ③ Recent Trainer Workout Log Feed (Preview 2 items + All Logs Modal) */}
            <section
              aria-label="최근 트레이너 수업 일지"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <div className="space-y-0.5 min-w-0">
                  <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    최근 트레이너 수업 일지
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    트레이너가 작성한 운동 종목과 자세·식단 피드백을 확인하세요.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsAllLogsOpen(true)}
                  className="min-h-[36px] px-2 -mr-2 rounded-lg text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                >
                  <span>전체보기</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {recentLogs.length === 0 ? (
                <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  아직 등록된 수업 일지가 없습니다.
                </p>
              ) : (
                <div className="space-y-3">
                  {recentLogs.slice(0, 2).map((log) => (
                    <article
                      key={`log-${log.dateKey}-${log.time}`}
                      className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums inline-flex items-center gap-1.5">
                          <FileText
                            className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#B8FF2A]"
                            aria-hidden="true"
                          />
                          {formatKoreanDateWithWeekday(log.dateKey)} · {log.time}
                        </span>
                        <div className="flex items-center gap-2 tabular-nums">
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {trainerName} 트레이너
                          </span>
                          <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                            ·
                          </span>
                          <span className="font-mono font-bold text-[#4D7C0F] dark:text-[#B8FF2A]">
                            {log.completedCount}회차
                          </span>
                        </div>
                      </div>

                      {log.workoutExercises && (
                        <div className="flex items-start gap-2 text-sm">
                          <Dumbbell
                            className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                            {log.workoutExercises}
                          </p>
                        </div>
                      )}

                      {log.workoutMemo && (
                        <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed pl-6">
                          {log.workoutMemo}
                        </p>
                      )}
                    </article>
                  ))}

                  {recentLogs.length > 2 && (
                    <button
                      type="button"
                      onClick={() => setIsAllLogsOpen(true)}
                      className="w-full min-h-[40px] rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 hover:border-[#84CC16] dark:hover:border-[#B8FF2A] text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white transition-colors"
                    >
                      이전 수업 일지 {recentLogs.length - 2}건 더 보기 (총 {recentLogs.length}건)
                    </button>
                  )}
                </div>
              )}
            </section>
          </>
        )}

        {/* ======================== TAB 2: [수업 예약] ======================== */}
        {activeTab === 'booking' && (
          <div className="space-y-6">
            {/* ① Top Trainer Booking Policy Notice Banner (Synced with Trainer MyPage) */}
            <section
              aria-label="트레이너 예약 규정 공지"
              className="rounded-2xl border border-[#BEF264] dark:border-[#4D7C0F]/80 bg-[#F7FEE7] dark:bg-[#1A2113] p-4 sm:p-5 space-y-2.5"
            >
              <div className="flex items-center gap-2">
                <AlertCircle
                  className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8FF2A] shrink-0"
                  aria-hidden="true"
                />
                <h1 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
                  {trainerName} 트레이너 예약 운영 규정 안내
                </h1>
              </div>

              <ul className="space-y-1.5 text-xs sm:text-sm text-zinc-700 dark:text-zinc-200">
                <li className="flex items-start gap-2">
                  <span aria-hidden="true">⚠️</span>
                  <span>{getCancellationRuleText(operatingSettings.cancellationRule)}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span aria-hidden="true">📅</span>
                  <span>
                    오늘부터 {operatingSettings.bookingHorizonWeeks}주 후까지만 예약이 오픈됩니다.
                  </span>
                </li>
                {operatingSettings.cancellationNotice.trim() && (
                  <li className="flex items-start gap-2">
                    <span aria-hidden="true">📌</span>
                    <span className="font-medium">
                      {operatingSettings.cancellationNotice}
                    </span>
                  </li>
                )}
              </ul>
            </section>

            {/* ② Monthly Calendar (Synced with Trainer Off-Days & Booking Horizon) */}
            <section
              aria-label="예약 날짜 선택 달력"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-4"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-800 dark:text-zinc-100 tabular-nums">
                  {calYear}년 {calMonth + 1}월
                </h2>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (calMonth === 0) {
                        setCalYear((y) => y - 1);
                        setCalMonth(11);
                      } else {
                        setCalMonth((m) => m - 1);
                      }
                    }}
                    aria-label="이전 달"
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#16181D] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 inline-flex items-center justify-center"
                  >
                    <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (calMonth === 11) {
                        setCalYear((y) => y + 1);
                        setCalMonth(0);
                      } else {
                        setCalMonth((m) => m + 1);
                      }
                    }}
                    aria-label="다음 달"
                    className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#16181D] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 inline-flex items-center justify-center"
                  >
                    <ChevronRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 text-center border-b border-zinc-100 dark:border-zinc-800 pb-2">
                {WEEKDAYS_KO.map((day) => (
                  <span
                    key={day}
                    className="text-xs font-medium text-zinc-500 dark:text-zinc-400 py-1"
                  >
                    {day}
                  </span>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {calendarDays.map((cell) => {
                  const isSelected = cell.dateKey === selectedBookingDate && cell.isBookable;
                  const isToday = cell.dateKey === todayKey;

                  return (
                    <button
                      key={cell.dateKey}
                      type="button"
                      disabled={!cell.isBookable}
                      aria-disabled={!cell.isBookable}
                      title={cell.reason}
                      onClick={() => {
                        if (!cell.isBookable) return;
                        setSelectedBookingDate(cell.dateKey);
                        setSelectedBookingTime(null);
                      }}
                      className={`min-h-[50px] sm:min-h-[58px] p-1.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16] ${
                        !cell.isBookable
                          ? 'opacity-30 bg-zinc-100 dark:bg-zinc-900/60 cursor-not-allowed'
                          : isSelected
                            ? 'bg-zinc-900 dark:bg-[#232730] ring-2 ring-[#84CC16] dark:ring-[#A3E635]'
                            : isToday
                              ? 'bg-zinc-100 dark:bg-zinc-800/70 hover:bg-zinc-200/80 dark:hover:bg-zinc-800'
                              : 'hover:bg-zinc-100/80 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <span
                        className={`text-xs sm:text-sm font-semibold tabular-nums ${
                          !cell.isBookable
                            ? 'text-zinc-400 dark:text-zinc-600'
                            : isSelected
                              ? 'text-[#B8FF2A]'
                              : cell.isCurrentMonth
                                ? 'text-zinc-800 dark:text-zinc-200'
                                : 'text-zinc-400 dark:text-zinc-600'
                        }`}
                      >
                        {cell.dayNumber}
                      </span>
                      {cell.isBookable && (
                        <span
                          className={`text-[10px] font-medium ${
                            isSelected
                              ? 'text-zinc-200'
                              : 'text-[#65A30D] dark:text-[#A3E635]'
                          }`}
                        >
                          {isToday ? '오늘' : '가능'}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 30-Minute Time Slot Selection */}
            <section
              aria-label="예약 시간 선택"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#65A30D] dark:text-[#B8FF2A]" aria-hidden="true" />
                  <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                    {formatKoreanDateWithWeekday(selectedBookingDate)} 시간 선택
                  </h2>
                </div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                  근무 {selectedDayRule.startTime}~{selectedDayRule.endTime}
                  {operatingSettings.lunchBreak.enabled
                    ? ` · 휴게 ${operatingSettings.lunchBreak.startTime}~${operatingSettings.lunchBreak.endTime} 제외`
                    : ''}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {TIME_SLOTS.map((time) => {
                  const slot = selectedDayMap[time];
                  const isOffHours =
                    !selectedDayRule.isWorking ||
                    time < selectedDayRule.startTime ||
                    time >= selectedDayRule.endTime;
                  const isLunch =
                    operatingSettings.lunchBreak.enabled &&
                    time >= operatingSettings.lunchBreak.startTime &&
                    time < operatingSettings.lunchBreak.endTime;

                  const isMine = slot?.memberName === member.name;
                  const isTakenOrBlocked = Boolean(slot);
                  const isDisabled = isOffHours || isLunch || isTakenOrBlocked;
                  const isSelected = selectedBookingTime === time && !isDisabled;

                  let statusText = '예약 가능';
                  if (isOffHours || isLunch || slot?.status === 'blocked') {
                    statusText = '예약 마감';
                  } else if (slot?.status === 'confirmed') {
                    statusText = isMine ? '내 예약 (확정)' : '예약 마감';
                  } else if (slot?.status === 'pending') {
                    statusText = isMine ? '내 신청 (대기)' : '예약 마감';
                  }

                  return (
                    <button
                      key={time}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => setSelectedBookingTime(time)}
                      className={`min-h-[54px] px-3 py-2 rounded-xl border text-left transition-all flex flex-col justify-between ${
                        isDisabled
                          ? isMine
                            ? slot?.status === 'pending'
                              ? 'border-amber-300 dark:border-amber-700/70 bg-amber-50/70 dark:bg-amber-950/30 cursor-not-allowed'
                              : 'border-sky-300 dark:border-sky-700/70 bg-sky-50/70 dark:bg-sky-950/30 cursor-not-allowed'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-100/80 dark:bg-zinc-900/50 opacity-55 cursor-not-allowed'
                          : isSelected
                            ? 'border-[#84CC16] dark:border-[#B8FF2A] bg-[#F4FDE8] dark:bg-[#202914] ring-2 ring-[#B8FF2A]'
                            : 'border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#16181D] hover:border-[#84CC16] dark:hover:border-[#B8FF2A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1 w-full">
                        <span
                          className={`font-mono text-sm font-bold tabular-nums ${
                            isDisabled
                              ? isMine
                                ? 'text-zinc-900 dark:text-zinc-100'
                                : 'text-zinc-400 dark:text-zinc-500'
                              : 'text-zinc-900 dark:text-zinc-50'
                          }`}
                        >
                          {time}
                        </span>
                        {isSelected ? (
                          <Check
                            className="w-4 h-4 text-[#4D7C0F] dark:text-[#B8FF2A]"
                            aria-hidden="true"
                          />
                        ) : isDisabled && !isMine ? (
                          <Lock className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                        ) : null}
                      </div>

                      <span
                        className={`text-[11px] font-medium ${
                          isDisabled
                            ? isMine
                              ? slot?.status === 'pending'
                                ? 'text-amber-700 dark:text-amber-300 font-semibold'
                                : 'text-sky-700 dark:text-sky-300 font-semibold'
                              : 'text-zinc-400 dark:text-zinc-500'
                            : isSelected
                              ? 'text-[#4D7C0F] dark:text-[#B8FF2A] font-semibold'
                              : 'text-zinc-500 dark:text-zinc-400'
                        }`}
                      >
                        {statusText}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Submit Booking CTA */}
              <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 tabular-nums">
                  {selectedBookingTime ? (
                    <>
                      선택한 일정:{' '}
                      <strong className="text-zinc-900 dark:text-white">
                        {formatKoreanDateWithWeekday(selectedBookingDate)} {selectedBookingTime}
                      </strong>
                    </>
                  ) : (
                    '예약 가능한 빈 시간 슬롯을 선택해 주세요.'
                  )}
                </p>

                <button
                  type="button"
                  disabled={!selectedBookingTime}
                  onClick={handleConfirmBookingRequest}
                  className={`min-h-[48px] px-6 py-3 rounded-xl font-bold text-sm transition-all whitespace-nowrap ${
                    selectedBookingTime
                      ? 'bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.99] text-[#111315] border border-[#96E00E]'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 border border-zinc-200 dark:border-zinc-800 cursor-not-allowed'
                  }`}
                >
                  예약 신청하기
                </button>
              </div>
            </section>
          </div>
        )}

        {/* ======================== TAB 3: [마이페이지] ======================== */}
        {activeTab === 'mypage' && (
          <div className="space-y-6">
            {/* ① Member Basic Info & Connected Trainer Card */}
            <section
              aria-label="내 기본 정보 및 담당 트레이너"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8FF2A]">
                    일반 회원 프로필
                  </p>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-50">
                    {member.name} 회원님
                  </h1>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 tabular-nums">
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                      {member.email}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <CalendarDays className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                      {member.birthdate}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono">
                      <Phone className="w-4 h-4 text-zinc-400 shrink-0" aria-hidden="true" />
                      {member.phone}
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

              {/* Connected Trainer Info + Change Trainer Action */}
              <div className="p-4 rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      연동된 담당 트레이너
                    </p>
                    <span className="font-mono text-[11px] font-semibold px-1.5 py-0.5 rounded bg-zinc-200/80 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300">
                      {trainerCode}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-50">
                    {trainerName} 트레이너
                  </p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                    <span className="inline-flex items-center gap-1.5">
                      <Building2 className="w-3.5 h-3.5 text-zinc-400" aria-hidden="true" />
                      {trainerCenterName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{trainerEmail}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleOpenChangeTrainerModal}
                  className="self-start sm:self-center min-h-[40px] px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1B1D22] hover:border-[#84CC16] dark:hover:border-[#B8FF2A] hover:bg-[#F7FEE7] dark:hover:bg-[#1B2314] text-xs sm:text-sm font-semibold text-zinc-800 dark:text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#B8FF2A]" aria-hidden="true" />
                  <span>트레이너 변경</span>
                </button>
              </div>
            </section>

            {/* ② InBody History (Live-Synced with Trainer MembersView) */}
            <section
              aria-label="내 인바디 변화 기록"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50 flex items-center gap-2">
                    <Activity
                      className="w-5 h-5 text-[#65A30D] dark:text-[#B8FF2A]"
                      aria-hidden="true"
                    />
                    내 인바디(InBody) 변화 기록
                  </h2>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    트레이너가 입력한 최신 체성분 측정 기록이 실시간 반영됩니다.
                  </p>
                </div>
                {latestInBody && (
                  <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                    최근 측정 {latestInBody.date}
                  </span>
                )}
              </div>

              {latestInBody ? (
                <>
                  {/* Top Latest Summary Cards */}
                  <div className="grid grid-cols-3 gap-3">
                    <div className="p-3.5 sm:p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] space-y-1">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">체중</p>
                      <p className="font-display text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-50 tabular-nums">
                        {latestInBody.weight}
                        <span className="text-xs sm:text-sm font-medium ml-0.5">kg</span>
                      </p>
                      {previousInBody && (
                        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                          이전 대비 {formatDelta(latestInBody.weight, previousInBody.weight, 'kg')}
                        </p>
                      )}
                    </div>

                    <div className="p-3.5 sm:p-4 rounded-xl border border-[#BEF264] dark:border-[#4D7C0F]/70 bg-[#F7FEE7] dark:bg-[#1B2314] space-y-1">
                      <p className="text-xs text-[#4D7C0F] dark:text-[#B8FF2A] font-medium">
                        골격근량
                      </p>
                      <p className="font-display text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-50 tabular-nums">
                        {latestInBody.muscleMass}
                        <span className="text-xs sm:text-sm font-medium ml-0.5">kg</span>
                      </p>
                      {previousInBody && (
                        <p className="text-[11px] font-medium text-[#4D7C0F] dark:text-[#B8FF2A] tabular-nums">
                          이전 대비{' '}
                          {formatDelta(latestInBody.muscleMass, previousInBody.muscleMass, 'kg')}
                        </p>
                      )}
                    </div>

                    <div className="p-3.5 sm:p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] space-y-1">
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">체지방률</p>
                      <p className="font-display text-xl sm:text-2xl font-extrabold text-zinc-900 dark:text-zinc-50 tabular-nums">
                        {latestInBody.bodyFat}
                        <span className="text-xs sm:text-sm font-medium ml-0.5">%</span>
                      </p>
                      {previousInBody && (
                        <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                          이전 대비 {formatDelta(latestInBody.bodyFat, previousInBody.bodyFat, '%')}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Visual Trend Chart (Weight / Muscle Mass / Body Fat) */}
                  <InBodyTrendChart records={member.inBodyHistory} theme={theme} />

                  {/* Cumulative InBody Comparison Table / List */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between px-1">
                      <h3 className="text-xs sm:text-sm font-bold text-zinc-700 dark:text-zinc-200">
                        날짜별 전체 기록 비교 ({member.inBodyHistory.length}건)
                      </h3>
                      <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                        최신순
                      </span>
                    </div>

                    <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 overflow-hidden">
                      {/* Desktop / Tablet Column Header */}
                      <div className="hidden sm:grid sm:grid-cols-12 px-4 py-2.5 bg-zinc-50 dark:bg-[#141518] border-b border-zinc-200/80 dark:border-zinc-800 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                        <span className="col-span-4">측정일</span>
                        <span className="col-span-2 text-right">체중</span>
                        <span className="col-span-3 text-right">골격근량</span>
                        <span className="col-span-3 text-right">체지방률</span>
                      </div>

                      <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                        {member.inBodyHistory.map((rec, idx) => (
                          <div
                            key={rec.id}
                            className={`px-4 py-3 grid grid-cols-1 sm:grid-cols-12 sm:items-center gap-2 text-xs sm:text-sm tabular-nums ${
                              idx === 0
                                ? 'bg-[#F9FFF0]/70 dark:bg-[#192014]/60'
                                : 'bg-white dark:bg-[#1B1D22]'
                            }`}
                          >
                            <div className="sm:col-span-4 flex items-center gap-2">
                              <span className="font-mono font-semibold text-zinc-800 dark:text-zinc-200">
                                {rec.date}
                              </span>
                              {idx === 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-[#ECFCCB] dark:bg-[#233015] text-[10px] font-bold text-[#4D7C0F] dark:text-[#B8FF2A]">
                                  최신
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-3 gap-2 sm:contents">
                              <div className="sm:col-span-2 sm:text-right">
                                <span className="block sm:hidden text-[11px] text-zinc-500 dark:text-zinc-400">
                                  체중
                                </span>
                                <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                                  {rec.weight}kg
                                </span>
                              </div>
                              <div className="sm:col-span-3 sm:text-right">
                                <span className="block sm:hidden text-[11px] text-zinc-500 dark:text-zinc-400">
                                  골격근량
                                </span>
                                <span className="font-semibold text-[#4D7C0F] dark:text-[#B8FF2A]">
                                  {rec.muscleMass}kg
                                </span>
                              </div>
                              <div className="sm:col-span-3 sm:text-right">
                                <span className="block sm:hidden text-[11px] text-zinc-500 dark:text-zinc-400">
                                  체지방률
                                </span>
                                <span className="font-semibold text-zinc-800 dark:text-zinc-100">
                                  {rec.bodyFat}%
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <p className="py-6 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  아직 측정된 인바디 기록이 없습니다.
                </p>
              )}
            </section>

            {/* ③ Trainer Coaching Memo (Live-Synced with Trainer MembersView) */}
            <section
              aria-label="트레이너 코칭 메모"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-3"
            >
              <div className="flex items-center gap-2">
                <MessageSquareText
                  className="w-5 h-5 text-[#65A30D] dark:text-[#B8FF2A]"
                  aria-hidden="true"
                />
                <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  트레이너 코칭 메모
                </h2>
              </div>
              <div className="p-4 rounded-xl bg-zinc-50 dark:bg-[#141518] border border-zinc-200/80 dark:border-zinc-800">
                <p className="text-sm text-zinc-700 dark:text-zinc-200 leading-relaxed whitespace-pre-line">
                  {member.trainerMemo || '담당 트레이너가 남긴 코칭 메모가 아직 없습니다.'}
                </p>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2rem)] max-w-md"
        >
          <div className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-zinc-900 dark:bg-[#23262E] text-white border border-zinc-700/80 shadow-lg text-sm font-medium">
            <div className="flex items-center gap-2.5 min-w-0">
              <CheckCircle2
                className="w-4 h-4 text-[#B8FF2A] shrink-0"
                aria-hidden="true"
              />
              <span className="truncate">{toastMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              aria-label="알림 닫기"
              className="text-zinc-400 hover:text-white shrink-0"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* Fixed Bottom Navigation Bar (3 Tabs) */}
      <nav
        aria-label="회원 하단 고정 탭 메뉴"
        className="fixed bottom-0 left-0 right-0 z-30 h-15 bg-white/95 dark:bg-[#181A1F]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800"
      >
        <div className="max-w-5xl mx-auto h-full grid grid-cols-3 items-center">
          {navTabs.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`h-full flex flex-col items-center justify-center gap-1 text-[11px] sm:text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#84CC16] ${
                  isActive
                    ? 'text-[#4D7C0F] dark:text-[#B8FF2A] font-bold'
                    : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 font-medium'
                }`}
              >
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Cancel Lesson Confirmation Modal */}
      {cancelTarget && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="member-cancel-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="space-y-1.5">
              <h2
                id="member-cancel-modal-title"
                className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
              >
                수업을 취소할까요?
              </h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-300 tabular-nums">
                {formatKoreanDateWithWeekday(cancelTarget.dateKey)} {cancelTarget.time} (
                {trainerName} 트레이너)
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed pt-1">
                {getCancellationRuleText(operatingSettings.cancellationRule)}{' '}
                {operatingSettings.cancellationNotice}
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setCancelTarget(null)}
                className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930]"
              >
                유지하기
              </button>
              <button
                type="button"
                onClick={handleConfirmCancelLesson}
                className="flex-1 min-h-[46px] rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition-colors"
              >
                수업 취소 확정
              </button>
            </div>
          </div>
        </div>
      )}

      {/* All Workout Logs Modal */}
      {isAllLogsOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="all-workout-logs-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-xl rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-4 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 shrink-0 pb-3 border-b border-zinc-100 dark:border-zinc-800">
              <div className="space-y-1">
                <h2
                  id="all-workout-logs-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
                >
                  전체 트레이너 수업 일지
                </h2>
                <p className="text-xs sm:text-sm font-medium text-[#4D7C0F] dark:text-[#B8FF2A] tabular-nums">
                  총 {recentLogs.length}건 · 최신순
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAllLogsOpen(false)}
                aria-label="전체 수업 일지 모달 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto space-y-3 pr-1 flex-1">
              {recentLogs.length === 0 ? (
                <p className="py-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
                  아직 등록된 수업 일지가 없습니다.
                </p>
              ) : (
                recentLogs.map((log) => (
                  <article
                    key={`all-log-${log.dateKey}-${log.time}`}
                    className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-[#141518] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums inline-flex items-center gap-1.5">
                        <FileText
                          className="w-3.5 h-3.5 text-[#65A30D] dark:text-[#B8FF2A]"
                          aria-hidden="true"
                        />
                        {formatKoreanDateWithWeekday(log.dateKey)} · {log.time}
                      </span>
                      <div className="flex items-center gap-2 tabular-nums">
                        <span className="font-medium text-zinc-600 dark:text-zinc-300">
                          {trainerName} 트레이너
                        </span>
                        <span aria-hidden="true" className="text-zinc-300 dark:text-zinc-700">
                          ·
                        </span>
                        <span className="font-mono font-bold text-[#4D7C0F] dark:text-[#B8FF2A]">
                          {log.completedCount}회차
                        </span>
                      </div>
                    </div>

                    {log.workoutExercises && (
                      <div className="flex items-start gap-2 text-sm">
                        <Dumbbell
                          className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                          {log.workoutExercises}
                        </p>
                      </div>
                    )}

                    {log.workoutMemo && (
                      <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-300 leading-relaxed pl-6 whitespace-pre-line">
                        {log.workoutMemo}
                      </p>
                    )}
                  </article>
                ))
              )}
            </div>

            <div className="pt-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsAllLogsOpen(false)}
                className="w-full min-h-[46px] rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-sm font-semibold border border-[#96E00E]"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Change Assigned Trainer Modal (Invite Code Verification) */}
      {isChangeTrainerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="change-trainer-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2
                  id="change-trainer-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
                >
                  담당 트레이너 변경
                </h2>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  변경할 담당 트레이너의 고유 코드를 입력해 주세요.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsChangeTrainerOpen(false)}
                aria-label="담당 트레이너 변경 창 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleVerifyTrainerCode} noValidate className="space-y-4">
              <div className="space-y-2">
                <label
                  htmlFor="change-trainer-code-input"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                >
                  트레이너 고유 코드
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <div className="relative flex-1">
                    <KeyRound
                      className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="change-trainer-code-input"
                      type="text"
                      value={changeCodeInput}
                      onChange={(e) => {
                        setChangeCodeInput(e.target.value.toUpperCase());
                        if (changeCodeError) setChangeCodeError(null);
                      }}
                      placeholder="예: TR-999B"
                      className="w-full min-h-[46px] pl-10 pr-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-500 font-mono uppercase tracking-wider text-sm focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isVerifyingCode}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white disabled:opacity-60 text-white dark:text-zinc-900 font-semibold text-sm transition-colors whitespace-nowrap shrink-0"
                  >
                    {isVerifyingCode ? '확인 중...' : '코드 확인'}
                  </button>
                </div>

                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  테스트 예시 코드: <span className="font-mono font-semibold">TR-999B</span> (박지훈 트레이너)
                </p>

                {changeCodeError && (
                  <div
                    role="alert"
                    className="flex items-center gap-2 text-xs sm:text-sm text-red-600 dark:text-red-400"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{changeCodeError}</span>
                  </div>
                )}
              </div>

              {/* Verified Trainer Candidate Confirmation Card */}
              {verifiedTrainerCandidate && (
                <div className="p-4 rounded-2xl border border-[#A3E635] dark:border-[#65A30D] bg-[#F7FEE7] dark:bg-[#1B2214] space-y-2">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-full bg-[#B8FF2A] text-[#111315] font-bold text-sm flex items-center justify-center shrink-0">
                      {verifiedTrainerCandidate.name}
                    </div>
                    <div className="min-w-0 space-y-1">
                      <p className="text-sm sm:text-[15px] font-bold text-zinc-900 dark:text-zinc-50 leading-snug">
                        {verifiedTrainerCandidate.name} 트레이너 (
                        {verifiedTrainerCandidate.centerName})님이 맞나요?
                      </p>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
                        <span className="inline-flex items-center gap-1">
                          <Building2 className="w-3.5 h-3.5" aria-hidden="true" />
                          {verifiedTrainerCandidate.centerName}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">코드 {verifiedTrainerCandidate.code}</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsChangeTrainerOpen(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930]"
                >
                  취소
                </button>
                <button
                  type="button"
                  disabled={!verifiedTrainerCandidate}
                  onClick={handleConfirmChangeTrainer}
                  className={`flex-1 min-h-[46px] rounded-xl text-sm font-semibold transition-all whitespace-nowrap ${
                    verifiedTrainerCandidate
                      ? 'bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] border border-[#96E00E]'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-400 dark:text-zinc-500 border border-zinc-200 dark:border-zinc-800 cursor-not-allowed'
                  }`}
                >
                  변경 완료하기
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
