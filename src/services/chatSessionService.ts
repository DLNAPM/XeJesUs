import {
  getAuthService,
  getDbService,
  collection,
  query,
  where,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  doc,
  serverTimestamp,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { ChatSession } from '../types';
import { GUEST_SAVED_SESSIONS } from '../data/guestData';

export const CHAT_SESSIONS_UPDATED_EVENT = 'xejesus-chat-sessions-updated';

export interface ChatMessageItem {
  role: 'user' | 'model';
  text: string;
}

export interface ChatSessionsUpdatedDetail {
  action: 'rename' | 'save' | 'delete';
  sessionId: string;
  name?: string;
  messages?: ChatMessageItem[];
}

// Keep a module-level mutable copy of guest sessions so guest edits sync across SavedChatSessions & Chatbot
let guestSessionsCache: ChatSession[] = GUEST_SAVED_SESSIONS.map((s) => ({
  ...s,
  messages: s.messages.map((m) => ({ ...m })),
}));

export function sanitizeSessionName(name: string): string {
  return name.trim().slice(0, 200);
}

export function sanitizeSessionMessages(messages: ChatMessageItem[]): {
  messages: ChatMessageItem[];
  trimmed: boolean;
} {
  const normalized: ChatMessageItem[] = messages
    .filter((m) => m && typeof m.text === 'string' && m.text.trim().length > 0)
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'model',
      text: String(m.text),
    }));

  const trimmed = normalized.length > 100;
  return {
    messages: trimmed ? normalized.slice(-100) : normalized,
    trimmed,
  };
}

export function generateSafeSessionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '');
  }
  return `session_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function getTimestampMs(val: any): number {
  if (!val) return 0;
  if (typeof val.toMillis === 'function') return val.toMillis();
  if (typeof val.toDate === 'function') return val.toDate().getTime();
  if (typeof val.seconds === 'number') return val.seconds * 1000;
  const parsed = new Date(val).getTime();
  return isNaN(parsed) ? 0 : parsed;
}

export function emitChatSessionsUpdated(detail: ChatSessionsUpdatedDetail) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CHAT_SESSIONS_UPDATED_EVENT, { detail }));
  }
}

export async function fetchAllUserChatSessions(isGuest: boolean): Promise<ChatSession[]> {
  const auth = getAuthService();
  const db = getDbService();

  if (!auth || !auth.currentUser || !db) {
    if (isGuest) {
      return guestSessionsCache.map((s) => ({
        ...s,
        messages: s.messages.map((m) => ({ ...m })),
      }));
    }
    return [];
  }

  const uid = auth.currentUser.uid;
  const byId = new Map<string, ChatSession>();

  // 1. User subcollection: users/{uid}/chat_sessions
  try {
    const qSub = query(collection(db, 'users', uid, 'chat_sessions'));
    const snapSub = await getDocs(qSub);
    snapSub.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() } as ChatSession;
      byId.set(d.id, data);
    });
  } catch (errSub) {
    console.warn('Could not fetch user subcollection chat sessions:', errSub);
  }

  // 2. Root collection: chat_sessions where userId == uid
  try {
    const qRoot = query(collection(db, 'chat_sessions'), where('userId', '==', uid));
    const snapRoot = await getDocs(qRoot);
    snapRoot.docs.forEach((d) => {
      const data = { id: d.id, ...d.data() } as ChatSession;
      const existing = byId.get(d.id);
      if (!existing) {
        byId.set(d.id, data);
      } else {
        // Keep whichever version was updated more recently
        const existingMs = getTimestampMs(existing.updatedAt) || getTimestampMs(existing.createdAt);
        const rootMs = getTimestampMs(data.updatedAt) || getTimestampMs(data.createdAt);
        if (rootMs > existingMs) {
          byId.set(d.id, data);
        }
      }
    });
  } catch (errRoot) {
    console.warn('Could not fetch root collection chat sessions:', errRoot);
  }

  // 3. Guest sessions merge
  if (isGuest) {
    for (const gs of guestSessionsCache) {
      if (gs.id && !byId.has(gs.id)) {
        byId.set(gs.id, {
          ...gs,
          messages: gs.messages.map((m) => ({ ...m })),
        });
      }
    }
  }

  const merged = Array.from(byId.values());
  merged.sort((a, b) => {
    const aMs = getTimestampMs(a.updatedAt) || getTimestampMs(a.createdAt);
    const bMs = getTimestampMs(b.updatedAt) || getTimestampMs(b.createdAt);
    return bMs - aMs;
  });

  return merged;
}

export async function renameChatSession(
  sessionId: string,
  newName: string,
  isGuest: boolean
): Promise<{ ok: boolean; name: string; error?: string }> {
  const cleanName = sanitizeSessionName(newName);
  if (!cleanName) {
    return { ok: false, name: '', error: 'Please enter a valid session title.' };
  }

  if (isGuest || sessionId.startsWith('guest-session-')) {
    guestSessionsCache = guestSessionsCache.map((s) =>
      s.id === sessionId ? { ...s, name: cleanName, updatedAt: new Date().toISOString() } : s
    );
    emitChatSessionsUpdated({ action: 'rename', sessionId, name: cleanName });
    return { ok: true, name: cleanName };
  }

  const auth = getAuthService();
  const db = getDbService();
  if (!auth || !auth.currentUser || !db) {
    return { ok: false, name: cleanName, error: 'You must be signed in to rename a saved session.' };
  }

  const uid = auth.currentUser.uid;
  const subRef = doc(db, 'users', uid, 'chat_sessions', sessionId);
  const rootRef = doc(db, 'chat_sessions', sessionId);

  try {
    let updatedAny = false;

    try {
      const subSnap = await getDoc(subRef);
      if (subSnap.exists()) {
        await updateDoc(subRef, {
          name: cleanName,
          updatedAt: serverTimestamp(),
        });
        updatedAny = true;
      }
    } catch (subErr) {
      console.warn('Could not update subcollection session title:', subErr);
    }

    try {
      const rootSnap = await getDoc(rootRef);
      if (rootSnap.exists() && rootSnap.data()?.userId === uid) {
        await updateDoc(rootRef, {
          name: cleanName,
          updatedAt: serverTimestamp(),
        });
        updatedAny = true;
      }
    } catch (rootErr) {
      console.warn('Could not update root session title:', rootErr);
    }

    if (!updatedAny) {
      return { ok: false, name: cleanName, error: 'Could not locate this session in your Sanctuary archive.' };
    }

    emitChatSessionsUpdated({ action: 'rename', sessionId, name: cleanName });
    return { ok: true, name: cleanName };
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/chat_sessions/${sessionId}`);
    return { ok: false, name: cleanName, error: 'Failed to rename session.' };
  }
}

export async function saveChatSession(params: {
  sessionId?: string | null;
  name: string;
  messages: ChatMessageItem[];
  isGuest: boolean;
}): Promise<{
  ok: boolean;
  sessionId: string;
  name: string;
  messages: ChatMessageItem[];
  trimmed: boolean;
  error?: string;
}> {
  const cleanName = sanitizeSessionName(params.name) || `Study ${new Date().toLocaleDateString()}`;
  const { messages: cleanMessages, trimmed } = sanitizeSessionMessages(params.messages);

  if (cleanMessages.length === 0) {
    return {
      ok: false,
      sessionId: params.sessionId || '',
      name: cleanName,
      messages: cleanMessages,
      trimmed,
      error: 'No messages to save.',
    };
  }

  const isGuestTarget = params.isGuest || Boolean(params.sessionId && params.sessionId.startsWith('guest-session-'));
  const resolvedId = params.sessionId || generateSafeSessionId();

  if (isGuestTarget) {
    const nowIso = new Date().toISOString();
    const exists = guestSessionsCache.some((s) => s.id === resolvedId);
    if (exists) {
      guestSessionsCache = guestSessionsCache.map((s) =>
        s.id === resolvedId
          ? { ...s, name: cleanName, messages: cleanMessages, updatedAt: nowIso }
          : s
      );
    } else {
      guestSessionsCache = [
        {
          id: resolvedId,
          userId: 'guest',
          name: cleanName,
          messages: cleanMessages,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        ...guestSessionsCache,
      ];
    }

    emitChatSessionsUpdated({
      action: 'save',
      sessionId: resolvedId,
      name: cleanName,
      messages: cleanMessages,
    });

    return {
      ok: true,
      sessionId: resolvedId,
      name: cleanName,
      messages: cleanMessages,
      trimmed,
    };
  }

  const auth = getAuthService();
  const db = getDbService();
  if (!auth || !auth.currentUser || !db) {
    return {
      ok: false,
      sessionId: resolvedId,
      name: cleanName,
      messages: cleanMessages,
      trimmed,
      error: 'Please sign in to save chat sessions to your Sanctuary archive.',
    };
  }

  const uid = auth.currentUser.uid;
  const safeId = /^[a-zA-Z0-9_-]{1,128}$/.test(resolvedId) ? resolvedId : generateSafeSessionId();
  const subRef = doc(db, 'users', uid, 'chat_sessions', safeId);
  const rootRef = doc(db, 'chat_sessions', safeId);

  try {
    let updatedExisting = false;

    if (params.sessionId) {
      try {
        const subSnap = await getDoc(subRef);
        if (subSnap.exists()) {
          await updateDoc(subRef, {
            name: cleanName,
            messages: cleanMessages,
            updatedAt: serverTimestamp(),
          });
          updatedExisting = true;
        }
      } catch (subErr) {
        console.warn('Could not check/update subcollection session:', subErr);
      }

      try {
        const rootSnap = await getDoc(rootRef);
        if (rootSnap.exists() && rootSnap.data()?.userId === uid) {
          await updateDoc(rootRef, {
            name: cleanName,
            messages: cleanMessages,
            updatedAt: serverTimestamp(),
          });
          updatedExisting = true;
        }
      } catch (rootErr) {
        console.warn('Could not check/update root session:', rootErr);
      }
    }

    if (!updatedExisting) {
      await setDoc(subRef, {
        userId: uid,
        name: cleanName,
        messages: cleanMessages,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    emitChatSessionsUpdated({
      action: 'save',
      sessionId: safeId,
      name: cleanName,
      messages: cleanMessages,
    });

    return {
      ok: true,
      sessionId: safeId,
      name: cleanName,
      messages: cleanMessages,
      trimmed,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${uid}/chat_sessions/${safeId}`);
    return {
      ok: false,
      sessionId: safeId,
      name: cleanName,
      messages: cleanMessages,
      trimmed,
      error: 'Failed to save session changes.',
    };
  }
}

export async function deleteChatSession(sessionId: string, isGuest: boolean): Promise<boolean> {
  if (isGuest || sessionId.startsWith('guest-session-')) {
    guestSessionsCache = guestSessionsCache.filter((s) => s.id !== sessionId);
    emitChatSessionsUpdated({ action: 'delete', sessionId });
    return true;
  }

  const auth = getAuthService();
  const db = getDbService();
  if (!auth || !auth.currentUser || !db) return false;

  const uid = auth.currentUser.uid;
  try {
    try {
      await deleteDoc(doc(db, 'users', uid, 'chat_sessions', sessionId));
    } catch (_) {}
    try {
      await deleteDoc(doc(db, 'chat_sessions', sessionId));
    } catch (_) {}

    emitChatSessionsUpdated({ action: 'delete', sessionId });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}/chat_sessions/${sessionId}`);
    return false;
  }
}
