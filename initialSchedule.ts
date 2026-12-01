import { ApprovalRequest, ScheduleMap } from '../types/schedule';

export const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

export function toDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseDateKey(dateKey: string): Date {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(base: Date, days: number): Date {
  const next = new Date(base);
  next.setDate(next.getDate() + days);
  return next;
}

export function formatKoreanDateWithWeekday(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS_KO[d.getDay()]})`;
}

export function formatShortKoreanDate(dateKey: string): string {
  const d = parseDateKey(dateKey);
  return `${d.getMonth() + 1}월 ${d.getDate()}일(${WEEKDAYS_KO[d.getDay()]})`;
}

export function createInitialScheduleData(todayKey: string): {
  initialScheduleMap: ScheduleMap;
  initialApprovalRequests: ApprovalRequest[];
} {
  const todayDate = parseDateKey(todayKey);
  const minus14Key = toDateKey(addDays(todayDate, -14));
  const minus11Key = toDateKey(addDays(todayDate, -11));
  const minus7Key = toDateKey(addDays(todayDate, -7));
  const minus4Key = toDateKey(addDays(todayDate, -4));
  const minus2Key = toDateKey(addDays(todayDate, -2));
  const plus1Key = toDateKey(addDays(todayDate, 1));
  const plus2Key = toDateKey(addDays(todayDate, 2));
  const plus3Key = toDateKey(addDays(todayDate, 3));
  const plus5Key = toDateKey(addDays(todayDate, 5));

  const req1: ApprovalRequest = {
    id: 'req-1',
    dateKey: plus3Key,
    time: '15:00',
    memberName: '박지민',
    completedCount: 5,
    totalCount: 20,
  };

  const req2: ApprovalRequest = {
    id: 'req-2',
    dateKey: plus2Key,
    time: '18:30',
    memberName: '김서현',
    completedCount: 9,
    totalCount: 10,
  };

  const map: ScheduleMap = {
    [minus14Key]: {
      '14:00': {
        id: 'm14-1',
        dateKey: minus14Key,
        time: '14:00',
        status: 'confirmed',
        memberName: '홍길동',
        completedCount: 8,
        totalCount: 20,
        isSessionCompleted: true,
        workoutExercises: '고블릿 스쿼트 3세트, 푸시업 3세트, 버드독 3세트',
        workoutMemo: '코어 안정화 기초 루틴 점검 완료. 기상 후 물 500ml 섭취와 저녁 탄수화물 절반 감량을 시작했습니다.',
      },
    },
    [minus11Key]: {
      '14:00': {
        id: 'm11-1',
        dateKey: minus11Key,
        time: '14:00',
        status: 'confirmed',
        memberName: '홍길동',
        completedCount: 9,
        totalCount: 20,
        isSessionCompleted: true,
        workoutExercises: '덤벨 벤치프레스 4세트, 케이블 로우 4세트, 덤벨 숄더프레스 3세트',
        workoutMemo: '상체 푸시-풀 밸런스 교정. 견갑 하강 감각이 좋아져 다음 주차부터 프리웨이트 비중을 높일 예정입니다.',
      },
    },
    [minus7Key]: {
      '14:00': {
        id: 'm7-1',
        dateKey: minus7Key,
        time: '14:00',
        status: 'confirmed',
        memberName: '홍길동',
        completedCount: 10,
        totalCount: 20,
        isSessionCompleted: true,
        workoutExercises: '바벨 스쿼트 4세트, 레그 프레스 3세트, 플랭크 3세트',
        workoutMemo: '하체 가동성 개선 확인. 코어 호흡 패턴이 안정화되어 다음 수업부터 중량 점진 증가 예정.',
      },
    },
    [minus4Key]: {
      '10:00': {
        id: 'm4-1',
        dateKey: minus4Key,
        time: '10:00',
        status: 'confirmed',
        memberName: '이서연',
        completedCount: 5,
        totalCount: 10,
      },
      '14:00': {
        id: 'm4-2',
        dateKey: minus4Key,
        time: '14:00',
        status: 'confirmed',
        memberName: '홍길동',
        completedCount: 11,
        totalCount: 20,
        isSessionCompleted: true,
        workoutExercises: '루마니안 데드리프트 4세트, 랫풀다운 4세트, 시티드 로우 3세트',
        workoutMemo: '힙 힌지 시 요추 중립 유지 아주 좋았습니다. 등 하부 자극 집중 유지해 주세요.',
      },
      '19:00': {
        id: 'm4-3',
        dateKey: minus4Key,
        time: '19:00',
        status: 'confirmed',
        memberName: '정민재',
        completedCount: 3,
        totalCount: 12,
      },
    },
    [minus2Key]: {
      '10:00': {
        id: 'm2-1',
        dateKey: minus2Key,
        time: '10:00',
        status: 'confirmed',
        memberName: '박준호',
        completedCount: 14,
        totalCount: 20,
      },
      '16:00': {
        id: 'm2-2',
        dateKey: minus2Key,
        time: '16:00',
        status: 'confirmed',
        memberName: '최유진',
        completedCount: 18,
        totalCount: 30,
      },
    },
    [todayKey]: {
      '10:00': {
        id: 'pt-1',
        dateKey: todayKey,
        time: '10:00',
        status: 'confirmed',
        memberName: '박준호',
        completedCount: 15,
        totalCount: 20,
        isSessionCompleted: true,
        workoutExercises: '벤치프레스 4세트, 인클라인 덤벨 프레스 3세트',
        workoutMemo: '상체 가동성 양호, 다음 수업 65kg 진행 예정',
      },
      '11:00': {
        id: 'pt-2',
        dateKey: todayKey,
        time: '11:00',
        status: 'confirmed',
        memberName: '이서연',
        completedCount: 6,
        totalCount: 10,
        isSessionCompleted: false,
      },
      '14:00': {
        id: 'pt-3',
        dateKey: todayKey,
        time: '14:00',
        status: 'confirmed',
        memberName: '홍길동',
        completedCount: 12,
        totalCount: 20,
        isSessionCompleted: false,
      },
      '15:30': {
        id: 'blk-today-1',
        dateKey: todayKey,
        time: '15:30',
        status: 'blocked',
      },
      '16:30': {
        id: 'pt-4',
        dateKey: todayKey,
        time: '16:30',
        status: 'confirmed',
        memberName: '최유진',
        completedCount: 19,
        totalCount: 30,
        isSessionCompleted: false,
      },
      '19:00': {
        id: 'pt-5',
        dateKey: todayKey,
        time: '19:00',
        status: 'confirmed',
        memberName: '정민재',
        completedCount: 4,
        totalCount: 12,
        isSessionCompleted: false,
      },
    },
    [plus1Key]: {
      '10:00': {
        id: 'p1-1',
        dateKey: plus1Key,
        time: '10:00',
        status: 'confirmed',
        memberName: '박준호',
        completedCount: 16,
        totalCount: 20,
      },
      '15:30': {
        id: 'p1-2',
        dateKey: plus1Key,
        time: '15:30',
        status: 'confirmed',
        memberName: '최유진',
        completedCount: 20,
        totalCount: 30,
      },
      '18:00': {
        id: 'p1-blk',
        dateKey: plus1Key,
        time: '18:00',
        status: 'blocked',
      },
    },
    [plus2Key]: {
      '11:00': {
        id: 'p2-1',
        dateKey: plus2Key,
        time: '11:00',
        status: 'confirmed',
        memberName: '이서연',
        completedCount: 7,
        totalCount: 10,
      },
      [req2.time]: {
        id: 'slot-req-2',
        dateKey: plus2Key,
        time: req2.time,
        status: 'pending',
        memberName: req2.memberName,
        completedCount: req2.completedCount,
        totalCount: req2.totalCount,
        requestId: req2.id,
      },
    },
    [plus3Key]: {
      '10:30': {
        id: 'p3-1',
        dateKey: plus3Key,
        time: '10:30',
        status: 'confirmed',
        memberName: '홍길동',
        completedCount: 13,
        totalCount: 20,
      },
      '13:30': {
        id: 'p3-blk',
        dateKey: plus3Key,
        time: '13:30',
        status: 'blocked',
      },
      [req1.time]: {
        id: 'slot-req-1',
        dateKey: plus3Key,
        time: req1.time,
        status: 'pending',
        memberName: req1.memberName,
        completedCount: req1.completedCount,
        totalCount: req1.totalCount,
        requestId: req1.id,
      },
      '20:00': {
        id: 'p3-2',
        dateKey: plus3Key,
        time: '20:00',
        status: 'confirmed',
        memberName: '정민재',
        completedCount: 5,
        totalCount: 12,
      },
    },
    [plus5Key]: {
      '11:30': {
        id: 'p5-1',
        dateKey: plus5Key,
        time: '11:30',
        status: 'confirmed',
        memberName: '김서현',
        completedCount: 8,
        totalCount: 10,
      },
      '16:00': {
        id: 'p5-2',
        dateKey: plus5Key,
        time: '16:00',
        status: 'confirmed',
        memberName: '박지민',
        completedCount: 5,
        totalCount: 20,
      },
    },
  };

  return {
    initialScheduleMap: map,
    initialApprovalRequests: [req1, req2],
  };
}

export interface PaymentRecord {
  id: string;
  date: string;
  memberName: string;
  amount: number;
  memo: string;
}

export const INITIAL_PAYMENTS: PaymentRecord[] = [
  {
    id: 'pay-1',
    date: '11.04',
    memberName: '박준호',
    amount: 1200000,
    memo: 'PT 20회 재등록',
  },
  {
    id: 'pay-2',
    date: '11.12',
    memberName: '최유진',
    amount: 1650000,
    memo: 'PT 30회 패키지',
  },
  {
    id: 'pay-3',
    date: '11.21',
    memberName: '홍길동',
    amount: 1150000,
    memo: 'PT 20회 등록',
  },
];

