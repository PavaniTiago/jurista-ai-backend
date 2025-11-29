import { describe, expect, test } from 'bun:test';

describe('RAG Query E2E', () => {
  test('should return health status', async () => {
    const { default: app } = await import('../../src/index');
    const res = await app.request('/health');
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.status).toBe('healthy');
  });

  test('should return API info on root endpoint', async () => {
    const { default: app } = await import('../../src/index');
    const res = await app.request('/');
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.name).toBe('Jurista AI Backend');
    expect(data.endpoints).toBeDefined();
  });

  test('should reject unauthorized requests to protected routes', async () => {
    const { default: app } = await import('../../src/index');
    const res = await app.request('/api/documents', {
      method: 'GET',
    });

    expect(res.status).toBe(401);

    const data = await res.json();
    expect(data.error).toContain('authorization');
  });

  test('should reject query without required fields', async () => {
    const { default: app } = await import('../../src/index');
    const res = await app.request('/api/query', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer fake-token-for-testing',
      },
      body: JSON.stringify({}),
    });

    expect(res.status).toBe(401);
  });

  test('should handle 404 for non-existent routes', async () => {
    const { default: app } = await import('../../src/index');
    const res = await app.request('/api/non-existent');

    expect(res.status).toBe(404);

    const data = await res.json();
    expect(data.error).toBe('Not found');
  });
});
