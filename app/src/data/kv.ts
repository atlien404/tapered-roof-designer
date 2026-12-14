export interface Kv {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  remove(key: string): Promise<void>;
}

export function memoryKv(): Kv {
  const map = new Map<string, string>();
  return {
    get: async (key) => (map.has(key) ? map.get(key)! : null),
    set: async (key, value) => {
      map.set(key, value);
    },
    remove: async (key) => {
      map.delete(key);
    },
  };
}

export async function createKv(): Promise<Kv> {
  if (typeof indexedDB !== 'undefined') return createIdbKv();
  return createFileKv();
}

function createIdbKv(): Kv {
  const dbPromise = openDb();
  return {
    async get(key) {
      const db = await dbPromise;
      return requestToPromise(db.transaction('kv', 'readonly').objectStore('kv').get(key));
    },
    async set(key, value) {
      const db = await dbPromise;
      await requestToPromise(db.transaction('kv', 'readwrite').objectStore('kv').put(value, key));
    },
    async remove(key) {
      const db = await dbPromise;
      await requestToPromise(db.transaction('kv', 'readwrite').objectStore('kv').delete(key));
    },
  };
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('taper-plan', 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T | null> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result ?? null);
    request.onerror = () => reject(request.error);
  });
}

async function createFileKv(): Promise<Kv> {
  const { File, Paths } = await import('expo-file-system');
  const file = new File(Paths.document, 'taper-plan.json');
  const readMap = async (): Promise<Record<string, string>> => {
    if (!file.exists) return {};
    try {
      return JSON.parse(await file.text()) as Record<string, string>;
    } catch {
      return {};
    }
  };
  const writeMap = async (map: Record<string, string>) => {
    if (!file.exists) file.create();
    await file.write(JSON.stringify(map));
  };
  return {
    async get(key) {
      const map = await readMap();
      return map[key] ?? null;
    },
    async set(key, value) {
      const map = await readMap();
      map[key] = value;
      await writeMap(map);
    },
    async remove(key) {
      const map = await readMap();
      delete map[key];
      await writeMap(map);
    },
  };
}
