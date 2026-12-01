export type SlotStatus = 'available' | 'pending' | 'confirmed' | 'blocked';

export interface ScheduleSlot {
  id: string;
  dateKey: string; // YYYY-MM-DD
  time: string; // HH:mm (30-min interval from 09:00 to 22:00)
  status: Exclude<SlotStatus, 'available'>;
  memberName?: string;
  completedCount?: number;
  previousCompletedCount?: number;
  totalCount?: number;
  isSessionCompleted?: boolean;
  workoutExercises?: string;
  workoutMemo?: string;
  requestId?: string;
}

export type ScheduleMap = Record<string, Record<string, ScheduleSlot>>;

export interface ApprovalRequest {
  id: string;
  dateKey: string;
  time: string;
  memberName: string;
  completedCount: number;
  totalCount: number;
}
