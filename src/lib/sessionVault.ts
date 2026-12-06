import type { UserProfile } from '../types/social';

const DB_NAME = 'ruk_persistent_store';
const STORE_NAME = 'auth_state';
const SESSION_RECORD_KEY = 'active_session';

interface VaultSession {
  token: string;
  user: UserProfile;
  updatedAt: number;
}

function openVaultDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open failed'));
  });
}

export async function saveVaultSession(token: string, user: UserProfile): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(
        { token, user, updatedAt: Date.now() } satisfies VaultSession,
        SESSION_RECORD_KEY
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore storage errors
  }
}

export async function loadVaultSession(): Promise<VaultSession | null> {
  try {
    const db = await openVaultDb();
    const record = await new Promise<VaultSession | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(SESSION_RECORD_KEY);
      req.onsuccess = () => resolve((req.result as VaultSession | undefined) || null);
      req.onerror = () => resolve(null);
    });
    db.close();
    return record && record.token && record.user?.id ? record : null;
  } catch {
    return null;
  }
}

export async function clearVaultSession(): Promise<void> {
  try {
    const db = await openVaultDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(SESSION_RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // ignore
  }
}
