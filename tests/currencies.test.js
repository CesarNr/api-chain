const request = require('supertest');
const { app, currenciesReady } = require('../server');

describe('GET /currencies', () => {

  describe('Integration (live upstream)', () => {

    beforeAll(async () => {
      await currenciesReady;
    });

    it("returns the full enriched catalog when no filter is given", async () => {
      const res = await request(app)
        .get("/currencies");

      expect(res.status).toBe(200);

      // Form: non-empty array with consistent metadata
      expect(Array.isArray(res.body.currencies)).toBe(true);
      expect(res.body.currencies.length).toBeGreaterThan(0);
      expect(res.body.count).toBe(res.body.currencies.length);

      // Structure: every entry fulfills the enriched contract
      for (const c of res.body.currencies) {
        expect(c).toHaveProperty("iso_code");
        expect(c).toHaveProperty("name");
      }

      // Content: spot-check known currencies
      const codes = res.body.currencies.map((c) => c.iso_code);
      expect(codes).toContain("USD");
      expect(codes).toContain("EUR");
    });

    it.each([
      ['Colombian pesos', 'COP'],
      ['American Dollar', 'USD'],
      ['Euro', 'EUR'],
    ])('finds %s when searching its ISO code %s', async ( currencyLabel, currencyCode ) => {
        const res = await request(app)
          .get('/currencies')
          .query({ search: currencyCode });

        expect(res.status).toBe(200);
        expect(res.body.currencies.length).toBeGreaterThan(0);

        const needle = currencyCode.toLowerCase();
        const isRelated = (c) =>
          c.iso_code.toLowerCase().includes(needle) ||
            c.name.toLowerCase().includes(needle);

        expect(res.body.count).toBe(res.body.currencies.length);

      })

    it("matches search terms case-insensitively", async () => {
      const res = await request(app)
        .get("/currencies")
        .query({ search: "eUrO" });

      expect(res.status).toBe(200);
      expect(res.body.currencies.some((c) => c.iso_code === "EUR")).toBe(true);
    });

    it("accepts a search at the 30-character limit", async () => {
      const res = await request(app)
        .get("/currencies")
        .query({ search: "e".repeat(30) });

      expect(res.status).toBe(200);
      expect(res.body.count).toBe(0);
    });
  });

  describe('Input validation', () => {

    it('returns 400 for HTTP parameter polution', async () => {
      const res = await request(app)
        .get('/currencies')
        .query({ search: ['USD', 'COP' ]});

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain("must be a single value");
    });

    it.each([
      ['double quotes', '""'],
      ['question mark', '?'],
      ['slash', '/'],
      ['asterisk', '*'],
      ['percent sign', '%'],
    ])('rejects %s (%j) in search', async ( _label, badValue ) => {
        const res = await request(app)
          .get('/currencies')
          .query({ search: badValue });

        expect(res.statusCode).toBe(400);
        expect(res.body.error).toContain(badValue);
      });

    it('rejects an empty search string with 400', async () => {
      const res = await request(app)
        .get('/currencies')
        .query({ search: '' });

      expect(res.statusCode).toBe(400);
      expect(res.body.error).toContain("Parameter 'search' cannot be empty");
    });

    it("rejects a whitespace-only search with 400", async () => {
      const res = await request(app)
        .get("/currencies")
        .query({ search: "   " });

      expect(res.status).toBe(400);
      expect(res.body.error).toContain("Parameter 'search' cannot be empty");
    });

    it("rejects a search longer than 30 characters with 400", async () => {
      const res = await request(app)
        .get("/currencies")
        .query({ search: "a".repeat(31) });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/Invalid input/);
    });
  });
})
