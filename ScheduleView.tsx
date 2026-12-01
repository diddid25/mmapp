import { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Lock,
  Unlock,
  X,
} from 'lucide-react';
import { ApprovalRequest, ScheduleMap, ScheduleSlot } from '../types/schedule';
import { DayOfWeek, TrainerOperatingSettings } from '../types/settings';

interface ScheduleViewProps {
  todayKey: string;
  selectedDateKey: string;
  onSelectDateKey: (dateKey: string) => void;
  scheduleMap: ScheduleMap;
  approvalRequests: ApprovalRequest[];
  operatingSettings: TrainerOperatingSettings;
  onToggleBlockSlot: (dateKey: string, time: string) => void;
  onApproveRequest: (requestId: string) => void;
  onOpenRejectModal: (request: ApprovalRequest) => void;
  onCancelConfirmedSlot: (dateKey: string, time: string) => void;
  onToggleTodaySessionComplete: (dateKey: string, time: string) => void;
}

const WEEKDAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

// Generate 09:00 ~ 22:00 in 30-minute intervals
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

function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatKoreanDateLabel(dateKey: string): string {
  const date = parseDateKey(dateKey);
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const weekday = WEEKDAY_LABELS[date.getDay()];
  return `${date.getFullYear()}년 ${month}월 ${day}일 (${weekday})`;
}

export function ScheduleView({
  todayKey,
  selectedDateKey,
  onSelectDateKey,
  scheduleMap,
  approvalRequests,
  operatingSettings,
  onToggleBlockSlot,
  onApproveRequest,
  onOpenRejectModal,
  onCancelConfirmedSlot,
  onToggleTodaySessionComplete,
}: ScheduleViewProps) {
  const initialDate = parseDateKey(selectedDateKey);
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth()); // 0-indexed

  const [inspectedSlot, setInspectedSlot] = useState<ScheduleSlot | null>(null);

  const calendarDays = useMemo(() => {
    const firstOfMonth = new Date(viewYear, viewMonth, 1);
    const startWeekday = firstOfMonth.getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

    const cells: {
      dateKey: string;
      dayNumber: number;
      isCurrentMonth: boolean;
      isWorkingDay: boolean;
      lessonCount: number;
    }[] = [];

    for (let i = 0; i < totalCells; i += 1) {
      const cellDate = new Date(viewYear, viewMonth, 1 - startWeekday + i);
      const dateKey = toDateKey(cellDate);
      const weekday = cellDate.getDay() as DayOfWeek;
      const isWorkingDay = operatingSettings.weeklySchedule[weekday].isWorking;
      const daySlots = scheduleMap[dateKey] ? Object.values(scheduleMap[dateKey]) : [];
      const lessonCount = daySlots.filter(
        (slot) => slot.status === 'confirmed' || slot.status === 'pending',
      ).length;

      cells.push({
        dateKey,
        dayNumber: cellDate.getDate(),
        isCurrentMonth: cellDate.getMonth() === viewMonth,
        isWorkingDay,
        lessonCount,
      });
    }

    return cells;
  }, [viewYear, viewMonth, scheduleMap, operatingSettings]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleJumpToday = () => {
    const todayDate = parseDateKey(todayKey);
    setViewYear(todayDate.getFullYear());
    setViewMonth(todayDate.getMonth());
    const todayRule =
      operatingSettings.weeklySchedule[todayDate.getDay() as DayOfWeek];
    if (todayRule.isWorking) {
      onSelectDateKey(todayKey);
    }
  };

  const handleSelectCalendarCell = (
    dateKey: string,
    isCurrentMonth: boolean,
    isWorkingDay: boolean,
  ) => {
    if (!isWorkingDay) return;
    onSelectDateKey(dateKey);
    if (!isCurrentMonth) {
      const d = parseDateKey(dateKey);
      setViewYear(d.getFullYear());
      setViewMonth(d.getMonth());
    }
  };

  const selectedDayMap = scheduleMap[selectedDateKey] ?? {};
  const selectedWeekday = parseDateKey(selectedDateKey).getDay() as DayOfWeek;
  const selectedDayRule = operatingSettings.weeklySchedule[selectedWeekday];
  const selectedDayLessonsCount = Object.values(selectedDayMap).filter(
    (s) => s.status === 'confirmed' || s.status === 'pending',
  ).length;
  const selectedDayBlockedCount = Object.values(selectedDayMap).filter(
    (s) => s.status === 'blocked',
  ).length;

  const findMatchingApprovalRequest = (slot: ScheduleSlot) => {
    return approvalRequests.find(
      (req) =>
        req.id === slot.requestId ||
        (req.dateKey === slot.dateKey && req.time === slot.time),
    );
  };

  return (
    <div className="space-y-6">
      {/* ① Top Monthly Calendar */}
      <section
        aria-label="월간 수업 달력"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-4"
      >
        {/* Month Header */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 sm:gap-3">
            <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-800 dark:text-zinc-200 tabular-nums">
              {viewYear}년 {viewMonth + 1}월
            </h1>
            <button
              type="button"
              onClick={handleJumpToday}
              className="min-h-[32px] px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-[#141518] hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-medium text-zinc-700 dark:text-zinc-300 transition-colors whitespace-nowrap"
            >
              오늘
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="이전 달"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#16181D] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 inline-flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="다음 달"
              className="min-h-[40px] min-w-[40px] rounded-xl border border-zinc-200 dark:border-zinc-700/80 bg-white dark:bg-[#16181D] hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 inline-flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Weekday Header Row */}
        <div className="grid grid-cols-7 text-center border-b border-zinc-100 dark:border-zinc-800 pb-2">
          {WEEKDAY_LABELS.map((day) => (
            <span
              key={day}
              className="text-xs font-medium text-zinc-500 dark:text-zinc-400 py-1"
            >
              {day}
            </span>
          ))}
        </div>

        {/* Calendar Grid */}
        <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
          {calendarDays.map((cell) => {
            const isSelected = cell.dateKey === selectedDateKey && cell.isWorkingDay;
            const isToday = cell.dateKey === todayKey;

            return (
              <button
                key={cell.dateKey}
                type="button"
                disabled={!cell.isWorkingDay}
                aria-disabled={!cell.isWorkingDay}
                onClick={() =>
                  handleSelectCalendarCell(
                    cell.dateKey,
                    cell.isCurrentMonth,
                    cell.isWorkingDay,
                  )
                }
                aria-label={`${formatKoreanDateLabel(cell.dateKey)}${
                  !cell.isWorkingDay
                    ? ' 휴무일 (선택 불가)'
                    : cell.lessonCount > 0
                      ? ` 수업 ${cell.lessonCount}건`
                      : ''
                }`}
                className={`min-h-[54px] sm:min-h-[64px] p-1.5 sm:p-2 rounded-xl flex flex-col items-center justify-between transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16] ${
                  !cell.isWorkingDay
                    ? 'opacity-35 bg-zinc-100/80 dark:bg-zinc-900/60 cursor-not-allowed'
                    : isSelected
                      ? 'bg-zinc-900 dark:bg-[#232730] ring-2 ring-[#84CC16] dark:ring-[#A3E635]'
                      : isToday
                        ? 'bg-zinc-100/90 dark:bg-zinc-800/70 hover:bg-zinc-200/70 dark:hover:bg-zinc-800'
                        : 'hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50'
                }`}
              >
                {/* Calm Dark / Muted Gray Date Number */}
                <span
                  className={`text-xs sm:text-sm font-medium tabular-nums ${
                    !cell.isWorkingDay
                      ? 'text-zinc-400 dark:text-zinc-600'
                      : isSelected
                        ? 'text-zinc-100 dark:text-zinc-100 font-semibold'
                        : cell.isCurrentMonth
                          ? 'text-zinc-800 dark:text-zinc-300'
                          : 'text-zinc-400 dark:text-zinc-600'
                  }`}
                >
                  {cell.dayNumber}
                </span>

                {/* Neon Lime Lesson Count Only (or quiet 휴무 marker on day-off) */}
                {!cell.isWorkingDay ? (
                  <span className="text-[10px] font-medium text-zinc-400 dark:text-zinc-600 leading-none h-4 flex items-center">
                    휴무
                  </span>
                ) : (
                  <span
                    className={`font-mono text-xs sm:text-[13px] font-extrabold tabular-nums leading-none h-4 flex items-center ${
                      cell.lessonCount > 0
                        ? isSelected
                          ? 'text-[#A3E635]'
                          : 'text-[#65A30D] dark:text-[#A3E635]'
                        : 'text-transparent select-none'
                    }`}
                  >
                    {cell.lessonCount > 0 ? cell.lessonCount : '0'}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-[11px] sm:text-xs text-zinc-500 dark:text-zinc-400 text-right">
          날짜 하단의 <span className="font-semibold text-[#65A30D] dark:text-[#A3E635]">연두색 숫자</span>는 해당 일자의 총 수업 건수이며, 마이페이지에서 설정한 휴무일은 선택할 수 없습니다.
        </p>
      </section>

      {/* ② Bottom Vertical 30-Min Timetable */}
      <section
        aria-label="선택 날짜 시간표"
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-4 sm:p-6 space-y-4"
      >
        {/* Selected Date Header & Legend */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3.5 border-b border-zinc-100 dark:border-zinc-800">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#65A30D] dark:text-[#A3E635]" aria-hidden="true" />
              <h2 className="font-display text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-50">
                {formatKoreanDateLabel(selectedDateKey)} 타임테이블
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
              {selectedDayRule.isWorking ? (
                <>
                  근무 {selectedDayRule.startTime}~{selectedDayRule.endTime}
                  {operatingSettings.lunchBreak.enabled
                    ? ` · 휴게 ${operatingSettings.lunchBreak.startTime}~${operatingSettings.lunchBreak.endTime}`
                    : ''}{' '}
                  · 수업 {selectedDayLessonsCount}건 · 개인일정 {selectedDayBlockedCount}건
                </>
              ) : (
                '마이페이지에서 휴무일로 지정된 요일입니다.'
              )}
            </p>
          </div>

          {/* Color State Legend */}
          <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-zinc-600 dark:text-zinc-300 shrink-0">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border border-zinc-300 dark:border-zinc-600 bg-white dark:bg-[#16181D]" />
              예약 가능
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-amber-300 dark:bg-amber-500/80" />
              승인 대기
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded bg-sky-400 dark:bg-sky-500/80" />
              예약 확정
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded border border-zinc-300 dark:border-zinc-600 bg-diagonal-stripe" />
              예약 불가
            </span>
          </div>
        </div>

        {/* 30-Minute Slots Vertical List (09:00 ~ 22:00) */}
        <div className="space-y-2">
          {TIME_SLOTS.map((time) => {
            const slot = selectedDayMap[time];
            const isHourMark = time.endsWith(':00');

            // Preserve confirmed or pending bookings first
            if (slot?.status === 'pending' || slot?.status === 'confirmed') {
              // Fall through to pending / confirmed rendering below
            } else {
              const isDayOff = !selectedDayRule.isWorking;
              const isOutsideWorkingHours =
                selectedDayRule.isWorking &&
                (time < selectedDayRule.startTime || time >= selectedDayRule.endTime);
              const isLunchBreak =
                selectedDayRule.isWorking &&
                operatingSettings.lunchBreak.enabled &&
                time >= operatingSettings.lunchBreak.startTime &&
                time < operatingSettings.lunchBreak.endTime;

              // System-locked slots from MyPage operating settings
              if (isDayOff || isOutsideWorkingHours || isLunchBreak) {
                const lockLabel = isDayOff
                  ? '휴무일'
                  : isLunchBreak
                    ? '휴게 시간 (점심시간)'
                    : '근무 외 시간';
                return (
                  <div key={time} className="flex items-stretch gap-3 sm:gap-4">
                    <div className="w-12 sm:w-14 pt-2.5 shrink-0 text-right">
                      <span
                        className={`font-mono text-xs sm:text-sm tabular-nums ${
                          isHourMark
                            ? 'font-semibold text-zinc-500 dark:text-zinc-500'
                            : 'font-normal text-zinc-400 dark:text-zinc-600'
                        }`}
                      >
                        {time}
                      </span>
                    </div>

                    <div
                      aria-disabled="true"
                      className="flex-1 min-h-[46px] px-3.5 sm:px-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-diagonal-stripe flex items-center justify-between gap-2 text-left cursor-not-allowed opacity-80"
                    >
                      <span className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500 shrink-0" aria-hidden="true" />
                        {lockLabel}
                      </span>
                      <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 whitespace-nowrap">
                        마이페이지 설정
                      </span>
                    </div>
                  </div>
                );
              }

              // 1. Empty / Available Slot
              if (!slot) {
                return (
                  <div key={time} className="flex items-stretch gap-3 sm:gap-4">
                    <div className="w-12 sm:w-14 pt-2.5 shrink-0 text-right">
                      <span
                        className={`font-mono text-xs sm:text-sm tabular-nums ${
                          isHourMark
                            ? 'font-semibold text-zinc-700 dark:text-zinc-300'
                            : 'font-normal text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {time}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleBlockSlot(selectedDateKey, time)}
                      className="group flex-1 min-h-[46px] px-3.5 sm:px-4 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#16181D] hover:border-zinc-400 dark:hover:border-zinc-600 hover:bg-zinc-50 dark:hover:bg-[#1D2026] flex items-center justify-between gap-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                    >
                      <span className="text-xs sm:text-sm text-zinc-400 dark:text-zinc-500 group-hover:text-zinc-600 dark:group-hover:text-zinc-300">
                        예약 가능
                      </span>
                      <span className="text-[11px] font-medium text-zinc-400 dark:text-zinc-500 opacity-0 group-hover:opacity-100 transition-opacity inline-flex items-center gap-1">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        터치해 닫기
                      </span>
                    </button>
                  </div>
                );
              }

              // 2. Manual Blocked Slot (Gray Diagonal Stripe)
              if (slot.status === 'blocked') {
                return (
                  <div key={time} className="flex items-stretch gap-3 sm:gap-4">
                    <div className="w-12 sm:w-14 pt-2.5 shrink-0 text-right">
                      <span
                        className={`font-mono text-xs sm:text-sm tabular-nums ${
                          isHourMark
                            ? 'font-semibold text-zinc-700 dark:text-zinc-300'
                            : 'font-normal text-zinc-400 dark:text-zinc-500'
                        }`}
                      >
                        {time}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleBlockSlot(selectedDateKey, time)}
                      className="group flex-1 min-h-[46px] px-3.5 sm:px-4 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-diagonal-stripe flex items-center justify-between gap-2 text-left transition-colors hover:border-zinc-400 dark:hover:border-zinc-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#84CC16]"
                    >
                      <span className="text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-300 inline-flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400 shrink-0" aria-hidden="true" />
                        트레이너 개인 일정
                      </span>
                      <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1">
                        <Unlock className="w-3 h-3" aria-hidden="true" />
                        터치해 열기
                      </span>
                    </button>
                  </div>
                );
              }
            }

            // 3. Pending Approval Slot (Yellow Block)
            if (slot.status === 'pending') {
              return (
                <div key={time} className="flex items-stretch gap-3 sm:gap-4">
                  <div className="w-12 sm:w-14 pt-2.5 shrink-0 text-right">
                    <span
                      className={`font-mono text-xs sm:text-sm tabular-nums ${
                        isHourMark
                          ? 'font-semibold text-zinc-700 dark:text-zinc-300'
                          : 'font-normal text-zinc-400 dark:text-zinc-500'
                      }`}
                    >
                      {time}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setInspectedSlot(slot)}
                    className="flex-1 min-h-[50px] px-3.5 sm:px-4 py-2 rounded-xl border border-amber-300 dark:border-amber-700/80 bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100/80 dark:hover:bg-amber-950/60 flex items-center justify-between gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                  >
                    <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <span className="text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300">
                        [승인 대기]
                      </span>
                      <span className="text-xs sm:text-sm font-semibold text-amber-950 dark:text-amber-100">
                        {slot.memberName} 회원
                      </span>
                      <span className="font-mono text-xs text-amber-800/90 dark:text-amber-200/80 tabular-nums">
                        ({slot.completedCount}/{slot.totalCount}회차)
                      </span>
                    </div>
                    <span className="text-[11px] font-semibold text-amber-800 dark:text-amber-300 whitespace-nowrap shrink-0">
                      승인/거절
                    </span>
                  </button>
                </div>
              );
            }

            // 4. Confirmed Slot (Blue Block)
            return (
              <div key={time} className="flex items-stretch gap-3 sm:gap-4">
                <div className="w-12 sm:w-14 pt-2.5 shrink-0 text-right">
                  <span
                    className={`font-mono text-xs sm:text-sm tabular-nums ${
                      isHourMark
                        ? 'font-semibold text-zinc-700 dark:text-zinc-300'
                        : 'font-normal text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {time}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setInspectedSlot(slot)}
                  className="flex-1 min-h-[50px] px-3.5 sm:px-4 py-2 rounded-xl border border-sky-300 dark:border-sky-700/80 bg-sky-50 dark:bg-sky-950/40 hover:bg-sky-100/80 dark:hover:bg-sky-950/60 flex items-center justify-between gap-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <div className="min-w-0 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-xs sm:text-sm font-bold text-sky-800 dark:text-sky-300">
                      [확정]
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-sky-950 dark:text-sky-100">
                      {slot.memberName} 회원
                    </span>
                    <span className="font-mono text-xs text-sky-800/90 dark:text-sky-200/80 tabular-nums">
                      ({slot.completedCount}/{slot.totalCount}회차)
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 whitespace-nowrap shrink-0 inline-flex items-center gap-1">
                    {slot.isSessionCompleted ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        완료됨
                      </>
                    ) : (
                      '상세'
                    )}
                  </span>
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Slot Detail / Action Modal (for Pending & Confirmed Slots) */}
      {inspectedSlot && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="slot-detail-modal-title"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/55 backdrop-blur-xs"
        >
          <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-[#1B1D22] p-5 sm:p-6 space-y-5 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <p
                  className={`text-xs font-bold ${
                    inspectedSlot.status === 'pending'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-sky-600 dark:text-sky-400'
                  }`}
                >
                  {inspectedSlot.status === 'pending' ? '승인 대기 중인 예약' : '확정된 PT 수업'}
                </p>
                <h3
                  id="slot-detail-modal-title"
                  className="font-display text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-50"
                >
                  {inspectedSlot.memberName} 회원
                </h3>
                <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 flex items-center gap-2 tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {formatKoreanDateLabel(inspectedSlot.dateKey)} {inspectedSlot.time}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    ({inspectedSlot.completedCount}/{inspectedSlot.totalCount}회차)
                  </span>
                </p>
              </div>

              <button
                type="button"
                onClick={() => setInspectedSlot(null)}
                aria-label="상세 창 닫기"
                className="min-h-[40px] min-w-[40px] rounded-xl inline-flex items-center justify-center text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {inspectedSlot.status === 'pending' ? (
              <div className="flex items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    const req = findMatchingApprovalRequest(inspectedSlot);
                    setInspectedSlot(null);
                    if (req) {
                      onOpenRejectModal(req);
                    }
                  }}
                  className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930]"
                >
                  거절
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const req = findMatchingApprovalRequest(inspectedSlot);
                    setInspectedSlot(null);
                    if (req) {
                      onApproveRequest(req.id);
                    }
                  }}
                  className="flex-1 min-h-[46px] rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-sm font-semibold border border-[#96E00E]"
                >
                  수락
                </button>
              </div>
            ) : (
              <div className="space-y-3 pt-1">
                {inspectedSlot.dateKey === todayKey && (
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTodaySessionComplete(
                        inspectedSlot.dateKey,
                        inspectedSlot.time,
                      );
                      setInspectedSlot(null);
                    }}
                    className="w-full min-h-[46px] rounded-xl bg-[#B8FF2A] hover:bg-[#AAFA12] text-[#111315] text-sm font-semibold border border-[#96E00E]"
                  >
                    {inspectedSlot.isSessionCompleted
                      ? '수업 완료 취소 (회차 복원)'
                      : '출석/수업완료 처리'}
                  </button>
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onCancelConfirmedSlot(inspectedSlot.dateKey, inspectedSlot.time);
                      setInspectedSlot(null);
                    }}
                    className="flex-1 min-h-[46px] rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-950/50 text-sm font-semibold text-red-700 dark:text-red-300"
                  >
                    예약 취소 (빈 칸 열기)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInspectedSlot(null)}
                    className="flex-1 min-h-[46px] rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-[#1E2025] text-sm font-semibold text-zinc-700 dark:text-zinc-200 hover:bg-zinc-50 dark:hover:bg-[#262930]"
                  >
                    닫기
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
