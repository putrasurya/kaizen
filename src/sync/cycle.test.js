import { syncOnce } from './cycle';
import { applyChanges, emptyMeta, hasData, materialize, merge, recordLocal } from './engine';
import { normalizeState, STATE_VERSION } from '../redux/store';
import { saveDoc } from '../../lib/sync-store';
import { memoryRepo } from '../../lib/sync-store.test-utils';

// The server, with its real merge (lib/sync-store.js) on an in-memory table.
function fakeServer() {
  const repo = memoryRepo();
  const server = {
    repo,
    hook: null, // runs before a save lands, to simulate another device
    loadHook: null, // replaces what the next load returns
    async loadDoc() {
      if (server.loadHook) {
        const hook = server.loadHook;
        server.loadHook = null;
        return hook();
      }
      return (await repo.get('u'))?.doc ?? null;
    },
    async saveDoc(doc) {
      if (server.hook) {
        const hook = server.hook;
        server.hook = null;
        await hook();
      }
      // Through JSON, like the real request.
      return saveDoc(repo, 'u', JSON.parse(JSON.stringify(doc)));
    },
  };
  return server;
}

const normalize = (s) => normalizeState(s, 'wed');
const timer = (fields) => ({ id: 1, day: 'wed', title: 'Deep work', seconds: 1500, secondsSpent: 0, initial: 1500, reps: 0, repsOn: {}, pomodoro: null, ...fields });

// A device: app state + sync copy, committed the way the app does it.
function device(id, initial = {}) {
  let state = normalize(initial);
  let meta = emptyMeta(id);
  const kept = [];
  const local = {
    meta: () => (meta = recordLocal(meta, state).meta),
    hasData: () => hasData(state),
    commit: (merged, { base, joined }) => {
      const after = recordLocal(base, state).meta;
      meta = joined ? applyChanges(merged, base, after) : { ...merge(after, merged), epoch: merged.epoch };
      state = normalize(materialize(meta));
    },
    keepCopy: () => {
      kept.push(state);
      return true;
    },
  };
  return {
    local,
    kept,
    get state() {
      return state;
    },
    edit(change) {
      state = normalize(change(state));
    },
    wipe() {
      state = normalize({});
    },
    sync(server, join) {
      return syncOnce({ server, local, stateVersion: STATE_VERSION, join });
    },
  };
}

test('the first device sets up the shared copy; a new empty device just takes the data', async () => {
  const server = fakeServer();
  const a = device('A', { timers: [timer()] });
  expect(await a.sync(server)).toEqual({ status: 'synced' });
  expect(server.repo.rows.size).toBe(1);

  const b = device('B');
  expect(await b.sync(server)).toEqual({ status: 'synced' });
  expect(b.state.timers.map((t) => t.title)).toEqual(['Deep work']);
  expect(server.repo.rows.get('u').rev).toBe(2);
});

test('a device with its own data asks first, keeps a copy, then uses the server\'s or combines', async () => {
  const server = fakeServer();
  await device('A', { timers: [timer({ reps: 5, repsOn: { '2026-10-27': 5 } })] }).sync(server);

  const b = device('B', { journal: { '2026-10-28': 'Mine' } });
  expect(await b.sync(server)).toEqual({ status: 'needs-choice' });
  expect(b.state.journal).toEqual({ '2026-10-28': 'Mine' });

  await b.sync(server, 'server');
  expect(b.state.journal).toEqual({});
  expect(b.state.timers).toHaveLength(1);
  expect(b.kept[0].journal).toEqual({ '2026-10-28': 'Mine' });

  // Same timer on both (from the same backup): combine keeps the larger count.
  const c = device('C', { timers: [timer({ reps: 3, repsOn: { '2026-10-27': 3 } })], journal: { '2026-10-27': 'Also mine' } });
  await c.sync(server, 'combine');
  expect(c.kept).toHaveLength(1);
  expect(c.state.journal).toEqual({ '2026-10-27': 'Also mine' });
  expect(c.state.timers[0]).toMatchObject({ reps: 5, repsOn: { '2026-10-27': 5 } });
});

test('two devices finishing rounds offline end up with both counted', async () => {
  const server = fakeServer();
  const a = device('A', { timers: [timer()] });
  await a.sync(server);
  const b = device('B');
  await b.sync(server);

  const finish = (s) => ({ ...s, timers: [{ ...s.timers[0], reps: s.timers[0].reps + 1, repsOn: { '2026-10-28': (s.timers[0].repsOn['2026-10-28'] ?? 0) + 1 } }] });
  a.edit(finish);
  b.edit(finish);
  b.edit(finish);
  await a.sync(server);
  await b.sync(server);
  await a.sync(server);

  expect(a.state.timers[0]).toMatchObject({ reps: 3, repsOn: { '2026-10-28': 3 } });
  expect(b.state).toEqual(a.state);
});

test('another device saving in the middle of a sync loses nothing', async () => {
  const server = fakeServer();
  const a = device('A', { journal: { '2026-10-26': 'a' } });
  await a.sync(server);
  const b = device('B');
  await b.sync(server);

  a.edit((s) => ({ ...s, journal: { ...s.journal, '2026-10-27': 'from A' } }));
  b.edit((s) => ({ ...s, journal: { ...s.journal, '2026-10-28': 'from B' } }));
  // B saves between A's load and A's save: the server merges, not overwrites.
  server.hook = () => b.sync(server);
  await a.sync(server);

  const c = device('C');
  await c.sync(server);
  expect(c.state.journal).toEqual({ '2026-10-26': 'a', '2026-10-27': 'from A', '2026-10-28': 'from B' });
});

test('a deleted item stays deleted on every device', async () => {
  const server = fakeServer();
  const a = device('A', { journal: { '2026-10-26': 'a' }, todos: [{ id: 1, day: 'wed', text: 'Call mum', done: false }] });
  await a.sync(server);
  const b = device('B');
  await b.sync(server);
  expect(b.state.todos).toHaveLength(1);

  a.edit((s) => ({ ...s, todos: [] }));
  await a.sync(server);
  await b.sync(server);
  expect(b.state.todos).toEqual([]);
});

test('a device whose data was wiped gets it back from the server', async () => {
  const server = fakeServer();
  const a = device('A', { journal: { '2026-10-26': 'a', '2026-10-27': 'b' } });
  await a.sync(server);
  const fresh = device('A');
  await fresh.sync(server);
  expect(fresh.state.journal).toEqual({ '2026-10-26': 'a', '2026-10-27': 'b' });
});

test('two devices set up at the same moment: the later one isn\'t merged in until it chooses', async () => {
  const server = fakeServer();
  const backup = { timers: [timer({ reps: 5, repsOn: { '2026-10-27': 5 } })] };
  const a = device('A', backup);
  const b = device('B', { ...backup, journal: { '2026-10-28': 'B only' } });
  // Both see an empty server and start their own generation; A saves first.
  await a.sync(server);
  server.loadHook = () => null;
  expect(await b.sync(server)).toEqual({ status: 'needs-choice' });
  expect(b.state.journal).toEqual({ '2026-10-28': 'B only' });

  await a.sync(server);
  expect(a.state.journal).toEqual({});

  await b.sync(server, 'combine');
  expect(b.state.timers[0].reps).toBe(5);
  expect(b.state.journal).toEqual({ '2026-10-28': 'B only' });
  await a.sync(server);
  expect(a.state.timers[0].reps).toBe(5);
  expect(a.state.journal).toEqual({ '2026-10-28': 'B only' });
});

test('a device without data that lost the set-up race just joins', async () => {
  const server = fakeServer();
  await device('A', { journal: { '2026-10-26': 'from A' } }).sync(server);
  const b = device('B');
  server.loadHook = () => null;
  expect(await b.sync(server)).toEqual({ status: 'synced' });
  expect(b.state.journal).toEqual({ '2026-10-26': 'from A' });
});

test('combine adds up focus time (it isn\'t tied to a shared record)', async () => {
  const server = fakeServer();
  const focus = (seconds) => ({ '2026-10-28': { 'deep work': { title: 'Deep work', seconds, rounds: 1 } } });
  await device('A', { focus: focus(3000) }).sync(server);
  const b = device('B', { focus: focus(1500) });
  await b.sync(server, 'combine');
  expect(b.state.focus['2026-10-28']['deep work']).toMatchObject({ seconds: 4500, rounds: 2 });
});

test('a change made while joining is kept', async () => {
  const server = fakeServer();
  await device('A', { journal: { '2026-10-26': 'from A' } }).sync(server);
  const b = device('B', { journal: { '2026-10-27': 'from B' } });
  // B writes something while its "use the server's data" sync is on its way.
  server.loadHook = async () => {
    b.edit((s) => ({ ...s, journal: { ...s.journal, '2026-10-28': 'typed meanwhile' } }));
    return (await server.repo.get('u')).doc;
  };
  await b.sync(server, 'server');
  expect(b.state.journal).toEqual({ '2026-10-26': 'from A', '2026-10-28': 'typed meanwhile' });
});

test('data from a newer Kaizen is left alone until this device updates', async () => {
  const server = fakeServer();
  const newer = { app: 'kaizen-sync', format: 1, stateVersion: STATE_VERSION + 1, epoch: 'e', cells: {}, records: {}, deleted: {} };
  await server.repo.insert('u', newer);
  const a = device('A', { journal: { '2026-10-28': 'x' } });
  expect(await a.sync(server)).toEqual({ status: 'update-app' });
  expect(server.repo.rows.get('u').doc).toEqual(newer);
});
