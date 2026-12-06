const request = require('supertest');

describe('GET /currencies', () => {
  describe('startup fault injection', () => {
    beforeEach(() => {
      jest.resetModules();
      jest.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      jest.restoreAllMocks();
    });

    it.each([
      [
        'the upstream connection fails',
        () => jest.spyOn(global, 'fetch').mockRejectedValue(new Error('network down')),
      ],
      [
        'the upstream responds with an error status',
        () => jest.spyOn(global, 'fetch').mockResolvedValue({ ok: false, status: 500 }),
      ],
      [
        'the upstream responds with invalid JSON',
        () =>
          jest.spyOn(global, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => {
              throw new SyntaxError('Unexpected token');
            },
          }),
      ],
      [
        'the upstream responds with a payload that is not an array',
        () =>
          jest.spyOn(global, 'fetch').mockResolvedValue({
            ok: true,
            json: async () => ({ message: 'not a catalog' }),
          }),
      ],
    ])('returns 503 when %s at server startup', async (_scenario, installMock) => {
      installMock();

      const { app, currenciesReady } = require('../server');
      await currenciesReady;

      const res = await request(app).get('/currencies');

      expect(res.status).toBe(503);
      expect(res.body.error).toBe('Currency catalog not available');
    });
  });
});
