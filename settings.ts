export type CancellationRule = '24h' | '12h' | '6h' | 'no-same-day';

export type BookingHorizonWeeks = 1 | 2 | 4;

// 0 = Sunday, 1 = Monday, ..., 6 = Saturday
export type DayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface DayScheduleRule {
  isWorking: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface LunchBreakRule {
  enabled: boolean;
  startTime: string; // HH:mm
  endTime: string; // HH:mm
}

export interface TrainerOperatingSettings {
  centerName: string;
  cancellationRule: CancellationRule;
  cancellationNotice: string;
  weeklySchedule: Record<DayOfWeek, DayScheduleRule>;
  lunchBreak: LunchBreakRule;
  bookingHorizonWeeks: BookingHorizonWeeks;
}

export const CANCELLATION_RULE_OPTIONS: {
  value: CancellationRule;
  label: string;
  shortLabel: string;
}[] = [
  { value: '24h', label: '수업 시작 24시간 전까지', shortLabel: '24시간 전까지' },
  { value: '12h', label: '수업 시작 12시간 전까지 (기본값)', shortLabel: '12시간 전까지' },
  { value: '6h', label: '수업 시작 6시간 전까지', shortLabel: '6시간 전까지' },
  { value: 'no-same-day', label: '당일 취소 불가', shortLabel: '당일 취소 불가' },
];

export const BOOKING_HORIZON_OPTIONS: {
  value: BookingHorizonWeeks;
  label: string;
}[] = [
  { value: 1, label: '오늘부터 1주 후까지' },
  { value: 2, label: '오늘부터 2주 후까지 (기본값)' },
  { value: 4, label: '오늘부터 4주 후까지' },
];

export const ORDERED_DAYS: { day: DayOfWeek; label: string; short: string }[] = [
  { day: 1, label: '월요일', short: '월' },
  { day: 2, label: '화요일', short: '화' },
  { day: 3, label: '수요일', short: '수' },
  { day: 4, label: '목요일', short: '목' },
  { day: 5, label: '금요일', short: '금' },
  { day: 6, label: '토요일', short: '토' },
  { day: 0, label: '일요일', short: '일' },
];

export const DEFAULT_OPERATING_SETTINGS: TrainerOperatingSettings = {
  centerName: '비온 피트니스 강남점',
  cancellationRule: '12h',
  cancellationNotice: '당일 취소 시 수업 횟수가 정상 차감됩니다.',
  weeklySchedule: {
    1: { isWorking: true, startTime: '10:00', endTime: '22:00' },
    2: { isWorking: true, startTime: '10:00', endTime: '22:00' },
    3: { isWorking: true, startTime: '10:00', endTime: '22:00' },
    4: { isWorking: true, startTime: '10:00', endTime: '22:00' },
    5: { isWorking: true, startTime: '10:00', endTime: '22:00' },
    6: { isWorking: false, startTime: '10:00', endTime: '18:00' },
    0: { isWorking: false, startTime: '10:00', endTime: '18:00' },
  },
  lunchBreak: {
    enabled: true,
    startTime: '12:00',
    endTime: '13:00',
  },
  bookingHorizonWeeks: 2,
};
