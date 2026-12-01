import { FirebaseError } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { auth, db, handleFirestoreError, isFirebaseConfigured, OperationType } from '../firebase/config';
import { AssignedTrainerInfo, SessionInfo, UserRole } from '../types/app';
import {
  DEFAULT_TRAINER_CODE,
  ensureWorkspaceExists,
  joinWorkspaceAsMember,
  normalizeTrainerCode,
} from './workspaceService';

interface StoredLocalUserMeta {
  uid: string;
  name: string;
  role: UserRole;
  centerName?: string;
  trainerCode?: string;
  assignedTrainerCode?: string;
  assignedTrainerName?: string;
  phone?: string;
  birthdate?: string;
  gender?: 'male' | 'female' | '';
}

const LOCAL_USER_META_PREFIX = 'bon_firebase_user_meta_';

function saveLocalUserMeta(meta: StoredLocalUserMeta) {
  try {
    localStorage.setItem(`${LOCAL_USER_META_PREFIX}${meta.uid}`, JSON.stringify(meta));
  } catch {
    // Ignore storage quota / restricted iframe errors
  }
}

export function getLocalUserMeta(uid: string): StoredLocalUserMeta | null {
  try {
    const raw = localStorage.getItem(`${LOCAL_USER_META_PREFIX}${uid}`);
    if (!raw) return null;
    return JSON.parse(raw) as StoredLocalUserMeta;
  } catch {
    return null;
  }
}

export function mapFirebaseAuthError(error: unknown): string {
  if (error instanceof FirebaseError) {
    switch (error.code) {
      case 'auth/email-already-in-use':
        return '이미 가입된 이메일 주소입니다. 로그인 화면에서 로그인해 주세요.';
      case 'auth/invalid-email':
        return '올바른 이메일 주소를 입력해 주세요.';
      case 'auth/weak-password':
        return '비밀번호는 6자 이상으로 입력해 주세요.';
      case 'auth/operation-not-allowed':
        return 'Firebase 콘솔(Authentication > Sign-in method)에서 이메일/비밀번호 로그인을 활성화해 주세요.';
      case 'auth/user-not-found':
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return '이메일 또는 비밀번호가 올바르지 않습니다.';
      case 'auth/too-many-requests':
        return '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.';
      case 'auth/network-request-failed':
        return '네트워크 연결을 확인한 후 다시 시도해 주세요.';
      default:
        return `인증 처리 중 오류가 발생했습니다. (${error.code})`;
    }
  }
  if (error instanceof Error) {
    return error.message;
  }
  return '인증 처리 중 알 수 없는 오류가 발생했습니다.';
}

async function syncUserProfileToFirestore(
  user: User,
  payload: {
    name: string;
    role: UserRole;
    centerName?: string;
    trainerCode?: string;
    assignedTrainerCode?: string;
    assignedTrainerName?: string;
    email: string;
    phone?: string;
    birthdate?: string;
    gender?: 'male' | 'female' | '';
  },
) {
  const publicRef = doc(db, 'users', user.uid);
  const publicPath = `users/${user.uid}`;
  try {
    const existingSnap = await getDoc(publicRef);
    if (!existingSnap.exists()) {
      const publicDoc: Record<string, unknown> = {
        uid: user.uid,
        name: payload.name.slice(0, 60),
        role: payload.role,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payload.centerName) {
        publicDoc.centerName = payload.centerName.slice(0, 100);
      }
      if (payload.trainerCode) {
        publicDoc.trainerCode = normalizeTrainerCode(payload.trainerCode).slice(0, 32);
      }
      if (payload.assignedTrainerCode) {
        publicDoc.assignedTrainerCode = normalizeTrainerCode(
          payload.assignedTrainerCode,
        ).slice(0, 32);
      }
      if (payload.assignedTrainerName) {
        publicDoc.assignedTrainerName = payload.assignedTrainerName.slice(0, 60);
      }
      await setDoc(publicRef, publicDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, publicPath);
  }

  const privateRef = doc(db, 'users', user.uid, 'private', 'info');
  const privatePath = `users/${user.uid}/private/info`;
  try {
    const existingPrivate = await getDoc(privateRef);
    const privateDoc: Record<string, unknown> = {
      uid: user.uid,
      email: payload.email.slice(0, 120),
      updatedAt: serverTimestamp(),
    };
    if (payload.phone) privateDoc.phone = payload.phone.slice(0, 30);
    if (payload.birthdate) privateDoc.birthdate = payload.birthdate.slice(0, 20);
    if (payload.gender) privateDoc.gender = payload.gender;

    if (!existingPrivate.exists()) {
      await setDoc(privateRef, privateDoc);
    } else {
      await updateDoc(privateRef, {
        email: payload.email.slice(0, 120),
        ...(payload.phone ? { phone: payload.phone.slice(0, 30) } : {}),
        ...(payload.birthdate ? { birthdate: payload.birthdate.slice(0, 20) } : {}),
        ...(payload.gender ? { gender: payload.gender } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function registerTrainerWithFirebase(params: {
  name: string;
  email: string;
  password: string;
  birthdate: string;
  phone: string;
  centerName: string;
  trainerCode: string;
}): Promise<{ uid: string }> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase 환경변수(VITE_FIREBASE_*)가 설정되지 않았습니다. .env 파일을 확인해 주세요.');
  }

  const trimmedEmail = params.email.trim();
  const trimmedName = params.name.trim();
  const safeCenterName = params.centerName.trim() || '비온 피트니스 강남점';
  const normalizedCode = normalizeTrainerCode(params.trainerCode);

  const credential = await createUserWithEmailAndPassword(
    auth,
    trimmedEmail,
    params.password,
  );

  await updateProfile(credential.user, {
    displayName: trimmedName,
  });

  saveLocalUserMeta({
    uid: credential.user.uid,
    name: trimmedName,
    role: 'trainer',
    centerName: safeCenterName,
    trainerCode: normalizedCode,
    phone: params.phone.trim(),
    birthdate: params.birthdate,
  });

  await syncUserProfileToFirestore(credential.user, {
    name: trimmedName,
    role: 'trainer',
    centerName: safeCenterName,
    trainerCode: normalizedCode,
    email: trimmedEmail,
    phone: params.phone.trim(),
    birthdate: params.birthdate,
  });

  await ensureWorkspaceExists({
    workspaceCode: normalizedCode,
    ownerUid: credential.user.uid,
    trainerName: trimmedName,
    centerName: safeCenterName,
    registerTrainerCode: true,
  });

  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Best-effort verification email
  }

  // Sign out so user explicitly logs in from the Login screen after seeing their code modal
  await signOut(auth);

  return { uid: credential.user.uid };
}

export async function registerMemberWithFirebase(params: {
  name: string;
  email: string;
  password: string;
  birthdate: string;
  phone: string;
  gender: 'male' | 'female' | '';
  assignedTrainerCode: string;
  assignedTrainerName: string;
  centerName: string;
}): Promise<{ uid: string }> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase 환경변수(VITE_FIREBASE_*)가 설정되지 않았습니다. .env 파일을 확인해 주세요.');
  }

  const trimmedEmail = params.email.trim();
  const trimmedName = params.name.trim();
  const normalizedCode = normalizeTrainerCode(params.assignedTrainerCode);

  const credential = await createUserWithEmailAndPassword(
    auth,
    trimmedEmail,
    params.password,
  );

  await updateProfile(credential.user, {
    displayName: trimmedName,
  });

  saveLocalUserMeta({
    uid: credential.user.uid,
    name: trimmedName,
    role: 'member',
    centerName: params.centerName,
    assignedTrainerCode: normalizedCode,
    assignedTrainerName: params.assignedTrainerName,
    phone: params.phone.trim(),
    birthdate: params.birthdate,
    gender: params.gender,
  });

  await syncUserProfileToFirestore(credential.user, {
    name: trimmedName,
    role: 'member',
    centerName: params.centerName,
    assignedTrainerCode: normalizedCode,
    assignedTrainerName: params.assignedTrainerName,
    email: trimmedEmail,
    phone: params.phone.trim(),
    birthdate: params.birthdate,
    gender: params.gender,
  });

  await joinWorkspaceAsMember({
    workspaceCode: normalizedCode,
    memberUid: credential.user.uid,
    memberName: trimmedName,
    memberEmail: trimmedEmail,
    phone: params.phone.trim(),
    birthdate: params.birthdate,
    gender: params.gender,
    fallbackTrainerName: params.assignedTrainerName,
    fallbackCenterName: params.centerName,
  });

  try {
    await sendEmailVerification(credential.user);
  } catch {
    // Best-effort verification email
  }

  await signOut(auth);

  return { uid: credential.user.uid };
}

function generateFallbackTrainerCode(uid: string): string {
  const suffix = uid.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || '892A';
  return `TR-${suffix}`;
}

export async function resolveSessionFromFirebaseUser(user: User): Promise<SessionInfo> {
  const localMeta = getLocalUserMeta(user.uid);
  let role: UserRole = localMeta?.role ?? 'trainer';
  let name =
    user.displayName || localMeta?.name || user.email?.split('@')[0] || '사용자';
  let centerName = localMeta?.centerName || '비온 피트니스 강남점';
  let trainerCode = localMeta?.trainerCode;
  let assignedTrainerCode = localMeta?.assignedTrainerCode;
  let assignedTrainerName = localMeta?.assignedTrainerName;
  let phone = localMeta?.phone;
  let birthdate = localMeta?.birthdate;
  let gender = localMeta?.gender;

  const profileRef = doc(db, 'users', user.uid);
  const profilePath = `users/${user.uid}`;
  let profileExists = false;

  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      profileExists = true;
      const data = snap.data();
      if (data.role === 'trainer' || data.role === 'member') {
        role = data.role;
      }
      if (typeof data.name === 'string' && data.name.trim()) {
        name = data.name.trim();
      }
      if (typeof data.centerName === 'string' && data.centerName.trim()) {
        centerName = data.centerName.trim();
      }
      if (typeof data.trainerCode === 'string' && data.trainerCode.trim()) {
        trainerCode = normalizeTrainerCode(data.trainerCode);
      }
      if (
        typeof data.assignedTrainerCode === 'string' &&
        data.assignedTrainerCode.trim()
      ) {
        assignedTrainerCode = normalizeTrainerCode(data.assignedTrainerCode);
      }
      if (
        typeof data.assignedTrainerName === 'string' &&
        data.assignedTrainerName.trim()
      ) {
        assignedTrainerName = data.assignedTrainerName.trim();
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  // Read private info if available
  const privatePath = `users/${user.uid}/private/info`;
  try {
    const privateSnap = await getDoc(doc(db, 'users', user.uid, 'private', 'info'));
    if (privateSnap.exists()) {
      const pData = privateSnap.data();
      if (typeof pData.phone === 'string') phone = pData.phone;
      if (typeof pData.birthdate === 'string') birthdate = pData.birthdate;
      if (
        pData.gender === 'male' ||
        pData.gender === 'female' ||
        pData.gender === ''
      ) {
        gender = pData.gender;
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  // Backfill profile if the user signed up before Firestore profile persistence was enabled
  if (!profileExists) {
    if (role === 'trainer' && !trainerCode) {
      trainerCode = generateFallbackTrainerCode(user.uid);
    }
    if (role === 'member' && !assignedTrainerCode) {
      assignedTrainerCode = DEFAULT_TRAINER_CODE;
      assignedTrainerName = assignedTrainerName || '김철수';
    }

    await syncUserProfileToFirestore(user, {
      name,
      role,
      centerName,
      trainerCode: role === 'trainer' ? trainerCode : undefined,
      assignedTrainerCode: role === 'member' ? assignedTrainerCode : undefined,
      assignedTrainerName: role === 'member' ? assignedTrainerName : undefined,
      email: user.email ?? `${user.uid}@bonfitness.kr`,
      phone,
      birthdate,
      gender,
    });
  } else if (role === 'trainer' && !trainerCode) {
    trainerCode = generateFallbackTrainerCode(user.uid);
    try {
      await updateDoc(profileRef, {
        trainerCode,
        centerName: centerName.slice(0, 100),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }
  }

  // Ensure workspace and membership records exist in Firestore
  if (role === 'trainer' && trainerCode) {
    await ensureWorkspaceExists({
      workspaceCode: trainerCode,
      ownerUid: user.uid,
      trainerName: name,
      centerName,
      registerTrainerCode: true,
    });
  } else if (role === 'member') {
    const targetCode = assignedTrainerCode || DEFAULT_TRAINER_CODE;
    assignedTrainerCode = targetCode;
    await joinWorkspaceAsMember({
      workspaceCode: targetCode,
      memberUid: user.uid,
      memberName: name,
      memberEmail: user.email ?? '',
      phone,
      birthdate,
      gender,
      fallbackTrainerName: assignedTrainerName,
      fallbackCenterName: centerName,
    });
  }

  saveLocalUserMeta({
    uid: user.uid,
    name,
    role,
    centerName,
    trainerCode,
    assignedTrainerCode,
    assignedTrainerName,
    phone,
    birthdate,
    gender,
  });

  return {
    mode: 'authenticated',
    uid: user.uid,
    email: user.email ?? undefined,
    name,
    role,
    centerName,
    trainerCode,
    assignedTrainerCode,
    assignedTrainerName,
    phone,
    birthdate,
    gender,
  };
}

export async function updateMemberAssignedTrainerInFirestore(
  uid: string,
  nextTrainer: AssignedTrainerInfo,
  memberContext: {
    name: string;
    email: string;
    phone?: string;
    birthdate?: string;
    gender?: 'male' | 'female' | '';
  },
): Promise<void> {
  const code = normalizeTrainerCode(nextTrainer.code);
  const userPath = `users/${uid}`;

  try {
    await updateDoc(doc(db, 'users', uid), {
      assignedTrainerCode: code.slice(0, 32),
      assignedTrainerName: nextTrainer.name.slice(0, 60),
      centerName: nextTrainer.centerName.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  await joinWorkspaceAsMember({
    workspaceCode: code,
    memberUid: uid,
    memberName: memberContext.name,
    memberEmail: memberContext.email,
    phone: memberContext.phone,
    birthdate: memberContext.birthdate,
    gender: memberContext.gender,
    fallbackTrainerName: nextTrainer.name,
    fallbackCenterName: nextTrainer.centerName,
  });

  const prevLocal = getLocalUserMeta(uid);
  if (prevLocal) {
    saveLocalUserMeta({
      ...prevLocal,
      assignedTrainerCode: code,
      assignedTrainerName: nextTrainer.name,
      centerName: nextTrainer.centerName,
    });
  }
}

export async function loginWithFirebase(
  email: string,
  password: string,
): Promise<SessionInfo> {
  if (!isFirebaseConfigured || !auth) {
    throw new Error('Firebase 환경변수(VITE_FIREBASE_*)가 설정되지 않았습니다. .env 파일을 확인해 주세요.');
  }
  const credential = await signInWithEmailAndPassword(
    auth,
    email.trim(),
    password,
  );
  return resolveSessionFromFirebaseUser(credential.user);
}

export async function logoutFromFirebase(): Promise<void> {
  if (isFirebaseConfigured && auth?.currentUser) {
    await signOut(auth);
  }
}
