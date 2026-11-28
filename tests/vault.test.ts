import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { Vault, WrongPasswordError } from '../src/storage/vault';

let n = 0;
const fresh = () => Vault.open('test-' + n++, 1000);

describe('encrypted vault', () => {
  it('stores, reloads and deletes records after unlocking', async () => {
    const v = await fresh();
    expect(await v.isInitialized()).toBe(false);
    await v.create('correct horse battery');
    await v.put({ id: 'day:2026-04-01', mood: 4 });
    await v.putMany([{ id: 'period:a', start: '2026-03-30' }, { id: 'profile', firstName: 'Test' }]);
    v.lock();
    await expect(v.loadAll()).rejects.toThrow();
    await v.unlock('correct horse battery');
    const all = await v.loadAll<{ id: string }>();
    expect(all.map((r) => r.id).sort()).toEqual(['day:2026-04-01', 'period:a', 'profile']);
    await v.delete('period:a');
    expect((await v.loadAll()).length).toBe(2);
  });

  it('never stores health data in clear', async () => {
    const v = await fresh();
    await v.create('correct horse battery');
    await v.put({ id: 'x', note: 'Stelara RCH secret' });
    const rows = await v.rawRows();
    const bytes = new Uint8Array(rows[0].data);
    expect(new TextDecoder().decode(bytes)).not.toContain('Stelara');
  });

  it('rejects a wrong password', async () => {
    const v = await fresh();
    await v.create('correct horse battery');
    v.lock();
    await expect(v.unlock('wrong password!!')).rejects.toBeInstanceOf(WrongPasswordError);
    expect(v.unlocked).toBe(false);
  });

  it('changes the password and re-encrypts everything', async () => {
    const v = await fresh();
    await v.create('old password 123');
    await v.put({ id: 'a', v: 1 });
    await v.changePassword('old password 123', 'new password 456');
    v.lock();
    await expect(v.unlock('old password 123')).rejects.toBeInstanceOf(WrongPasswordError);
    await v.unlock('new password 456');
    expect(await v.loadAll()).toEqual([{ id: 'a', v: 1 }]);
  });

  it('exports and restores an encrypted backup with its own password', async () => {
    const a = await fresh();
    await a.create('backup password 1');
    await a.putMany([{ id: 'a', v: 1 }, { id: 'b', v: 2 }]);
    const file = JSON.parse(JSON.stringify(await a.exportBackup()));
    expect(JSON.stringify(file)).not.toContain('"v":1');

    const b = await fresh();
    await b.create('other device pass');
    await b.put({ id: 'old', v: 0 });
    await expect(b.restoreBackup(file, 'nope nope nope')).rejects.toBeInstanceOf(WrongPasswordError);
    expect(await b.restoreBackup(file, 'backup password 1')).toBe(2);
    const restored = await b.loadAll<{ id: string }>();
    expect(restored.map((r) => r.id).sort()).toEqual(['a', 'b']);
  });

  it('destroys all data on request', async () => {
    const v = await fresh();
    await v.create('correct horse battery');
    await v.put({ id: 'a' });
    const name = v.name;
    await v.destroy();
    const again = await Vault.open(name, 1000);
    expect(await again.isInitialized()).toBe(false);
  });
});
