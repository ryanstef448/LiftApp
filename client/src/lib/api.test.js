import { describe, it, expect, vi } from 'vitest';
import { apiJson } from './api';

const SERVER_DOWN = /Can't reach the Lift Off server/;

const response = (status, body) => ({
  ok: status < 400,
  status,
  json: body === undefined ? () => Promise.reject(new SyntaxError('no body')) : () => Promise.resolve(body),
});

describe('apiJson', () => {
  it('returns parsed JSON on success and null for 204', async () => {
    expect(await apiJson(vi.fn().mockResolvedValue(response(200, { a: 1 })), '/x')).toEqual({ a: 1 });
    expect(await apiJson(vi.fn().mockResolvedValue(response(204)), '/x')).toBeNull();
  });

  it("surfaces the server's own error message", async () => {
    const f = vi.fn().mockResolvedValue(response(400, { error: 'calories must be a number of 0 or more' }));
    await expect(apiJson(f, '/x')).rejects.toThrow('calories must be a number of 0 or more');
  });

  it('explains when the backend is not running (dev proxy answers 500 with no JSON)', async () => {
    await expect(apiJson(vi.fn().mockResolvedValue(response(500)), '/x')).rejects.toThrow(SERVER_DOWN);
    await expect(apiJson(vi.fn().mockResolvedValue(response(502)), '/x')).rejects.toThrow(SERVER_DOWN);
  });

  it('explains when the request cannot be sent at all', async () => {
    await expect(apiJson(vi.fn().mockRejectedValue(new TypeError('Failed to fetch')), '/x')).rejects.toThrow(
      SERVER_DOWN,
    );
  });
});
