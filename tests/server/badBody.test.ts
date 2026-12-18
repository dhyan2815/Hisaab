/**
 * @jest-environment node
 */
// A JSON body of `null` is bad input like `{}` (no token: 401), never a 500 "server error".
import { POST } from '../../server/api/auth/google';

const post = (body: string) => POST(new Request('http://x/api/auth/google', { method: 'POST', body }));

test('POST /api/auth/google with a null body answers like an empty one, not 500', async () => {
  process.env.GOOGLE_WEB_CLIENT_ID = 'web-client.apps.googleusercontent.com';
  const error = jest.spyOn(console, 'error').mockImplementation(() => {});
  expect((await post('{}')).status).toBe(401);
  expect((await post('null')).status).toBe(401);
  expect(error).not.toHaveBeenCalled();
  error.mockRestore();
});
