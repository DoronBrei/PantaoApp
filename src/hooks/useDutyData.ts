import { useCallback, useEffect, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  ExtraPost,
  ExtraShift,
  PostColor,
  ShiftOverride,
  UserSettings,
} from '../types';
import { buildExampleIntersticioPlan, getTodayLocalDateStr } from '../utils/scheduleEngine';

export const DEFAULT_SETTINGS = (uid: string): UserSettings => ({
  ownerId: uid,
  scaleType: '',
  workHours: 0,
  offHours: 0,
  anchorDate: '',
  shiftStartTime: '',
  intersticioStartDay: 0,
  compensationMode: 'salary',
  baseSalary: 0,
  perShiftValue: 0,
  nightAllowancePerShift: 0,
  extraHourlyRate: 0,
  defaultShiftPost: '',
});

const EXAMPLE_POSTS: Array<{
  id: string;
  name: string;
  description: string;
  color: PostColor;
  defaultStartTime: string;
  defaultHours: number;
  customHourlyRate: number;
  targetCountPerCycle: number;
}> = [
  { id: 'post_nuesc', name: 'Nuesc', description: 'Núcleo de Escolta', color: 'blue', defaultStartTime: '08:00', defaultHours: 6, customHourlyRate: 0, targetCountPerCycle: 4 },
  { id: 'post_ceman', name: 'Ceman', description: 'Central de Manutenção', color: 'emerald', defaultStartTime: '08:00', defaultHours: 6, customHourlyRate: 0, targetCountPerCycle: 4 },
  { id: 'post_guarita', name: 'Guarita', description: 'Controle de Acesso', color: 'amber', defaultStartTime: '14:00', defaultHours: 6, customHourlyRate: 0, targetCountPerCycle: 6 },
  { id: 'post_coispe', name: 'Coispe / Rotina / Obra', description: 'Apoio Operacional', color: 'violet', defaultStartTime: '08:00', defaultHours: 6, customHourlyRate: 0, targetCountPerCycle: 4 },
];

function makeId(prefix: string): string {
  const rnd = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rnd}`;
}

export function useDutyData() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [posts, setPosts] = useState<ExtraPost[]>([]);
  const [extras, setExtras] = useState<ExtraShift[]>([]);
  const [overrides, setOverrides] = useState<Record<string, ShiftOverride>>({});
  const [dataReady, setDataReady] = useState(false);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const bootstrapRanForUid = useRef<string | null>(null);

  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        bootstrapRanForUid.current = null;
        setSettings(null);
        setPosts([]);
        setExtras([]);
        setOverrides({});
        setDataReady(false);
      }
    });
    return unsub;
  }, []);

  // Bootstrap user profile, default settings, and initial posts once on first login
  useEffect(() => {
    if (!authReady || !user) return;
    const uid = user.uid;
    if (bootstrapRanForUid.current === uid) return;
    bootstrapRanForUid.current = uid;

    let cancelled = false;

    async function ensureUserBootstrap() {
      try {
        const userRef = doc(db, 'users', uid);
        const userSnap = await getDoc(userRef);
        const displayName = (user?.displayName || user?.email?.split('@')[0] || 'Servidor').slice(0, 100);
        const email = (user?.email || 'usuario@exemplo.com').slice(0, 160);

        if (!userSnap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName,
            email,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const settingsRef = doc(db, 'users', uid, 'config', 'settings');
        const settingsSnap = await getDoc(settingsRef);
        if (!settingsSnap.exists()) {
          await setDoc(settingsRef, {
            ...DEFAULT_SETTINGS(uid),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        if (!cancelled) {
          setDataReady(true);
        }
      } catch (err) {
        if (!cancelled) {
          try {
            handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
          } catch (formatted) {
            setAsyncError(formatted as Error);
          }
        }
      }
    }

    ensureUserBootstrap();
    return () => {
      cancelled = true;
    };
  }, [authReady, user]);

  // Live listeners gated on authReady && uid && dataReady
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid || !dataReady) return;

    const settingsPath = `users/${uid}/config/settings`;
    const unsubSettings = onSnapshot(
      doc(db, 'users', uid, 'config', 'settings'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setSettings({
            ownerId: d.ownerId,
            scaleType: d.scaleType,
            workHours: d.workHours,
            offHours: d.offHours,
            anchorDate: d.anchorDate,
            shiftStartTime: d.shiftStartTime,
            intersticioStartDay: d.intersticioStartDay,
            compensationMode: d.compensationMode,
            baseSalary: d.baseSalary,
            perShiftValue: d.perShiftValue,
            nightAllowancePerShift: d.nightAllowancePerShift,
            extraHourlyRate: d.extraHourlyRate,
            defaultShiftPost: d.defaultShiftPost,
          });
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, settingsPath);
        } catch (formatted) {
          setAsyncError(formatted as Error);
        }
      },
    );

    const postsPath = `users/${uid}/posts`;
    const unsubPosts = onSnapshot(
      query(collection(db, postsPath), where('ownerId', '==', uid), limit(100)),
      (snap) => {
        const list: ExtraPost[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            name: d.name,
            description: d.description ?? '',
            color: d.color,
            defaultStartTime: d.defaultStartTime ?? '',
            defaultHours: d.defaultHours,
            customHourlyRate: d.customHourlyRate,
            targetCountPerCycle: d.targetCountPerCycle,
            active: d.active,
          };
        });
        list.sort((a, b) => a.name.localeCompare(b.name));
        setPosts(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, postsPath);
        } catch (formatted) {
          setAsyncError(formatted as Error);
        }
      },
    );

    const extrasPath = `users/${uid}/extras`;
    const unsubExtras = onSnapshot(
      query(collection(db, extrasPath), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const list: ExtraShift[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerId: d.ownerId,
            date: d.date,
            postId: d.postId,
            postName: d.postName,
            startTime: d.startTime,
            intendedHours: d.intendedHours,
            actualHours: d.actualHours,
            hourlyRateOverride: d.hourlyRateOverride,
            status: d.status,
            notes: d.notes,
            executedDateStr: d.executedDateStr || '',
          };
        });
        list.sort((a, b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
        setExtras(list);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, extrasPath);
        } catch (formatted) {
          setAsyncError(formatted as Error);
        }
      },
    );

    const overridesPath = `users/${uid}/shiftOverrides`;
    const unsubOverrides = onSnapshot(
      query(collection(db, overridesPath), where('ownerId', '==', uid), limit(500)),
      (snap) => {
        const map: Record<string, ShiftOverride> = {};
        for (const docSnap of snap.docs) {
          const d = docSnap.data();
          map[docSnap.id] = {
            id: docSnap.id,
            ownerId: d.ownerId,
            date: d.date,
            kind: d.kind,
            hasNightAllowance: d.hasNightAllowance,
            customShiftValue: d.customShiftValue,
            notes: d.notes || '',
          };
        }
        setOverrides(map);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, overridesPath);
        } catch (formatted) {
          setAsyncError(formatted as Error);
        }
      },
    );

    return () => {
      unsubSettings();
      unsubPosts();
      unsubExtras();
      unsubOverrides();
    };
  }, [authReady, user?.uid, dataReady]);

  const signInWithGoogle = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Falha ao entrar com Google.';
      if (msg.includes('popup-closed-by-user')) {
        setAuthError('Janela de login fechada antes da conclusão.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await signOut(auth);
  }, []);

  const saveSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      const uid = auth.currentUser?.uid;
      if (!uid || !settings) return;
      const path = `users/${uid}/config/settings`;
      try {
        await updateDoc(doc(db, 'users', uid, 'config', 'settings'), {
          ...patch,
          defaultShiftPost: (patch.defaultShiftPost ?? settings.defaultShiftPost).slice(0, 60),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [settings],
  );

  const createPost = useCallback(
    async (input: Omit<ExtraPost, 'id' | 'ownerId'>) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const id = makeId('post');
      const path = `users/${uid}/posts/${id}`;
      try {
        await setDoc(doc(db, 'users', uid, 'posts', id), {
          ownerId: uid,
          name: input.name.trim().slice(0, 60),
          description: (input.description || '').trim().slice(0, 160),
          color: input.color,
          defaultStartTime: (input.defaultStartTime || '').slice(0, 5),
          defaultHours: Math.min(48, Math.max(0.5, Number(input.defaultHours) || 6)),
          customHourlyRate: Math.max(0, Number(input.customHourlyRate) || 0),
          targetCountPerCycle: Math.min(62, Math.max(0, Math.round(Number(input.targetCountPerCycle) || 0))),
          active: input.active,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [],
  );

  const updatePost = useCallback(
    async (postId: string, patch: Partial<Omit<ExtraPost, 'id' | 'ownerId'>>) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const path = `users/${uid}/posts/${postId}`;
      const existing = posts.find((p) => p.id === postId);
      try {
        const sanitized: Record<string, unknown> = {
          description: (patch.description ?? existing?.description ?? '').trim().slice(0, 160),
          defaultStartTime: (patch.defaultStartTime ?? existing?.defaultStartTime ?? '').slice(0, 5),
          updatedAt: serverTimestamp(),
        };
        if (patch.name !== undefined) sanitized.name = patch.name.trim().slice(0, 60);
        if (patch.color !== undefined) sanitized.color = patch.color;
        if (patch.defaultHours !== undefined)
          sanitized.defaultHours = Math.min(48, Math.max(0.5, Number(patch.defaultHours) || 6));
        if (patch.customHourlyRate !== undefined)
          sanitized.customHourlyRate = Math.max(0, Number(patch.customHourlyRate) || 0);
        if (patch.targetCountPerCycle !== undefined)
          sanitized.targetCountPerCycle = Math.min(62, Math.max(0, Math.round(Number(patch.targetCountPerCycle) || 0)));
        if (patch.active !== undefined) sanitized.active = patch.active;

        await updateDoc(doc(db, 'users', uid, 'posts', postId), sanitized);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [posts],
  );

  const deletePost = useCallback(async (postId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const path = `users/${uid}/posts/${postId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'posts', postId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const createExtra = useCallback(
    async (input: {
      date: string;
      postId: string;
      postName: string;
      startTime: string;
      intendedHours: number;
      hourlyRateOverride?: number;
      notes?: string;
    }) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const id = makeId('extra');
      const path = `users/${uid}/extras/${id}`;
      try {
        await setDoc(doc(db, 'users', uid, 'extras', id), {
          ownerId: uid,
          date: input.date,
          postId: input.postId,
          postName: input.postName.trim().slice(0, 60),
          startTime: input.startTime || '08:00',
          intendedHours: Math.min(48, Math.max(0.5, Number(input.intendedHours) || 6)),
          actualHours: 0,
          hourlyRateOverride: Math.max(0, Number(input.hourlyRateOverride) || 0),
          status: 'pretendido',
          notes: (input.notes || '').trim().slice(0, 240),
          executedDateStr: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [],
  );

  const updateExtra = useCallback(
    async (
      extraId: string,
      patch: Partial<
        Pick<
          ExtraShift,
          | 'date'
          | 'postId'
          | 'postName'
          | 'startTime'
          | 'intendedHours'
          | 'actualHours'
          | 'hourlyRateOverride'
          | 'status'
          | 'notes'
          | 'executedDateStr'
        >
      >,
    ) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const path = `users/${uid}/extras/${extraId}`;
      try {
        const clean: Record<string, unknown> = {
          updatedAt: serverTimestamp(),
        };
        if (patch.date !== undefined) clean.date = patch.date;
        if (patch.postId !== undefined) clean.postId = patch.postId;
        if (patch.postName !== undefined) clean.postName = patch.postName.trim().slice(0, 60);
        if (patch.startTime !== undefined) clean.startTime = patch.startTime;
        if (patch.intendedHours !== undefined)
          clean.intendedHours = Math.min(48, Math.max(0.5, Number(patch.intendedHours) || 6));
        if (patch.actualHours !== undefined)
          clean.actualHours = Math.min(48, Math.max(0, Number(patch.actualHours) || 0));
        if (patch.hourlyRateOverride !== undefined)
          clean.hourlyRateOverride = Math.max(0, Number(patch.hourlyRateOverride) || 0);
        if (patch.status !== undefined) clean.status = patch.status;
        if (patch.notes !== undefined) clean.notes = patch.notes.trim().slice(0, 240);
        if (patch.executedDateStr !== undefined) clean.executedDateStr = patch.executedDateStr;

        await updateDoc(doc(db, 'users', uid, 'extras', extraId), clean);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [],
  );

  const executeExtra = useCallback(
    async (extra: ExtraShift, actualHours?: number, executedDateStr?: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const path = `users/${uid}/extras/${extra.id}`;
      try {
        await updateDoc(doc(db, 'users', uid, 'extras', extra.id), {
          status: 'efetivado',
          actualHours: Math.min(48, Math.max(0.5, actualHours ?? extra.intendedHours)),
          executedDateStr: executedDateStr || getTodayLocalDateStr(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [],
  );

  const revertExtraToPretendido = useCallback(async (extraId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const path = `users/${uid}/extras/${extraId}`;
    try {
      await updateDoc(doc(db, 'users', uid, 'extras', extraId), {
        status: 'pretendido',
        actualHours: 0,
        executedDateStr: '',
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  }, []);

  const deleteExtra = useCallback(async (extraId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const path = `users/${uid}/extras/${extraId}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'extras', extraId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const upsertShiftOverride = useCallback(
    async (input: Omit<ShiftOverride, 'id' | 'ownerId'>) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const dateKey = input.date;
      const path = `users/${uid}/shiftOverrides/${dateKey}`;
      try {
        const ref = doc(db, 'users', uid, 'shiftOverrides', dateKey);
        const existingSnap = await getDoc(ref);
        if (existingSnap.exists()) {
          await updateDoc(ref, {
            kind: input.kind,
            hasNightAllowance: input.hasNightAllowance,
            customShiftValue: Math.max(0, Number(input.customShiftValue) || 0),
            notes: (input.notes || '').trim().slice(0, 200),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ownerId: uid,
            date: dateKey,
            kind: input.kind,
            hasNightAllowance: input.hasNightAllowance,
            customShiftValue: Math.max(0, Number(input.customShiftValue) || 0),
            notes: (input.notes || '').trim().slice(0, 200),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, path);
      }
    },
    [],
  );

  const removeShiftOverride = useCallback(async (dateKey: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    const path = `users/${uid}/shiftOverrides/${dateKey}`;
    try {
      await deleteDoc(doc(db, 'users', uid, 'shiftOverrides', dateKey));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  }, []);

  const importExampleCyclePlan = useCallback(
    async (cycleStartDate: string) => {
      const uid = auth.currentUser?.uid;
      if (!uid) return 0;

      let targetPosts = posts;
      if (targetPosts.length === 0) {
        const postBatch = writeBatch(db);
        targetPosts = EXAMPLE_POSTS.map((p) => {
          postBatch.set(doc(db, 'users', uid, 'posts', p.id), {
            ownerId: uid,
            name: p.name,
            description: p.description,
            color: p.color,
            defaultStartTime: p.defaultStartTime,
            defaultHours: p.defaultHours,
            customHourlyRate: p.customHourlyRate,
            targetCountPerCycle: p.targetCountPerCycle,
            active: true,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          return { ...p, ownerId: uid, active: true };
        });
        try {
          await postBatch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${uid}/posts`);
        }
      }

      const plan = buildExampleIntersticioPlan(cycleStartDate, targetPosts);
      const batch = writeBatch(db);
      for (const item of plan) {
        const id = makeId('extra');
        batch.set(doc(db, 'users', uid, 'extras', id), {
          ownerId: uid,
          date: item.date,
          postId: item.postId,
          postName: item.postName,
          startTime: item.startTime,
          intendedHours: item.intendedHours,
          actualHours: 0,
          hourlyRateOverride: 0,
          status: 'pretendido',
          notes: 'Planejamento do interstício',
          executedDateStr: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
        return plan.length;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${uid}/extras`);
      }
    },
    [posts],
  );

  return {
    user,
    authReady,
    authLoading,
    authError,
    dataReady,
    settings,
    posts,
    extras,
    overrides,
    signInWithGoogle,
    logout,
    saveSettings,
    createPost,
    updatePost,
    deletePost,
    createExtra,
    updateExtra,
    executeExtra,
    revertExtraToPretendido,
    deleteExtra,
    upsertShiftOverride,
    removeShiftOverride,
    importExampleCyclePlan,
  };
}
