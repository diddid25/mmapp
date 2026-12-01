export type ThemeMode = 'light' | 'dark';

export type ScreenRoute =
  | 'login'
  | 'signup-role'
  | 'signup-trainer'
  | 'signup-member-info'
  | 'signup-member-code'
  | 'dashboard';

export type UserRole = 'trainer' | 'member';

export interface SessionInfo {
  mode: 'demo' | 'authenticated';
  uid?: string;
  email?: string;
  name?: string;
  role?: UserRole;
  centerName?: string;
  trainerCode?: string;
  assignedTrainerCode?: string;
  assignedTrainerName?: string;
  phone?: string;
  birthdate?: string;
  gender?: 'male' | 'female' | '';
}

export interface AssignedTrainerInfo {
  name: string;
  centerName: string;
  email: string;
  code: string;
}
