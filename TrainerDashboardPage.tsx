import { Dispatch, FormEvent, SetStateAction, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  FileEdit,
  Home,
  LogOut,
  Plus,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import {
  addDays,
  formatKoreanDateWithWeekday,
  formatShortKoreanDate,
  parseDateKey,
  PaymentRecord,
  toDateKey,
} from '../data/initialSchedule';
import { SessionInfo, ThemeMode } from '../types/app';
import { MemberProfile } from '../types/member';
import { ApprovalRequest, ScheduleMap, ScheduleSlot } from '../types/schedule';
import { DayOfWeek, TrainerOperatingSettings } from '../types/settings';
import { BrandLogo } from '../components/BrandLogo';
import { MembersView } from '../components/MembersView';
import { MyPageView } from '../components/MyPageView';
import { ScheduleView } from '../components/ScheduleView';
import { ThemeToggleButton } from '../components/ThemeToggleButton';

interface DashboardScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSwitchToMember: () => void;
  onLogout: () => void;
  session: SessionInfo | null;
  todayKey: string;
  scheduleMap: ScheduleMap;
  setScheduleMap: Dispatch<SetStateAction<ScheduleMap>>;
  approvalRequests: ApprovalRequest[];
  setApprovalRequests: Dispatch<SetStateAction<ApprovalRequest[]>>;
  payments: PaymentRecord[];
  setPayments: Dispatch<SetStateAction<PaymentRecord[]>>;
  members: MemberProfile[];
  onUpdateMember: (
    memberId: string,
    updater: (prev: MemberProfile) => MemberProfile,
  ) => void;
  operatingSettings: TrainerOperatingSettings;
  onSaveOperatingSettings: (nextSettings: TrainerOperatingSettings) => void;
  trainerCode?: string;
}

type BottomTab = 'home' | 'schedule' | 'members' | 'mypage';

const DEFAULT_INVITE_CODE = 'TR-892A';

function formatCurrency(amount: number): string {
  return `${amount.toLocaleString('ko-KR')}원`;
}

const QUICK_EXERCISES = [
  '스쿼트',
  '데드리프트',
  '벤치프레스',
  '랫풀다운',
  '오버헤드프레스',
  '코어 루틴',
];

const REJECT_REASON_PRESETS = [
  '개인 일정으로 인한 시간 조정 요청',
  '해당 시간대 수업 마감',
  '다른 시간대로 재신청 부탁드립니다',
];

export function DashboardScreen({
  theme,
  onToggleTheme,
  onSwitchToMember,
  onLogout,
  session,
  todayKey,
  scheduleMap,
  setScheduleMap,
  approvalRequests,
  setApprovalRequests,
  payments,
  setPayments,
  members,
  onUpdateMember,
  operatingSettings,
  onSaveOperatingSettings,
  trainerCode,
}: DashboardScreenProps) {
  const inviteCode = trainerCode || session?.trainerCode || DEFAULT_INVITE_CODE;
  const [activeTab, setActiveTab] = useState<BottomTab>('home');
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [codeCopiedRecently, setCodeCopiedRecently] = useState(false);

  // Reject Reason Modal state
  const [rejectTargetRequest, setRejectTargetRequest] = useState<ApprovalRequest | null>(
    null,
  );
  const [rejectReason, setRejectReason] = useState('');
  const [rejectError, setRejectError] = useState<string | null>(null);

  // Workout Log Modal state
  const [editingSlotTime, setEditingSlotTime] = useState<string | null>(null);
  const [logExercises, setLogExercises] = useState('');
  const [logMemo, setLogMemo] = useState('');
  const [logError, setLogError] = useState<string | null>(null);

  // Revenue Modals state
  const [isAddPaymentOpen, setIsAddPaymentOpen] = useState(false);
  const [isRevenueDetailOpen, setIsRevenueDetailOpen] = useState(false);
  const [paymentMemberName, setPaymentMemberName] = useState('');
  const [paymentAmountInput, setPaymentAmountInput] = useState('');
  const [paymentError, setPaymentError] = useState<string | null>(null);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const trainerDisplayName =
    session?.mode === 'authenticated' && session.name ? session.name : '김철수';
  const trainerEmail =
    session?.mode === 'authenticated' && session.email
      ? session.email
      : 'trainer.kim@bonfitness.kr';

  const handleSaveSettingsWithSync = (nextSettings: TrainerOperatingSettings) => {
    onSaveOperatingSettings(nextSettings);

    // If the currently selected schedule date became a day-off, move to nearest working day
    const selectedWeekday = parseDateKey(selectedDateKey).getDay() as DayOfWeek;
    if (!nextSettings.weeklySchedule[selectedWeekday].isWorking) {
      const base = parseDateKey(selectedDateKey);
      for (let offset = 1; offset <= 7; offset += 1) {
        const candidate = addDays(base, offset);
        const w = candidate.getDay() as DayOfWeek;
        if (nextSettings.weeklySchedule[w].isWorking) {
          setSelectedDateKey(toDateKey(candidate));
          break;
        }
      }
    }

    showToast('운영 설정이 저장되었습니다.');
  };

  const todaySessions = useMemo(() => {
    const daySlots = scheduleMap[todayKey] ? Object.values(scheduleMap[todayKey]) : [];
    return daySlots
      .filter((slot) => slot.status === 'confirmed')
      .sort((a, b) => a.time.localeCompare(b.time));
  }, [scheduleMap, todayKey]);

  const totalRevenue = payments.reduce((sum, item) => sum + item.amount, 0);
  const completedCount = todaySessions.filter((s) => s.isSessionCompleted).length;
  const remainingCount = todaySessions.length - completedCount;

  const editingSession =
    editingSlotTime && scheduleMap[todayKey]?.[editingSlotTime]
      ? scheduleMap[todayKey][editingSlotTime]
      : null;

  const handleCopyInviteCode = async () => {
    try {
      await navigator.clipboard.writeText(inviteCode);
    } catch {
      // Fallback in restricted iframe contexts
    }
    setCodeCopiedRecently(true);
    setTimeout(() => setCodeCopiedRecently(false), 2000);
    showToast('초대 코드가 복사되었습니다. 카톡으로 공유하세요!');
  };

  const syncMemberRemainingByName = (memberName: string | undefined, delta: number) => {
    if (!memberName) return;
    const matched = members.find((m) => m.name === memberName);
    if (!matched) return;
    onUpdateMember(matched.id, (prev) => ({
      ...prev,
      remainingSessions: Math.min(
        prev.totalSessions,
        Math.max(0, prev.remainingSessions + delta),
      ),
    }));
  };

  // Toggle attendance/completion on a confirmed slot (reversible without deducting session)
  const handleToggleSessionCompletion = (dateKey: string, time: string) => {
    const target = scheduleMap[dateKey]?.[time];
    if (!target || target.status !== 'confirmed') return;

    const currentUsed = target.completedCount ?? 0;
    const total = target.totalCount ?? 20;

    if (target.isSessionCompleted) {
      const restoredCount =
        target.previousCompletedCount ?? Math.max(0, currentUsed - 1);
      setScheduleMap((prev) => ({
        ...prev,
        [dateKey]: {
          ...prev[dateKey],
          [time]: {
            ...target,
            completedCount: restoredCount,
            previousCompletedCount: undefined,
            isSessionCompleted: false,
          },
        },
      }));
      syncMemberRemainingByName(target.memberName, 1);
      showToast(
        `${target.memberName} 회원님 수업 완료가 취소되었습니다 (${restoredCount}/${total}회차 유지)`,
      );
      return;
    }

    const nextCount = Math.min(currentUsed + 1, total);
    setScheduleMap((prev) => ({
      ...prev,
      [dateKey]: {
        ...prev[dateKey],
        [time]: {
          ...target,
          previousCompletedCount: currentUsed,
          completedCount: nextCount,
          isSessionCompleted: true,
        },
      },
    }));
    syncMemberRemainingByName(target.memberName, -1);
    showToast(`${target.memberName} 회원님 수업 완료 (${nextCount}/${total}회차)`);
  };

  // One-touch open/close toggle for empty <-> blocked timetable slots
  const handleToggleBlockSlot = (dateKey: string, time: string) => {
    const existing = scheduleMap[dateKey]?.[time];
    if (existing && (existing.status === 'confirmed' || existing.status === 'pending')) {
      return;
    }

    setScheduleMap((prev) => {
      const dayCopy = { ...(prev[dateKey] ?? {}) };
      if (existing?.status === 'blocked') {
        delete dayCopy[time];
      } else {
        dayCopy[time] = {
          id: `blk-${dateKey}-${time}`,
          dateKey,
          time,
          status: 'blocked',
        };
      }
      return {
        ...prev,
        [dateKey]: dayCopy,
      };
    });

    if (existing?.status === 'blocked') {
      showToast(`${formatShortKoreanDate(dateKey)} ${time} 예약 가능 상태로 열렸습니다.`);
    } else {
      showToast(`${formatShortKoreanDate(dateKey)} ${time} 예약 불가로 설정되었습니다.`);
    }
  };

  // Cancel a confirmed reservation in ScheduleView -> opens the slot back up
  const handleCancelConfirmedSlot = (dateKey: string, time: string) => {
    const target = scheduleMap[dateKey]?.[time];
    if (!target || target.status !== 'confirmed') return;

    setScheduleMap((prev) => {
      const dayCopy = { ...(prev[dateKey] ?? {}) };
      delete dayCopy[time];
      return {
        ...prev,
        [dateKey]: dayCopy,
      };
    });
    if (!target.isSessionCompleted) {
      syncMemberRemainingByName(target.memberName, 1);
    }
    showToast(
      `${target.memberName} 회원님 ${formatShortKoreanDate(dateKey)} ${time} 예약이 취소되어 빈 칸으로 열렸습니다.`,
    );
  };

  // Approve pending reservation request: Yellow -> Blue + deduct 1 remaining session (reflect +1 used)
  const handleApproveRequest = (requestId: string) => {
    const req = approvalRequests.find((r) => r.id === requestId);
    if (!req) return;

    const updatedCompleted = Math.min(req.completedCount + 1, req.totalCount);
    const remainingAfter = Math.max(0, req.totalCount - updatedCompleted);

    setScheduleMap((prev) => {
      const dayCopy = { ...(prev[req.dateKey] ?? {}) };
      const existing = dayCopy[req.time];
      dayCopy[req.time] = {
        id: existing?.id ?? `confirmed-${req.id}`,
        dateKey: req.dateKey,
        time: req.time,
        status: 'confirmed',
        memberName: req.memberName,
        completedCount: updatedCompleted,
        totalCount: req.totalCount,
        isSessionCompleted: false,
      };
      return {
        ...prev,
        [req.dateKey]: dayCopy,
      };
    });

    setApprovalRequests((prev) => prev.filter((r) => r.id !== requestId));
    syncMemberRemainingByName(req.memberName, -1);
    showToast(
      `${req.memberName} 회원님 ${formatShortKoreanDate(req.dateKey)} ${req.time} 예약 확정 (${updatedCompleted}/${req.totalCount}회차 · 잔여 ${remainingAfter}회)`,
    );
  };

  const handleOpenRejectModal = (request: ApprovalRequest) => {
    setRejectTargetRequest(request);
    setRejectReason('');
    setRejectError(null);
  };

  // Confirm rejection: Yellow -> Empty (Available)
  const handleConfirmReject = (e: FormEvent) => {
    e.preventDefault();
    if (!rejectTargetRequest) return;

    if (!rejectReason.trim()) {
      setRejectError('거절 사유를 입력하거나 선택해 주세요.');
      return;
    }

    const req = rejectTargetRequest;
    setScheduleMap((prev) => {
      const dayCopy = { ...(prev[req.dateKey] ?? {}) };
      delete dayCopy[req.time];
      return {
        ...prev,
        [req.dateKey]: dayCopy,
      };
    });

    setApprovalRequests((prev) => prev.filter((r) => r.id !== req.id));
    setRejectTargetRequest(null);
    setRejectReason('');
    setRejectError(null);
    showToast(
      `${req.memberName} 회원님 예약이 거절되어 ${formatShortKoreanDate(req.dateKey)} ${req.time}이 다시 열렸습니다.`,
    );
  };

  const openLogModal = (target: ScheduleSlot) => {
    setEditingSlotTime(target.time);
    setLogExercises(target.workoutExercises ?? '');
    setLogMemo(target.workoutMemo ?? '');
    setLogError(null);
  };

  const handleAppendQuickExercise = (exercise: string) => {
    setLogExercises((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return exercise;
      if (trimmed.includes(exercise)) return trimmed;
      return `${trimmed}, ${exercise}`;
    });
    if (logError) setLogError(null);
  };

  const handleSaveWorkoutLog = (e: FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;

    if (!logExercises.trim() && !logMemo.trim()) {
      setLogError('진행한 운동 종목 또는 메모를 간단히 입력해 주세요.');
      return;
    }

    setScheduleMap((prev) => ({
      ...prev,
      [todayKey]: {
        ...prev[todayKey],
        [editingSession.time]: {
          ...editingSession,
          workoutExercises: logExercises.trim(),
          workoutMemo: logMemo.trim(),
        },
      },
    }));

    const savedMember = editingSession.memberName;
    setEditingSlotTime(null);
    setLogError(null);
    showToast(`${savedMember} 회원님 수업 일지가 저장되었습니다.`);
  };

  const handleAddPaymentSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedName = paymentMemberName.trim();
    const numericAmount = Number(paymentAmountInput.replace(/[^\d]/g, ''));

    if (!trimmedName) {
      setPaymentError('회원 이름을 입력해 주세요.');
      return;
    }
    if (!numericAmount || numericAmount <= 0) {
      setPaymentError('유효한 결제 금액을 입력해 주세요.');
      return;
    }

    const now = new Date();
    const dateLabel = `${String(now.getMonth() + 1).padStart(2, '0')}.${String(
      now.getDate(),
    ).padStart(2, '0')}`;

    const newRecord: PaymentRecord = {
      id: `pay-${Date.now()}`,
      date: dateLabel,
      memberName: trimmedName,
      amount: numericAmount,
      memo: 'PT 결제 등록',
    };

    setPayments((prev) => [newRecord, ...prev]);
    setPaymentMemberName('');
    setPaymentAmountInput('');
    setPaymentError(null);
    setIsAddPaymentOpen(false);
    showToast(
      `${trimmedName} 회원님 ${formatCurrency(numericAmount)} 결제가 등록되었습니다.`,
    );
  };

  const handleJumpToScheduleDate = (dateKey: string) => {
    setSelectedDateKey(dateKey);
    setActiveTab('schedule');
  };

  const bottomNavItems: {
    id: BottomTab;
    label: string;
    icon: typeof Home;
  }[] = [
    { id: 'home', label: '홈', icon: Home },
    { id: 'schedule', label: '일정표', icon: CalendarDays },
    { id: 'members', label: '회원관리', icon: Users },
    { id: 'mypage', label: '마이페이지', icon: UserCircle },
  ];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 transition-colors duration-200 pb-24">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 sm:h-16 bg-white/95 dark:bg-[#181A1F]/95 backdrop-blur-md border-b border-zinc-200 dark:border-zinc-800">
        <div className="max-w-5xl mx-auto h-full px-3.5 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
          <BrandLogo size="sm" onClick={() => setActiveTab('home')} />

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onSwitchToMember}
              title="회원 화면으로 전환"
              className="min-h-[40px] sm:min-h-[44px] px-2.5 sm:px-3.5 rounded-xl border border-[#A3E635] dark:border-[#65A30D] bg-[#F4FDE8] dark:bg-[#1E2614] hover:bg-[#EAFCC9] dark:hover:bg-[#263218] text-[#3F6212] dark:text-[#B8FF2A] text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" aria-hidden="true" />
              <span className="sm:hidden">회원 전환</span>
              <span className="hidden sm:inline">회원 화면 전환</span>
            </button>

            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} />

            <button
              type="button"
              onClick={onLogout}
              aria-label="로그아웃"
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
        {activeTab === 'home' && (
          <>
            {/* ① Top Section: Profile Greeting & Invite Code Badge */}
            <section
              aria-label="트레이너 프로필 및 초대 코드"
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 pb-1"
            >
              <div className="space-y-1">
                <p className="text-xs font-medium text-[#4D7C0F] dark:text-[#B8FF2A]">
                  B:ON 트레이너 워크스페이스
                </p>
                <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
                  안녕하세요, {trainerDisplayName} 트레이너님
                </h1>
              </div>

              <button
                type="button"
                onClick={handleCopyInviteCode}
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
            </section>

            {/* New Reservation Approval Requests Card (Linked to ScheduleView) */}
            {approvalRequests.length > 0 && (
              <section
                aria-label="신규 예약 승인 요청"
                className="rounded-2xl border border-amber-300/90 dark:border-amber-700/70 bg-amber-50/75 dark:bg-[#241E12] p-4 sm:p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Bell
                      className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0"
                      aria-hidden="true"
                    />
                    <h2 className="text-sm sm:text-[15px] font-bold text-amber-950 dark:text-amber-100">
                      신규 예약 승인 요청
                    </h2>
                    <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                      {approvalRequests.length}건
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleJumpToScheduleDate(approvalRequests[0].dateKey)}
                    className="text-xs font-semibold text-amber-800 dark:text-amber-300 hover:underline whitespace-nowrap shrink-0"
                  >
                    일정표에서 확인
                  </button>
                </div>

                <div className="space-y-2.5">
                  {approvalRequests.map((req) => (
                    <div
                      key={req.id}
                      className="rounded-xl border border-amber-200 dark:border-amber-800/70 bg-white dark:bg-[#1B1D22] p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="space-y-1 min-w-0">
                        <p className="text-sm sm:text-[15px] font-semibold text-zinc-900 dark:text-zinc-50 leading-snug">
                          {req.memberName} 회원이{' '}
                          <button
                            type="button"
                            onClick={() => handleJumpToScheduleDate(req.dateKey)}
                            className="underline decoration-amber-400/70 underline-offset-2 hover:text-amber-700 dark:hover:text-amber-300 font-bold"
                          >
                            {formatShortKoreanDate(req.dateKey)} {req.time}
                          </button>{' '}
                          수업을 신청했습니다.
                        </p>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                          현재 진행 회차 ({req.completedCount}/{req.totalCount}회차) · 수락 시 1회 차감 반영
                        </p>
                      </div>

                      <div className="grid grid-cols-2 sm:flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleOpenRejectModal(req)}
                          className="min-h-[42px] px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#16181D] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                        >
                          거절
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApproveRequest(req.id)}
                          className="min-h-[42px] px-4 py-2 rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] active:scale-[0.98] text-[#111315] text-xs sm:text-sm font-semibold border border-[#96E00E] whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#65A30D]"
                        >
                          수락
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ② Middle Section: Today's PT Schedule (Primary Focus) */}
            <section
              aria-label="오늘의 스케줄"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-zinc-100 dark:border-zinc-800/80">
                <div className="space-y-0.5">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50">
                    {formatKoreanDateWithWeekday(todayKey)} 오늘의 스케줄
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                    수업 사이 1분 안에 출석 체크와 운동 일지를 바로 남기세요.
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-300 tabular-nums shrink-0">
                  <span>예정 {remainingCount}건</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#4D7C0F] dark:text-[#B8FF2A] font-semibold">
                    완료 {completedCount}건
                  </span>
                </div>
              </div>

              {/* PT Session Timeline List */}
              {todaySessions.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <p className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
                    오늘 확정된 PT 수업이 없습니다.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleJumpToScheduleDate(todayKey)}
                    className="text-xs font-semibold text-[#4D7C0F] dark:text-[#B8FF2A] hover:underline"
                  >
                    일정표에서 스케줄 확인하기
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {todaySessions.map((item) => {
                    const hasLog = Boolean(item.workoutExercises || item.workoutMemo);
                    const isDone = Boolean(item.isSessionCompleted);
                    return (
                      <article
                        key={item.id}
                        className={`rounded-2xl border p-4 sm:p-5 transition-colors duration-150 ${
                          isDone
                            ? 'border-[#BEF264]/80 dark:border-[#4D7C0F]/60 bg-[#F9FFF0] dark:bg-[#192014]'
                            : 'border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-[#16181D] hover:border-zinc-300 dark:hover:border-zinc-700'
                        }`}
                      >
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                          {/* Left Info Row: Time | Name | Session Count */}
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                              <span
                                className={`font-mono text-base sm:text-lg font-bold tabular-nums ${
                                  isDone
                                    ? 'text-[#4D7C0F] dark:text-[#B8FF2A]'
                                    : 'text-zinc-900 dark:text-zinc-50'
                                }`}
                              >
                                {item.time}
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-zinc-300 dark:text-zinc-700"
                              >
                                |
                              </span>
                              <span
                                className={`text-base sm:text-lg font-bold ${
                                  isDone
                                    ? 'text-zinc-700 dark:text-zinc-200'
                                    : 'text-zinc-900 dark:text-zinc-50'
                                }`}
                              >
                                {item.memberName} 회원
                              </span>
                              <span
                                aria-hidden="true"
                                className="text-zinc-300 dark:text-zinc-700"
                              >
                                |
                              </span>
                              <span
                                className={`font-mono text-sm font-semibold tabular-nums ${
                                  isDone
                                    ? 'text-[#4D7C0F] dark:text-[#B8FF2A]'
                                    : 'text-zinc-600 dark:text-zinc-300'
                                }`}
                              >
                                ({item.completedCount}/{item.totalCount}회차)
                              </span>
                            </div>

                            {hasLog && (
                              <p className="text-xs sm:text-[13px] text-zinc-600 dark:text-zinc-400 truncate max-w-xl">
                                일지: {item.workoutExercises || item.workoutMemo}
                                {item.workoutExercises && item.workoutMemo
                                  ? ` · ${item.workoutMemo}`
                                  : ''}
                              </p>
                            )}
                          </div>

                          {/* Right One-Click Action Buttons */}
                          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                handleToggleSessionCompletion(todayKey, item.time)
                              }
                              aria-label={
                                isDone
                                  ? `${item.memberName} 회원님 수업 완료 취소`
                                  : `${item.memberName} 회원님 출석 및 수업 완료`
                              }
                              title={
                                isDone
                                  ? '클릭하면 완료 처리가 취소되고 회차가 복원됩니다'
                                  : '클릭하여 출석 및 수업 완료 처리'
                              }
                              className={`min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-all duration-150 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16] ${
                                isDone
                                  ? 'bg-[#ECFCCB] dark:bg-[#233015] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-[#3F6212] dark:text-[#B8FF2A] hover:text-zinc-700 dark:hover:text-zinc-200 border border-[#BEF264] dark:border-[#4D7C0F] hover:border-zinc-300 dark:hover:border-zinc-600'
                                  : 'bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] border border-[#96E00E]'
                              }`}
                            >
                              {isDone ? (
                                <>
                                  <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                                  <span>완료됨</span>
                                  <span className="text-[11px] font-medium opacity-75">
                                    · 취소
                                  </span>
                                </>
                              ) : (
                                <span>출석/수업완료</span>
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => openLogModal(item)}
                              className="min-h-[44px] px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] hover:bg-zinc-100 dark:hover:bg-[#262930] text-zinc-800 dark:text-zinc-100 text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                            >
                              <FileEdit
                                className="w-4 h-4 text-zinc-500 dark:text-zinc-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{hasLog ? '일지수정' : '일지작성'}</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* ③ Bottom Section: Monthly Revenue Summary Card */}
            <section
              aria-label="이번 달 매출 현황"
              className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-4"
            >
              {/* Top Line */}
              <div className="flex items-center justify-between gap-4">
                <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                  이번 달 매출
                </h2>
                <button
                  type="button"
                  onClick={() => setIsRevenueDetailOpen(true)}
                  className="min-h-[36px] px-2 -mr-2 rounded-lg text-xs sm:text-sm font-semibold text-zinc-600 dark:text-zinc-300 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1 whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                >
                  <span>전체보기</span>
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              {/* Main Line */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-display text-3xl sm:text-[34px] font-extrabold tracking-tight text-zinc-900 dark:text-white tabular-nums">
                    {formatCurrency(totalRevenue)}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                    누적 결제 {payments.length}건 기준
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setPaymentError(null);
                    setIsAddPaymentOpen(true);
                  }}
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-zinc-900 dark:bg-[#B8FF2A] hover:bg-zinc-800 dark:hover:bg-[#AAFA12] active:scale-[0.98] text-white dark:text-[#111315] font-semibold text-sm inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                >
                  <Plus className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>결제 추가</span>
                </button>
              </div>
            </section>
          </>
        )}

        {/* [일정표] Tab View */}
        {activeTab === 'schedule' && (
          <ScheduleView
            todayKey={todayKey}
            selectedDateKey={selectedDateKey}
            onSelectDateKey={setSelectedDateKey}
            scheduleMap={scheduleMap}
            approvalRequests={approvalRequests}
            operatingSettings={operatingSettings}
            onToggleBlockSlot={handleToggleBlockSlot}
            onApproveRequest={handleApproveRequest}
            onOpenRejectModal={handleOpenRejectModal}
            onCancelConfirmedSlot={handleCancelConfirmedSlot}
            onToggleTodaySessionComplete={handleToggleSessionCompletion}
          />
        )}

        {/* [회원관리] Tab View */}
        {activeTab === 'members' && (
          <MembersView
            members={members}
            onUpdateMember={onUpdateMember}
            onShowToast={showToast}
          />
        )}

        {/* [마이페이지] Tab View */}
        {activeTab === 'mypage' && (
          <MyPageView
            trainerName={trainerDisplayName}
            trainerEmail={trainerEmail}
            inviteCode={inviteCode}
            codeCopiedRecently={codeCopiedRecently}
            onCopyInviteCode={handleCopyInviteCode}
            onLogout={onLogout}
            operatingSettings={operatingSettings}
            onSaveOperatingSettings={handleSaveSettingsWithSync}
          />
        )}
      </main>

      {/* Toast Notification (Positioned cleanly above the fixed bottom bar) */}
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

      {/* Fixed Bottom Tab Bar (4 Tabs) */}
      <nav
        aria-label="하단 고정 탭 메뉴"
        className="fixed bottom-0 left-0 right-0 z-30 h-15 bg-white/95 dark:bg-[#181A1F]/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800"
      >
        <div className="max-w-5xl mx-auto h-full grid grid-cols-4 items-center">
          {bottomNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`relative h-full flex flex-col items-center justify-center gap-1 text-[11px] sm:text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#84CC16] ${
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

      {/* Reject Reason Modal */}
      {rejectTargetRequest && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2
                  id="reject-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
                >
                  예약 거절 사유 입력
                </h2>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {rejectTargetRequest.memberName} 회원 ·{' '}
                  {formatShortKoreanDate(rejectTargetRequest.dateKey)}{' '}
                  {rejectTargetRequest.time}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectTargetRequest(null)}
                aria-label="거절 사유 모달 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} noValidate className="space-y-4">
              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  자주 사용하는 사유
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {REJECT_REASON_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setRejectReason(preset);
                        if (rejectError) setRejectError(null);
                      }}
                      className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                        rejectReason === preset
                          ? 'border-[#84CC16] dark:border-[#B8FF2A] bg-[#F4FDE8] dark:bg-[#1E2614] text-zinc-900 dark:text-zinc-50'
                          : 'border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#141518] text-zinc-700 dark:text-zinc-300 hover:border-zinc-300 dark:hover:border-zinc-600'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="reject-reason-input"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                >
                  거절 사유
                </label>
                <textarea
                  id="reject-reason-input"
                  rows={3}
                  value={rejectReason}
                  onChange={(e) => {
                    setRejectReason(e.target.value);
                    if (rejectError) setRejectError(null);
                  }}
                  placeholder="예: 개인 일정으로 인한 시간 조정 요청"
                  className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 text-sm resize-none focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
                />
              </div>

              {rejectError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{rejectError}</span>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setRejectTargetRequest(null)}
                  className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-zinc-900 dark:bg-zinc-100 hover:bg-zinc-800 dark:hover:bg-white text-white dark:text-zinc-900 text-sm font-semibold transition-colors"
                >
                  거절 확정
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Workout Log Modal */}
      {editingSession && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="workout-log-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2
                  id="workout-log-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
                >
                  간편 수업 일지 작성
                </h2>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
                  {editingSession.memberName} 회원 · {editingSession.time} ·{' '}
                  {editingSession.completedCount}/{editingSession.totalCount}회차
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingSlotTime(null)}
                aria-label="모달 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveWorkoutLog} className="space-y-4">
              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  자주 쓰는 종목 빠른 추가
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_EXERCISES.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => handleAppendQuickExercise(ex)}
                      className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#141518] hover:border-[#84CC16] dark:hover:border-[#B8FF2A] text-xs font-medium text-zinc-700 dark:text-zinc-200 transition-colors"
                    >
                      + {ex}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="log-exercises"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                >
                  오늘 진행한 운동 종목
                </label>
                <input
                  id="log-exercises"
                  type="text"
                  value={logExercises}
                  onChange={(e) => {
                    setLogExercises(e.target.value);
                    if (logError) setLogError(null);
                  }}
                  placeholder="예: 바벨 스쿼트 4세트, 루마니안 데드리프트 3세트"
                  className="w-full min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 text-sm focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="log-memo"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                >
                  수업 메모 및 피드백
                </label>
                <textarea
                  id="log-memo"
                  rows={3}
                  value={logMemo}
                  onChange={(e) => {
                    setLogMemo(e.target.value);
                    if (logError) setLogError(null);
                  }}
                  placeholder="자세 피드백, 중량 변화, 다음 수업 계획 등을 간단히 기록하세요."
                  className="w-full p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 text-sm resize-none focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
                />
              </div>

              {logError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{logError}</span>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setEditingSlotTime(null)}
                  className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-sm font-semibold border border-[#96E00E]"
                >
                  일지 저장
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Payment Modal */}
      {isAddPaymentOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-payment-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2
                  id="add-payment-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
                >
                  결제 추가
                </h2>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
                  등록 시 이번 달 매출 총액에 즉시 합산됩니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsAddPaymentOpen(false)}
                aria-label="결제 추가 창 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleAddPaymentSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="payment-member-name"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                >
                  회원 이름
                </label>
                <input
                  id="payment-member-name"
                  type="text"
                  value={paymentMemberName}
                  onChange={(e) => {
                    setPaymentMemberName(e.target.value);
                    if (paymentError) setPaymentError(null);
                  }}
                  placeholder="예: 홍길동"
                  className="w-full min-h-[46px] px-4 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 text-[15px] focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="payment-amount"
                  className="block text-sm font-medium text-zinc-700 dark:text-zinc-200"
                >
                  결제 금액 (원)
                </label>
                <div className="relative">
                  <input
                    id="payment-amount"
                    type="text"
                    inputMode="numeric"
                    value={
                      paymentAmountInput
                        ? Number(paymentAmountInput).toLocaleString('ko-KR')
                        : ''
                    }
                    onChange={(e) => {
                      const digitsOnly = e.target.value.replace(/[^\d]/g, '');
                      setPaymentAmountInput(digitsOnly);
                      if (paymentError) setPaymentError(null);
                    }}
                    placeholder="예: 550,000"
                    className="w-full min-h-[46px] pl-4 pr-10 rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-zinc-50/70 dark:bg-[#141518] text-zinc-900 dark:text-zinc-100 font-mono tabular-nums text-[15px] focus:outline-none focus:border-[#84CC16] dark:focus:border-[#B8FF2A] focus:ring-2 focus:ring-[#B8FF2A]/25"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-zinc-500 dark:text-zinc-400">
                    원
                  </span>
                </div>
              </div>

              {paymentError && (
                <div
                  role="alert"
                  className="flex items-center gap-2 text-sm text-red-600 dark:text-red-400"
                >
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{paymentError}</span>
                </div>
              )}

              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setIsAddPaymentOpen(false)}
                  className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930]"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[46px] rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-sm font-semibold border border-[#96E00E]"
                >
                  등록
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Monthly Revenue Detail Modal */}
      {isRevenueDetailOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="revenue-detail-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5 shadow-xl max-h-[85vh] flex flex-col">
            <div className="flex items-start justify-between gap-4 shrink-0">
              <div className="space-y-1">
                <h2
                  id="revenue-detail-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
                >
                  이번 달 매출 상세 내역
                </h2>
                <p className="text-sm font-semibold text-[#4D7C0F] dark:text-[#B8FF2A] tabular-nums">
                  총 {formatCurrency(totalRevenue)} · {payments.length}건
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsRevenueDetailOpen(false)}
                aria-label="매출 상세 내역 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 pr-1">
              {payments.map((record) => (
                <div
                  key={record.id}
                  className="py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                      {record.memberName} 회원
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      <span className="font-mono tabular-nums">{record.date}</span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>{record.memo}</span>
                    </p>
                  </div>
                  <span className="font-mono text-sm sm:text-[15px] font-bold text-zinc-900 dark:text-zinc-100 tabular-nums whitespace-nowrap shrink-0">
                    +{formatCurrency(record.amount)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center gap-2.5 pt-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setIsRevenueDetailOpen(false);
                  setPaymentError(null);
                  setIsAddPaymentOpen(true);
                }}
                className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-800 dark:text-zinc-100 hover:bg-zinc-50 dark:hover:bg-[#262930] inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>결제 추가</span>
              </button>
              <button
                type="button"
                onClick={() => setIsRevenueDetailOpen(false)}
                className="flex-1 min-h-[46px] rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-sm font-semibold border border-[#96E00E]"
              >
                닫기
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
