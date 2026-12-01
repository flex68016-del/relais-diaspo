import { openDB } from 'idb';
import type { Mission, ServiceRequest } from '../types';

const DB_NAME = 'relais-diaspora-offline';
const DB_VERSION = 1;

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains('requests')) {
        db.createObjectStore('requests', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('missions')) {
        db.createObjectStore('missions', { keyPath: 'id' });
      }
    },
  });
}

export async function cacheRequests(items: ServiceRequest[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction('requests', 'readwrite');
  for (const item of items) {
    await tx.store.put(item);
  }
  await tx.done;
}

export async function getCachedRequests(): Promise<ServiceRequest[]> {
  const db = await getDb();
  return db.getAll('requests');
}

export async function cacheMission(mission: Mission): Promise<void> {
  const db = await getDb();
  await db.put('missions', mission);
}

export async function getCachedMission(id: number): Promise<Mission | undefined> {
  const db = await getDb();
  return db.get('missions', id);
}
