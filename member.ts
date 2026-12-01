export interface InBodyRecord {
  id: string;
  date: string; // YYYY-MM-DD
  weight: number; // kg
  muscleMass: number; // kg
  bodyFat: number; // %
}

export interface MemberProfile {
  id: string;
  uid?: string;
  name: string;
  email: string;
  birthdate: string; // YYYY-MM-DD
  phone: string;
  gender: '남성' | '여성';
  remainingSessions: number;
  totalSessions: number;
  inBodyHistory: InBodyRecord[]; // Sorted newest first
  trainerMemo: string;
}
