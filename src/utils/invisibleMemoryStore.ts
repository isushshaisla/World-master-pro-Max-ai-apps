import {
  createMemoryEntry,
  type InvisibleMemoryEntry,
} from './invisibleMemoryLogic';
import type { ChatMessage, MemoryItem } from '../types/assistant';

const DB_NAME = 'wm_invisible_memory_db_v1';
const DB_VERSION = 1;
const STORE_NAME = 'entries';
const MIGRATION_FLAG_KEY = 'wm_imem_migrated_v1';

let dbPromise: Promise<IDBDatabase | null> | null = null;
const memoryFallback: InvisibleMemoryEntry[] = [];

function openMemoryDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('dateKey', 'dateKey', { unique: false });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

export async function loadAllInvisibleMemories(): Promise<InvisibleMemoryEntry[]> {
  const db = await openMemoryDb();
  if (!db) {
    return [...memoryFallback].sort((a, b) => a.timestamp - b.timestamp);
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as InvisibleMemoryEntry[]) || [];
        list.sort((a, b) => a.timestamp - b.timestamp);
        resolve(list);
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function appendInvisibleMemory(entry: InvisibleMemoryEntry): Promise<void> {
  memoryFallback.push(entry);
  const db = await openMemoryDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function appendInvisibleMemoriesBatch(
  entries: InvisibleMemoryEntry[]
): Promise<void> {
  if (entries.length === 0) return;
  for (const e of entries) {
    memoryFallback.push(e);
  }
  const db = await openMemoryDb();
  if (!db) return;

  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      for (const e of entries) {
        store.put(e);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * One-time silent migration from legacy localStorage memories & messages into
 * the unlimited IndexedDB invisible memory archive so past conversations are kept.
 */
export async function migrateLegacyStorageToInvisibleDb(): Promise<InvisibleMemoryEntry[]> {
  if (typeof localStorage === 'undefined') return [];
  try {
    if (localStorage.getItem(MIGRATION_FLAG_KEY) === '1') {
      return loadAllInvisibleMemories();
    }

    const toInsert: InvisibleMemoryEntry[] = [];

    const rawMems = localStorage.getItem('wm_pro_max_memories_v1');
    if (rawMems) {
      const legacyMems = JSON.parse(rawMems) as MemoryItem[];
      if (Array.isArray(legacyMems)) {
        for (const m of legacyMems) {
          if (m?.content?.trim()) {
            toInsert.push(
              createMemoryEntry('fact', m.content, m.createdAt || Date.now(), undefined, `legacy-fact-${m.id}`)
            );
          }
        }
      }
    }

    const rawMsgs = localStorage.getItem('wm_pro_max_messages_v1');
    if (rawMsgs) {
      const legacyMsgs = JSON.parse(rawMsgs) as ChatMessage[];
      if (Array.isArray(legacyMsgs)) {
        for (const msg of legacyMsgs) {
          if (msg?.text?.trim()) {
            toInsert.push(
              createMemoryEntry(
                msg.role === 'user' ? 'user' : 'assistant',
                msg.text,
                msg.timestamp || Date.now(),
                msg.language,
                `legacy-msg-${msg.id}`
              )
            );
          }
        }
      }
    }

    if (toInsert.length > 0) {
      await appendInvisibleMemoriesBatch(toInsert);
    }
    localStorage.setItem(MIGRATION_FLAG_KEY, '1');
  } catch {
    // ignore storage read issues
  }

  return loadAllInvisibleMemories();
}
