import { saveDoc, loadDoc } from './sync-store';
import { memoryRepo } from './sync-store.test-utils';
import { emptyMeta, recordLocal, toShared } from '../src/sync/engine';
import { STATE_VERSION } from '../src/redux/store';

const docFrom = (deviceId, state, epoch = 'e1') => ({
  app: 'kaizen-sync',
  format: 1,
  stateVersion: STATE_VERSION,
  epoch,
  deviceId,
  ...toShared(recordLocal(emptyMeta(deviceId), { journal: {}, ...state }, 1_000).meta),
});

test('the first save creates the copy, later ones merge into it', async () => {
  const repo = memoryRepo();
  expect(await loadDoc(repo, 'u')).toBeNull();
  expect(await saveDoc(repo, 'u', docFrom('A', { journal: { '2026-10-01': 'a' } }))).toEqual({ status: 'saved' });
  expect(await saveDoc(repo, 'u', docFrom('B', { journal: { '2026-10-02': 'b' } }))).toEqual({ status: 'saved' });
  const doc = await loadDoc(repo, 'u');
  expect(Object.keys(doc.cells).filter((k) => k.includes('journal'))).toHaveLength(2);
  expect(repo.rows.get('u').rev).toBe(2);
});

test('saving the same copy twice changes nothing', async () => {
  const repo = memoryRepo();
  const doc = docFrom('A', { journal: { '2026-10-01': 'a' } });
  await saveDoc(repo, 'u', doc);
  const once = (await loadDoc(repo, 'u')).cells;
  await saveDoc(repo, 'u', doc);
  expect((await loadDoc(repo, 'u')).cells).toEqual(once);
});

test('a save that lost a race retries on top of the winner', async () => {
  const repo = memoryRepo();
  await saveDoc(repo, 'u', docFrom('A', { journal: { '2026-10-01': 'a' } }));
  const update = repo.update;
  let raced = false;
  repo.update = async (...args) => {
    if (!raced) {
      raced = true;
      await update('u', { ...(await repo.get('u')).doc, raced: true }, 1);
    }
    return update(...args);
  };
  await saveDoc(repo, 'u', docFrom('B', { journal: { '2026-10-02': 'b' } }));
  expect(repo.rows.get('u').rev).toBe(3);
});

test('another generation is refused, not merged', async () => {
  const repo = memoryRepo();
  await saveDoc(repo, 'u', docFrom('A', { journal: { '2026-10-01': 'a' } }, 'e1'));
  expect(await saveDoc(repo, 'u', docFrom('B', { journal: { '2026-10-02': 'b' } }, 'e2'))).toEqual({ status: 'other-epoch', epoch: 'e1' });
});

test('users are kept apart', async () => {
  const repo = memoryRepo();
  await saveDoc(repo, 'u1', docFrom('A', { journal: { '2026-10-01': 'a' } }));
  expect(await loadDoc(repo, 'u2')).toBeNull();
});

test('anything that isn\'t a sync copy is refused', async () => {
  const repo = memoryRepo();
  await expect(saveDoc(repo, 'u', { hello: 'world' })).rejects.toMatchObject({ status: 400 });
  await expect(saveDoc(repo, 'u', { ...docFrom('A', {}), format: 99 })).rejects.toMatchObject({ status: 400 });
  expect(repo.rows.size).toBe(0);
});
