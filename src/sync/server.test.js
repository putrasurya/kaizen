import { AuthError, loadDoc, saveDoc, ServerError } from './server';

const respond = (status, body) => vi.fn(async () => new Response(JSON.stringify(body), { status }));

afterEach(() => {
  vi.unstubAllGlobals();
});

test('loads the shared copy, or null before the first sync', async () => {
  vi.stubGlobal('fetch', respond(200, { doc: { app: 'kaizen-sync' } }));
  expect(await loadDoc()).toEqual({ app: 'kaizen-sync' });
  vi.stubGlobal('fetch', respond(200, { doc: null }));
  expect(await loadDoc()).toBeNull();
});

test('signed out is an AuthError', async () => {
  vi.stubGlobal('fetch', respond(401, { error: 'Sign in to sync.' }));
  await expect(loadDoc()).rejects.toBeInstanceOf(AuthError);
});

test('no connection is status 0 (shown as offline)', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
  await expect(saveDoc({})).rejects.toMatchObject({ status: 0 });
});

test('another generation on the server is an answer, not an error', async () => {
  vi.stubGlobal('fetch', respond(409, { status: 'other-epoch', epoch: 'e1' }));
  expect(await saveDoc({})).toEqual({ status: 'other-epoch', epoch: 'e1' });
});

test('other failures carry the server\'s message', async () => {
  vi.stubGlobal('fetch', respond(503, { error: 'The server is busy. Try again in a moment.' }));
  const error = await saveDoc({}).catch((e) => e);
  expect(error).toBeInstanceOf(ServerError);
  expect(error).toMatchObject({ status: 503, message: 'The server is busy. Try again in a moment.' });
});

test('saves send the copy as JSON with a PUT', async () => {
  const fetch = respond(200, { status: 'saved' });
  vi.stubGlobal('fetch', fetch);
  await saveDoc({ app: 'kaizen-sync' });
  expect(fetch).toHaveBeenCalledWith('/api/sync', expect.objectContaining({ method: 'PUT', body: '{"app":"kaizen-sync"}' }));
});
