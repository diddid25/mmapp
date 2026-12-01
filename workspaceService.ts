import {
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
  serverTimestamp,
  setDoc,
  Unsubscribe,
  updateDoc,
} from 'firebase/firestore';
import {
  createInitialScheduleData,
  INITIAL_PAYMENTS,
  PaymentRecord,
  toDateKey,
} from '../data/initialSchedule';
import { INITIAL_MEMBERS } from '../data/mockMembers';
import { db, handleFirestoreError, isFirebaseConfigured, OperationType } from '../firebase/config';
import { AssignedTrainerInfo } from '../types/app';
import { MemberProfile } from '../types/member';
import { ApprovalRequest, ScheduleMap } from '../types/schedule';
import {
  DEFAULT_OPERATING_SETTINGS,
  TrainerOperatingSettings,
} from '../types/settings';

export const DEFAULT_TRAINER_CODE = 'TR-892A';

const MOCK_TRAINER_DIRECTORY: Record<string, AssignedTrainerInfo> = {
  'TR-892A': {
    name: '김철수',
    centerName: '비온 피트니스 강남점',
    email: 'trainer.kim@bonfitness.kr',
    code: 'TR-892A',
  },
  'TR-999B': {
    name: '박지훈',
    centerName: '비온 피트니스 서초점',
    email: 'trainer.park@bonfitness.kr',
    code: 'TR-999B',
  },
  'TR-774C': {
    name: '이수진',
    centerName: '비온 피트니스 판교점',
    email: 'trainer.lee@bonfitness.kr',
    code: 'TR-774C',
  },
};

export function normalizeTrainerCode(raw: string): string {
  return raw.trim().toUpperCase();
}

export function isValidTrainerCodeFormat(code: string): boolean {
  return /^[A-Z0-9-]{4,32}$/.test(code);
}

/**
 * Recursively strips undefined values from objects/arrays before writing to Firestore.
 */
export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefinedDeep(val);
      }
    }
    return result as T;
  }
  return value;
}

export interface TrainerLookupResult extends AssignedTrainerInfo {
  trainerUid?: string;
}

export async function lookupTrainerByCode(
  rawCode: string,
): Promise<TrainerLookupResult | null> {
  const code = normalizeTrainerCode(rawCode);
  if (!isValidTrainerCodeFormat(code)) return null;

  if (isFirebaseConfigured && db) {
    const path = `trainerCodes/${code}`;
    try {
      const snap = await getDoc(doc(db, 'trainerCodes', code));
      if (snap.exists()) {
        const data = snap.data();
        return {
          code: typeof data.code === 'string' ? data.code : code,
          name: typeof data.trainerName === 'string' ? data.trainerName : '트레이너',
          centerName:
            typeof data.centerName === 'string' && data.centerName.trim()
              ? data.centerName
              : '비온 피트니스',
          email: '',
          trainerUid: typeof data.trainerUid === 'string' ? data.trainerUid : undefined,
        };
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  const mockMatch = MOCK_TRAINER_DIRECTORY[code];
  if (mockMatch) {
    return { ...mockMatch };
  }

  return null;
}

function buildStarterOperatingSettings(centerName: string): TrainerOperatingSettings {
  return {
    ...DEFAULT_OPERATING_SETTINGS,
    centerName: centerName.slice(0, 100),
    weeklySchedule: {
      0: { ...DEFAULT_OPERATING_SETTINGS.weeklySchedule[0] },
      1: { ...DEFAULT_OPERATING_SETTINGS.weeklySchedule[1] },
      2: { ...DEFAULT_OPERATING_SETTINGS.weeklySchedule[2] },
      3: { ...DEFAULT_OPERATING_SETTINGS.weeklySchedule[3] },
      4: { ...DEFAULT_OPERATING_SETTINGS.weeklySchedule[4] },
      5: { ...DEFAULT_OPERATING_SETTINGS.weeklySchedule[5] },
      6: { ...DEFAULT_OPERATING_SETTINGS.weeklySchedule[6] },
    },
    lunchBreak: { ...DEFAULT_OPERATING_SETTINGS.lunchBreak },
  };
}

export async function ensureWorkspaceExists(params: {
  workspaceCode: string;
  ownerUid: string;
  trainerName: string;
  centerName: string;
  registerTrainerCode?: boolean;
}): Promise<void> {
  const code = normalizeTrainerCode(params.workspaceCode);
  const safeTrainerName = (params.trainerName.trim() || '트레이너').slice(0, 60);
  const safeCenterName = (params.centerName.trim() || '비온 피트니스 강남점').slice(0, 100);

  if (params.registerTrainerCode) {
    const codePath = `trainerCodes/${code}`;
    try {
      const codeSnap = await getDoc(doc(db, 'trainerCodes', code));
      if (!codeSnap.exists()) {
        await setDoc(doc(db, 'trainerCodes', code), {
          code,
          trainerUid: params.ownerUid,
          trainerName: safeTrainerName,
          centerName: safeCenterName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, codePath);
    }
  }

  const wsRef = doc(db, 'workspaces', code);
  const wsPath = `workspaces/${code}`;
  try {
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      await setDoc(wsRef, {
        trainerCode: code,
        trainerUid: params.ownerUid,
        trainerName: safeTrainerName,
        centerName: safeCenterName,
        operatingSettings: buildStarterOperatingSettings(safeCenterName),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, wsPath);
  }

  const todayKey = toDateKey(new Date());
  const starterSchedule = createInitialScheduleData(todayKey);

  const scheduleRef = doc(db, 'workspaces', code, 'boards', 'schedule');
  try {
    const scheduleSnap = await getDoc(scheduleRef);
    if (!scheduleSnap.exists()) {
      await setDoc(scheduleRef, {
        boardType: 'schedule',
        scheduleMap: stripUndefinedDeep(starterSchedule.initialScheduleMap),
        approvalRequests: stripUndefinedDeep(starterSchedule.initialApprovalRequests),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${code}/boards/schedule`);
  }

  const membersRef = doc(db, 'workspaces', code, 'boards', 'members');
  try {
    const membersSnap = await getDoc(membersRef);
    if (!membersSnap.exists()) {
      await setDoc(membersRef, {
        boardType: 'members',
        members: stripUndefinedDeep(INITIAL_MEMBERS),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${code}/boards/members`);
  }

  const paymentsRef = doc(db, 'workspaces', code, 'boards', 'payments');
  try {
    const paymentsSnap = await getDoc(paymentsRef);
    if (!paymentsSnap.exists()) {
      await setDoc(paymentsRef, {
        boardType: 'payments',
        payments: stripUndefinedDeep(INITIAL_PAYMENTS),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `workspaces/${code}/boards/payments`);
  }
}

export async function joinWorkspaceAsMember(params: {
  workspaceCode: string;
  memberUid: string;
  memberName: string;
  memberEmail: string;
  phone?: string;
  birthdate?: string;
  gender?: 'male' | 'female' | '';
  fallbackTrainerName?: string;
  fallbackCenterName?: string;
}): Promise<void> {
  const code = normalizeTrainerCode(params.workspaceCode);
  const mockMeta = MOCK_TRAINER_DIRECTORY[code];

  // Ensure workspace exists if linking to a sample code before any trainer logged into it
  const wsRef = doc(db, 'workspaces', code);
  try {
    const wsSnap = await getDoc(wsRef);
    if (!wsSnap.exists()) {
      await ensureWorkspaceExists({
        workspaceCode: code,
        ownerUid: params.memberUid,
        trainerName:
          params.fallbackTrainerName || mockMeta?.name || '담당 트레이너',
        centerName:
          params.fallbackCenterName || mockMeta?.centerName || '비온 피트니스 강남점',
        registerTrainerCode: Boolean(mockMeta),
      });
    }
  } catch (error) {
    // If permission denied on getDoc because member isn't in access yet, continue to create access
    const msg = error instanceof Error ? error.message : String(error);
    if (!msg.includes('permission-denied') && !msg.includes('PERMISSION_DENIED')) {
      handleFirestoreError(error, OperationType.GET, `workspaces/${code}`);
    }
  }

  // Ensure access document exists
  const accessRef = doc(db, 'workspaces', code, 'access', params.memberUid);
  const accessPath = `workspaces/${code}/access/${params.memberUid}`;
  try {
    const accessSnap = await getDoc(accessRef);
    if (!accessSnap.exists()) {
      await setDoc(accessRef, {
        uid: params.memberUid,
        role: 'member',
        joinedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, accessPath);
  }

  // Ensure member has a MemberProfile entry in boards/members
  const membersRef = doc(db, 'workspaces', code, 'boards', 'members');
  const membersPath = `workspaces/${code}/boards/members`;
  try {
    const membersSnap = await getDoc(membersRef);
    const existingList: MemberProfile[] = membersSnap.exists()
      ? ((membersSnap.data().members as MemberProfile[] | undefined) ?? [])
      : [...INITIAL_MEMBERS];

    const alreadyLinked = existingList.some(
      (m) =>
        m.uid === params.memberUid ||
        (params.memberEmail &&
          m.email.toLowerCase() === params.memberEmail.toLowerCase()),
    );

    if (!alreadyLinked) {
      const genderLabel: '남성' | '여성' =
        params.gender === 'female' ? '여성' : '남성';
      const newProfile: MemberProfile = {
        id: `mem-${params.memberUid.slice(0, 12)}`,
        uid: params.memberUid,
        name: params.memberName.trim() || '회원',
        email: params.memberEmail.trim(),
        birthdate: params.birthdate || '1995-01-01',
        phone: params.phone || '010-0000-0000',
        gender: genderLabel,
        remainingSessions: 20,
        totalSessions: 20,
        inBodyHistory: [],
        trainerMemo: '신규 연동 회원입니다.',
      };

      const nextList = [newProfile, ...existingList].slice(0, 500);
      await setDoc(membersRef, {
        boardType: 'members',
        members: stripUndefinedDeep(nextList),
        updatedAt: serverTimestamp(),
      });
    } else {
      // Ensure uid is attached if matched by email
      const needsUidPatch = existingList.some(
        (m) =>
          !m.uid &&
          params.memberEmail &&
          m.email.toLowerCase() === params.memberEmail.toLowerCase(),
      );
      if (needsUidPatch) {
        const nextList = existingList.map((m) =>
          !m.uid &&
          params.memberEmail &&
          m.email.toLowerCase() === params.memberEmail.toLowerCase()
            ? { ...m, uid: params.memberUid }
            : m,
        );
        await setDoc(membersRef, {
          boardType: 'members',
          members: stripUndefinedDeep(nextList),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, membersPath);
  }
}

export interface WorkspaceSubscriptionCallbacks {
  includePayments: boolean;
  onWorkspaceMeta: (data: {
    trainerCode: string;
    trainerName: string;
    centerName: string;
    operatingSettings: TrainerOperatingSettings;
  }) => void;
  onScheduleBoard: (data: {
    scheduleMap: ScheduleMap;
    approvalRequests: ApprovalRequest[];
  }) => void;
  onMembersBoard: (members: MemberProfile[]) => void;
  onPaymentsBoard?: (payments: PaymentRecord[]) => void;
}

export function subscribeToWorkspace(
  workspaceCode: string,
  callbacks: WorkspaceSubscriptionCallbacks,
): () => void {
  if (!isFirebaseConfigured || !db) {
    return () => {};
  }

  const code = normalizeTrainerCode(workspaceCode);
  const unsubscribers: Unsubscribe[] = [];

  const wsPath = `workspaces/${code}`;
  unsubscribers.push(
    onSnapshot(
      doc(db, 'workspaces', code),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (data.operatingSettings) {
          callbacks.onWorkspaceMeta({
            trainerCode:
              typeof data.trainerCode === 'string' ? data.trainerCode : code,
            trainerName:
              typeof data.trainerName === 'string' ? data.trainerName : '트레이너',
            centerName:
              typeof data.centerName === 'string'
                ? data.centerName
                : data.operatingSettings.centerName || '비온 피트니스',
            operatingSettings: data.operatingSettings as TrainerOperatingSettings,
          });
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, wsPath);
      },
    ),
  );

  const schedPath = `workspaces/${code}/boards/schedule`;
  unsubscribers.push(
    onSnapshot(
      doc(db, 'workspaces', code, 'boards', 'schedule'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        callbacks.onScheduleBoard({
          scheduleMap: (data.scheduleMap as ScheduleMap) ?? {},
          approvalRequests: (data.approvalRequests as ApprovalRequest[]) ?? [],
        });
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, schedPath);
      },
    ),
  );

  const membersPath = `workspaces/${code}/boards/members`;
  unsubscribers.push(
    onSnapshot(
      doc(db, 'workspaces', code, 'boards', 'members'),
      (snap) => {
        if (!snap.exists()) return;
        const data = snap.data();
        if (Array.isArray(data.members)) {
          callbacks.onMembersBoard(data.members as MemberProfile[]);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, membersPath);
      },
    ),
  );

  if (callbacks.includePayments && callbacks.onPaymentsBoard) {
    const paymentsPath = `workspaces/${code}/boards/payments`;
    const onPayments = callbacks.onPaymentsBoard;
    unsubscribers.push(
      onSnapshot(
        doc(db, 'workspaces', code, 'boards', 'payments'),
        (snap) => {
          if (!snap.exists()) return;
          const data = snap.data();
          if (Array.isArray(data.payments)) {
            onPayments(data.payments as PaymentRecord[]);
          }
        },
        (error) => {
          handleFirestoreError(error, OperationType.GET, paymentsPath);
        },
      ),
    );
  }

  return () => {
    unsubscribers.forEach((unsub) => unsub());
  };
}

export async function saveWorkspaceOperatingSettings(
  workspaceCode: string,
  operatingSettings: TrainerOperatingSettings,
  trainerName?: string,
): Promise<void> {
  const code = normalizeTrainerCode(workspaceCode);
  const safeCenterName = (operatingSettings.centerName || '비온 피트니스').slice(0, 100);
  const wsPath = `workspaces/${code}`;

  try {
    const updatePayload: Record<string, unknown> = {
      operatingSettings: stripUndefinedDeep({
        ...operatingSettings,
        centerName: safeCenterName,
        cancellationNotice: (operatingSettings.cancellationNotice || '').slice(0, 300),
      }),
      centerName: safeCenterName,
      updatedAt: serverTimestamp(),
    };
    if (trainerName?.trim()) {
      updatePayload.trainerName = trainerName.trim().slice(0, 60);
    }
    await updateDoc(doc(db, 'workspaces', code), updatePayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, wsPath);
  }

  // Sync centerName in trainerCodes directory for member lookup (best-effort)
  try {
    const codeRef = doc(db, 'trainerCodes', code);
    const codeSnap = await getDoc(codeRef);
    if (codeSnap.exists()) {
      await updateDoc(codeRef, {
        trainerName: (trainerName?.trim() || codeSnap.data().trainerName || '트레이너').slice(0, 60),
        centerName: safeCenterName,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-owner or missing trainerCodes doc should not break settings save
  }
}

export async function saveWorkspaceScheduleBoard(
  workspaceCode: string,
  scheduleMap: ScheduleMap,
  approvalRequests: ApprovalRequest[],
): Promise<void> {
  const code = normalizeTrainerCode(workspaceCode);
  const path = `workspaces/${code}/boards/schedule`;
  try {
    await setDoc(doc(db, 'workspaces', code, 'boards', 'schedule'), {
      boardType: 'schedule',
      scheduleMap: stripUndefinedDeep(scheduleMap),
      approvalRequests: stripUndefinedDeep(approvalRequests.slice(0, 500)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveWorkspaceMembersBoard(
  workspaceCode: string,
  members: MemberProfile[],
): Promise<void> {
  const code = normalizeTrainerCode(workspaceCode);
  const path = `workspaces/${code}/boards/members`;
  try {
    await setDoc(doc(db, 'workspaces', code, 'boards', 'members'), {
      boardType: 'members',
      members: stripUndefinedDeep(members.slice(0, 500)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveWorkspacePaymentsBoard(
  workspaceCode: string,
  payments: PaymentRecord[],
): Promise<void> {
  const code = normalizeTrainerCode(workspaceCode);
  const path = `workspaces/${code}/boards/payments`;
  try {
    await setDoc(doc(db, 'workspaces', code, 'boards', 'payments'), {
      boardType: 'payments',
      payments: stripUndefinedDeep(payments.slice(0, 500)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function requestBookingInFirestore(params: {
  workspaceCode: string;
  dateKey: string;
  time: string;
  member: MemberProfile;
}): Promise<void> {
  const code = normalizeTrainerCode(params.workspaceCode);
  const schedRef = doc(db, 'workspaces', code, 'boards', 'schedule');
  const path = `workspaces/${code}/boards/schedule`;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(schedRef);
      const currMap: ScheduleMap = snap.exists()
        ? ((snap.data().scheduleMap as ScheduleMap) ?? {})
        : {};
      const currReqs: ApprovalRequest[] = snap.exists()
        ? ((snap.data().approvalRequests as ApprovalRequest[]) ?? [])
        : [];

      const existingSlot = currMap[params.dateKey]?.[params.time];
      if (existingSlot) {
        return;
      }

      const requestId = `req-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const usedSessions = Math.max(
        0,
        params.member.totalSessions - params.member.remainingSessions,
      );

      const newRequest: ApprovalRequest = {
        id: requestId,
        dateKey: params.dateKey,
        time: params.time,
        memberName: params.member.name,
        completedCount: usedSessions,
        totalCount: params.member.totalSessions,
      };

      const dayCopy = { ...(currMap[params.dateKey] ?? {}) };
      dayCopy[params.time] = {
        id: `slot-${requestId}`,
        dateKey: params.dateKey,
        time: params.time,
        status: 'pending',
        memberName: params.member.name,
        completedCount: usedSessions,
        totalCount: params.member.totalSessions,
        requestId,
      };

      const nextMap: ScheduleMap = {
        ...currMap,
        [params.dateKey]: dayCopy,
      };

      tx.set(schedRef, {
        boardType: 'schedule',
        scheduleMap: stripUndefinedDeep(nextMap),
        approvalRequests: stripUndefinedDeep([newRequest, ...currReqs].slice(0, 500)),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function cancelBookingInFirestore(params: {
  workspaceCode: string;
  dateKey: string;
  time: string;
  memberId: string;
}): Promise<void> {
  const code = normalizeTrainerCode(params.workspaceCode);
  const schedRef = doc(db, 'workspaces', code, 'boards', 'schedule');
  const membersRef = doc(db, 'workspaces', code, 'boards', 'members');
  const path = `workspaces/${code}/boards/schedule`;

  try {
    await runTransaction(db, async (tx) => {
      const schedSnap = await tx.get(schedRef);
      const membersSnap = await tx.get(membersRef);

      if (!schedSnap.exists()) return;
      const currMap: ScheduleMap =
        (schedSnap.data().scheduleMap as ScheduleMap) ?? {};
      const currReqs: ApprovalRequest[] =
        (schedSnap.data().approvalRequests as ApprovalRequest[]) ?? [];

      const existingSlot = currMap[params.dateKey]?.[params.time];
      if (!existingSlot) return;

      const dayCopy = { ...(currMap[params.dateKey] ?? {}) };
      delete dayCopy[params.time];
      const nextMap: ScheduleMap = {
        ...currMap,
        [params.dateKey]: dayCopy,
      };

      const nextReqs = currReqs.filter(
        (req) =>
          req.id !== existingSlot.requestId &&
          !(req.dateKey === params.dateKey && req.time === params.time),
      );

      tx.set(schedRef, {
        boardType: 'schedule',
        scheduleMap: stripUndefinedDeep(nextMap),
        approvalRequests: stripUndefinedDeep(nextReqs.slice(0, 500)),
        updatedAt: serverTimestamp(),
      });

      if (
        existingSlot.status === 'confirmed' &&
        !existingSlot.isSessionCompleted &&
        membersSnap.exists()
      ) {
        const currMembers =
          (membersSnap.data().members as MemberProfile[] | undefined) ?? [];
        const nextMembers = currMembers.map((m) =>
          m.id === params.memberId
            ? {
                ...m,
                remainingSessions: Math.min(
                  m.totalSessions,
                  m.remainingSessions + 1,
                ),
              }
            : m,
        );
        tx.set(membersRef, {
          boardType: 'members',
          members: stripUndefinedDeep(nextMembers.slice(0, 500)),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
