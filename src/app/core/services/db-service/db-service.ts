import { Injectable } from '@angular/core';

export type StoreName = 'teamWorkLogs' | 'todos' | 'adminTodos' | 'users' | 'syncMeta';

export interface MetaRecord {
  key: string;
  value: unknown;
}

@Injectable({ providedIn: 'root' })
export class DbService {
  private readonly dbName = 'worklog_app_db';
  private readonly dbVersion = 2;
  private dbPromise: Promise<IDBDatabase> | null = null;

  private isSupported(): boolean {
    return typeof window !== 'undefined' && 'indexedDB' in window;
  }

  private openDb(): Promise<IDBDatabase> {
    if (!this.isSupported()) {
      return Promise.reject(new Error('IndexedDB is not supported in this environment.'));
    }

    if (this.dbPromise) {
      return this.dbPromise;
    }

    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = window.indexedDB.open(this.dbName, this.dbVersion);

      request.onupgradeneeded = () => {
        const db = request.result;

        if (!db.objectStoreNames.contains('teamWorkLogs')) {
          const logsStore = db.createObjectStore('teamWorkLogs', { keyPath: 'id' });
          logsStore.createIndex('by_createdAt', 'createdAt', { unique: false });
          logsStore.createIndex('by_projectId', 'projectId', { unique: false });
          logsStore.createIndex('by_userId', 'userId', { unique: false });
        }

        if (!db.objectStoreNames.contains('todos')) {
          const todosStore = db.createObjectStore('todos', { keyPath: 'id' });
          todosStore.createIndex('by_projectId', 'projectId', { unique: false });
        }

        if (!db.objectStoreNames.contains('adminTodos')) {
          const adminTodosStore = db.createObjectStore('adminTodos', { keyPath: 'id' });
          adminTodosStore.createIndex('by_userId', 'userId', { unique: false });
          adminTodosStore.createIndex('by_isArchived', 'isArchived', { unique: false });
        }

        if (!db.objectStoreNames.contains('users')) {
          db.createObjectStore('users', { keyPath: 'id' });
        }

        if (!db.objectStoreNames.contains('syncMeta')) {
          db.createObjectStore('syncMeta', { keyPath: 'key' });
        }
      };

      request.onsuccess = () => resolve(request.result);
      request.onerror = () => {
        this.dbPromise = null;
        reject(request.error ?? new Error('Failed to open IndexedDB.'));
      };
    });

    return this.dbPromise;
  }

private async runTransaction<T>(
    storeNames: StoreName | StoreName[],
    mode: IDBTransactionMode,
    executor: (stores: Record<string, IDBObjectStore>) => IDBRequest<any> | Promise<any>
  ): Promise<T> {
    const db = await this.openDb();
    const names = Array.isArray(storeNames) ? storeNames : [storeNames];

    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction(names, mode);
      const stores: Record<string, IDBObjectStore> = {};

      for (const name of names) {
        stores[name] = tx.objectStore(name);
      }

      tx.onabort = () => reject(tx.error ?? new Error('IndexedDB transaction aborted.'));
      tx.onerror = () => reject(tx.error ?? new Error('IndexedDB transaction failed.'));

      let rawResult: IDBRequest<any> | Promise<any>;
      try {
        rawResult = executor(stores);
      } catch (err) {
        reject(err);
        return;
      }

      if (rawResult && typeof (rawResult as IDBRequest).onsuccess !== 'undefined' && 'result' in (rawResult as object)) {
        const req = rawResult as IDBRequest<T>;
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error ?? new Error('IndexedDB request failed.'));
        return;
      }

      Promise.resolve(rawResult)
        .then((value) => {
          tx.oncomplete = () => resolve(value as T);
        })
        .catch(reject);
    });
  }

  async getAll<T>(storeName: StoreName): Promise<T[]> {
    if (!this.isSupported()) return [];
    return this.runTransaction<T[]>(storeName, 'readonly', ({ [storeName]: store }) => store.getAll());
  }

  async getByKey<T>(storeName: StoreName, key: IDBValidKey): Promise<T | undefined> {
    if (!this.isSupported()) return undefined;
    return this.runTransaction<T | undefined>(storeName, 'readonly', ({ [storeName]: store }) => store.get(key));
  }

  async put<T>(storeName: StoreName, value: T): Promise<void> {
    if (!this.isSupported()) return;
    await this.runTransaction(storeName, 'readwrite', ({ [storeName]: store }) => store.put(value));
  }

  async putMany<T>(storeName: StoreName, items: T[]): Promise<void> {
    if (!this.isSupported() || items.length === 0) return;

    await this.runTransaction<void>(storeName, 'readwrite', ({ [storeName]: store }) => {
      const requests = items.map(
        (item) =>
          new Promise<void>((resolve, reject) => {
            const req = store.put(item);
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error ?? new Error('Failed to put item.'));
          })
      );
      return Promise.all(requests).then(() => undefined);
    });
  }

  async deleteByKey(storeName: StoreName, key: IDBValidKey): Promise<void> {
    if (!this.isSupported()) return;
    await this.runTransaction(storeName, 'readwrite', ({ [storeName]: store }) => store.delete(key));
  }

  async clearStore(storeName: StoreName): Promise<void> {
    if (!this.isSupported()) return;
    await this.runTransaction(storeName, 'readwrite', ({ [storeName]: store }) => store.clear());
  }

  /**
   * Beim Logout aufrufen: löscht alle User-Daten aus allen Stores.
   */
  async clearAll(): Promise<void> {
    if (!this.isSupported()) return;
    const allStores: StoreName[] = ['teamWorkLogs', 'todos', 'adminTodos', 'users', 'syncMeta'];
    await this.runTransaction<void>(allStores, 'readwrite', (stores) => {
      const requests = allStores.map(
        (name) =>
          new Promise<void>((resolve, reject) => {
            const req = stores[name].clear();
            req.onsuccess = () => resolve();
            req.onerror = () => reject(req.error ?? new Error(`Failed to clear store ${name}.`));
          })
      );
      return Promise.all(requests).then(() => undefined);
    });
  }

  /**
   * Stellt sicher, dass der lokale Cache nur zu currentUserId gehört.
   * Falls ein anderer User eingeloggt ist, werden alte Daten sofort verworfen.
   */
  async ensureUserScope(currentUserId: string | null | undefined): Promise<void> {
    if (!this.isSupported()) return;

    if (!currentUserId) {
      await this.clearAll();
      return;
    }

    const ownerRecord = await this.getByKey<MetaRecord>('syncMeta', 'ownerUserId');
    if (ownerRecord?.value && ownerRecord.value !== currentUserId) {
      await this.clearAll();
    }

    await this.put<MetaRecord>('syncMeta', {
      key: 'ownerUserId',
      value: currentUserId,
    });
  }
}