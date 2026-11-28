import { deriveKey, fromB64, KDF_ITERATIONS, open, randomBytes, seal, toB64, type Sealed } from './crypto';

/**
 * Encrypted local database (IndexedDB). Every record is encrypted separately
 * (AES-GCM); only random ids such as "day:2026-04-01" and the KDF parameters
 * are stored in clear. Without the password, data cannot be read.
 */
export interface StoredRecord {
  id: string;
  iv: Uint8Array;
  data: ArrayBuffer;
}

interface Meta {
  id: 'meta';
  version: 1;
  salt: Uint8Array;
  iterations: number;
  verifier: Sealed;
  createdAt: string;
}

export interface BackupFile {
  format: 'eclore-backup';
  version: 1;
  exportedAt: string;
  kdf: { salt: string; iterations: number };
  verifier: { iv: string; data: string };
  records: { id: string; iv: string; data: string }[];
}

export class WrongPasswordError extends Error {
  constructor() {
    super('Mot de passe incorrect');
  }
}

const VERIFY = 'eclore-ok';

function req<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction annulée'));
  });
}

function openDB(name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(name, 1);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('records')) db.createObjectStore('records', { keyPath: 'id' });
    };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}

export class Vault {
  private key: CryptoKey | null = null;
  private constructor(
    private db: IDBDatabase,
    readonly name: string,
    private iterations: number,
  ) {}

  static async open(name: string, iterations = KDF_ITERATIONS): Promise<Vault> {
    return new Vault(await openDB(name), name, iterations);
  }

  get unlocked(): boolean {
    return this.key !== null;
  }

  async isInitialized(): Promise<boolean> {
    const m = await req(this.db.transaction('meta').objectStore('meta').get('meta'));
    return !!m;
  }

  async create(password: string): Promise<void> {
    if (await this.isInitialized()) throw new Error('Un espace existe déjà sur cet appareil.');
    const salt = randomBytes(16);
    const key = await deriveKey(password, salt, this.iterations);
    const meta: Meta = { id: 'meta', version: 1, salt, iterations: this.iterations, verifier: await seal(key, VERIFY), createdAt: new Date().toISOString() };
    const tx = this.db.transaction('meta', 'readwrite');
    tx.objectStore('meta').put(meta);
    await txDone(tx);
    this.key = key;
  }

  async unlock(password: string): Promise<void> {
    const meta = (await req(this.db.transaction('meta').objectStore('meta').get('meta'))) as Meta | undefined;
    if (!meta) throw new Error('Aucun espace sur cet appareil.');
    const key = await deriveKey(password, meta.salt, meta.iterations);
    try {
      if ((await open<string>(key, meta.verifier)) !== VERIFY) throw new WrongPasswordError();
    } catch {
      throw new WrongPasswordError();
    }
    this.key = key;
  }

  lock(): void {
    this.key = null;
  }

  private requireKey(): CryptoKey {
    if (!this.key) throw new Error('Espace verrouillé');
    return this.key;
  }

  async loadAll<T extends { id: string }>(): Promise<T[]> {
    const key = this.requireKey();
    const rows = (await req(this.db.transaction('records').objectStore('records').getAll())) as StoredRecord[];
    return Promise.all(rows.map((r) => open<T>(key, r)));
  }

  async put<T extends { id: string }>(value: T): Promise<void> {
    await this.putMany([value]);
  }

  async putMany<T extends { id: string }>(values: T[]): Promise<void> {
    const key = this.requireKey();
    const sealed = await Promise.all(values.map(async (v) => ({ id: v.id, ...(await seal(key, v)) })));
    const tx = this.db.transaction('records', 'readwrite');
    const store = tx.objectStore('records');
    for (const s of sealed) store.put(s);
    await txDone(tx);
  }

  async delete(ids: string | string[]): Promise<void> {
    this.requireKey();
    const tx = this.db.transaction('records', 'readwrite');
    for (const id of Array.isArray(ids) ? ids : [ids]) tx.objectStore('records').delete(id);
    await txDone(tx);
  }

  async changePassword(current: string, next: string): Promise<void> {
    await this.unlock(current);
    const all = await this.loadAll<{ id: string }>();
    const salt = randomBytes(16);
    const key = await deriveKey(next, salt, this.iterations);
    const sealed = await Promise.all(all.map(async (v) => ({ id: v.id, ...(await seal(key, v)) })));
    const meta: Meta = { id: 'meta', version: 1, salt, iterations: this.iterations, verifier: await seal(key, VERIFY), createdAt: new Date().toISOString() };
    const tx = this.db.transaction(['meta', 'records'], 'readwrite');
    tx.objectStore('records').clear();
    for (const s of sealed) tx.objectStore('records').put(s);
    tx.objectStore('meta').put(meta);
    await txDone(tx);
    this.key = key;
  }

  /** Encrypted backup: readable only with the password in use when it was made. */
  async exportBackup(): Promise<BackupFile> {
    this.requireKey();
    const tx = this.db.transaction(['meta', 'records']);
    const meta = (await req(tx.objectStore('meta').get('meta'))) as Meta;
    const rows = (await req(tx.objectStore('records').getAll())) as StoredRecord[];
    return {
      format: 'eclore-backup',
      version: 1,
      exportedAt: new Date().toISOString(),
      kdf: { salt: toB64(meta.salt), iterations: meta.iterations },
      verifier: { iv: toB64(meta.verifier.iv), data: toB64(meta.verifier.data) },
      records: rows.map((r) => ({ id: r.id, iv: toB64(r.iv), data: toB64(r.data) })),
    };
  }

  /**
   * Replaces local data with a backup. The backup password is verified first;
   * the restored data is re-encrypted with the current password.
   */
  async restoreBackup(file: BackupFile, backupPassword: string): Promise<number> {
    const key = this.requireKey();
    if (file?.format !== 'eclore-backup' || file.version !== 1) throw new Error('Ce fichier n’est pas une sauvegarde Éclore valide.');
    const bkey = await deriveKey(backupPassword, fromB64(file.kdf.salt), file.kdf.iterations);
    const toBuf = (s: string) => fromB64(s).buffer as ArrayBuffer;
    try {
      await open(bkey, { iv: fromB64(file.verifier.iv), data: toBuf(file.verifier.data) });
    } catch {
      throw new WrongPasswordError();
    }
    const values = await Promise.all(file.records.map((r) => open<{ id: string }>(bkey, { iv: fromB64(r.iv), data: toBuf(r.data) })));
    const sealed = await Promise.all(values.map(async (v) => ({ id: v.id, ...(await seal(key, v)) })));
    const tx = this.db.transaction('records', 'readwrite');
    tx.objectStore('records').clear();
    for (const s of sealed) tx.objectStore('records').put(s);
    await txDone(tx);
    return values.length;
  }

  async wipeRecords(): Promise<void> {
    this.requireKey();
    const tx = this.db.transaction('records', 'readwrite');
    tx.objectStore('records').clear();
    await txDone(tx);
  }

  /** Deletes the whole database from the device. Irreversible. */
  async destroy(): Promise<void> {
    this.key = null;
    this.db.close();
    await new Promise<void>((resolve, reject) => {
      const r = indexedDB.deleteDatabase(this.name);
      r.onsuccess = () => resolve();
      r.onerror = () => reject(r.error);
      r.onblocked = () => resolve();
    });
  }

  /** Raw rows, for tests and security checks. */
  async rawRows(): Promise<StoredRecord[]> {
    return (await req(this.db.transaction('records').objectStore('records').getAll())) as StoredRecord[];
  }
}
