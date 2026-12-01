const request = require('supertest');
const app = require('./index');

// Runs against an in-memory database (LIFTAPP_DB=:memory:, see jest.setup.js).
const DATE = '2026-11-30';

async function newUser(name) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username: `${name}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, password: 'pw' });
  expect(res.statusCode).toBe(201);
  return res.body.user.id;
}

const as = (userId) => ({
  get: (url) => request(app).get(url).set('x-user-id', String(userId)),
  post: (url, body) => request(app).post(url).set('x-user-id', String(userId)).send(body),
  put: (url, body) => request(app).put(url).set('x-user-id', String(userId)).send(body),
  del: (url) => request(app).delete(url).set('x-user-id', String(userId)),
});

const custom = (over = {}) => ({
  date: DATE, name: 'Protein shake', calories: 250, protein: 40, carbs: 10, fat: 5, servings: 1, logged_at: '08:30',
  ...over,
});

describe('daily log entries', () => {
  let alice;
  let bob;
  let food;

  beforeAll(async () => {
    alice = as(await newUser('alice'));
    bob = as(await newUser('bob'));
    food = (await alice.post('/api/foods', {
      name: 'Rice', calories: 200, protein: 4, carbs: 44, fat: 0.5, serving_unit: '1 cup',
    })).body;
  });

  it('logs a custom entry with its time and per-serving values', async () => {
    const res = await alice.post('/api/logs', custom({ servings: 2 }));
    expect(res.statusCode).toBe(201);
    expect(res.body).toMatchObject({
      date: DATE, name: 'Protein shake', servings: 2, logged_at: '08:30',
      calories: 500, protein: 80, carbs: 20, fat: 10,
      cal_per_serving: 250, protein_per_serving: 40, carbs_per_serving: 10, fat_per_serving: 5,
    });
  });

  it('logs a saved food scaled by servings', async () => {
    const res = await alice.post('/api/logs', { date: DATE, food_id: food.id, servings: 1.5, logged_at: '12:15' });
    expect(res.statusCode).toBe(201);
    expect(res.body).toMatchObject({ name: 'Rice', food_id: food.id, calories: 300, protein: 6, carbs: 66, fat: 0.8 });
  });

  it('returns entries ordered by time of day, with totals', async () => {
    await alice.post('/api/logs', custom({ name: 'Late snack', logged_at: '21:45' }));
    await alice.post('/api/logs', custom({ name: 'Early coffee', calories: 5, protein: 0, carbs: 1, fat: 0, logged_at: '06:05' }));
    const res = await alice.get(`/api/logs?date=${DATE}`);
    expect(res.statusCode).toBe(200);
    const times = res.body.entries.map((e) => e.logged_at);
    expect(times).toEqual([...times].sort());
    expect(res.body.entries[0].name).toBe('Early coffee');
    const sum = res.body.entries.reduce((s, e) => s + e.calories, 0);
    expect(res.body.totals.totalCalories).toBeCloseTo(sum, 1);
  });

  it('requires a date when reading a day', async () => {
    expect((await alice.get('/api/logs')).statusCode).toBe(400);
    expect((await alice.get('/api/logs?date=30-11-2026')).statusCode).toBe(400);
  });

  it('defaults the time to now when none is sent', async () => {
    const res = await alice.post('/api/logs', custom({ logged_at: undefined }));
    expect(res.statusCode).toBe(201);
    expect(res.body.logged_at).toMatch(/^\d{2}:\d{2}$/);
  });

  it('edits servings by rescaling from per-serving values, and edits the time', async () => {
    const created = (await alice.post('/api/logs', { date: DATE, food_id: food.id, servings: 1, logged_at: '13:00' })).body;
    const res = await alice.put(`/api/logs/${created.id}`, { servings: 2.5, logged_at: '13:30' });
    expect(res.statusCode).toBe(200);
    expect(res.body).toMatchObject({ servings: 2.5, logged_at: '13:30', calories: 500, protein: 10, carbs: 110, fat: 1.3 });
  });

  it('keeps an entry\'s numbers when its saved food changes later', async () => {
    const created = (await alice.post('/api/logs', { date: DATE, food_id: food.id, servings: 1, logged_at: '14:00' })).body;
    await alice.put(`/api/foods/${food.id}`, { calories: 999 });
    const res = await alice.put(`/api/logs/${created.id}`, { servings: 2 });
    expect(res.body.calories).toBe(400);
    await alice.put(`/api/foods/${food.id}`, { calories: 200 });
  });

  it.each([
    ['blank name', { name: '   ' }],
    ['negative calories', { calories: -5 }],
    ['non-numeric protein', { protein: 'abc' }],
    ['missing fat', { fat: undefined }],
    ['zero servings', { servings: 0 }],
    ['bad time', { logged_at: '25:00' }],
    ['bad date', { date: '2026/11/30' }],
  ])('rejects a custom entry with %s', async (_label, over) => {
    const res = await alice.post('/api/logs', custom(over));
    expect(res.statusCode).toBe(400);
    expect(res.body.error).toEqual(expect.any(String));
  });

  it('rejects invalid edits', async () => {
    const created = (await alice.post('/api/logs', custom())).body;
    expect((await alice.put(`/api/logs/${created.id}`, { servings: -1 })).statusCode).toBe(400);
    expect((await alice.put(`/api/logs/${created.id}`, { logged_at: '9am' })).statusCode).toBe(400);
    expect((await alice.put(`/api/logs/${created.id}`, { name: '' })).statusCode).toBe(400);
  });

  it('isolates users: no reading, editing, deleting or logging from someone else\'s data', async () => {
    const created = (await alice.post('/api/logs', custom({ name: 'Alice only' }))).body;
    const bobDay = await bob.get(`/api/logs?date=${DATE}`);
    expect(bobDay.body.entries.some((e) => e.id === created.id)).toBe(false);
    expect((await bob.put(`/api/logs/${created.id}`, { servings: 3 })).statusCode).toBe(404);
    expect((await bob.del(`/api/logs/${created.id}`)).statusCode).toBe(404);
    expect((await bob.post('/api/logs', { date: DATE, food_id: food.id, servings: 1 })).statusCode).toBe(404);
    const stillThere = await alice.get(`/api/logs?date=${DATE}`);
    expect(stillThere.body.entries.find((e) => e.id === created.id).servings).toBe(1);
  });

  it('deletes your own entry', async () => {
    const created = (await alice.post('/api/logs', custom())).body;
    expect((await alice.del(`/api/logs/${created.id}`)).statusCode).toBe(204);
    expect((await alice.del(`/api/logs/${created.id}`)).statusCode).toBe(404);
  });
});

describe('saved foods', () => {
  let alice;
  let bob;

  beforeAll(async () => {
    alice = as(await newUser('alice'));
    bob = as(await newUser('bob'));
  });

  it.each([
    ['blank name', { name: '' }],
    ['negative fat', { fat: -1 }],
    ['non-numeric calories', { calories: 'lots' }],
  ])('rejects a food with %s', async (_label, over) => {
    const res = await alice.post('/api/foods', { name: 'Oats', calories: 150, protein: 5, carbs: 27, fat: 2.5, ...over });
    expect(res.statusCode).toBe(400);
  });

  it('rejects invalid food edits', async () => {
    const f = (await alice.post('/api/foods', { name: 'Oats', calories: 150, protein: 5, carbs: 27, fat: 2.5 })).body;
    expect((await alice.put(`/api/foods/${f.id}`, { protein: -3 })).statusCode).toBe(400);
  });

  it('keeps each user\'s foods private', async () => {
    const f = (await alice.post('/api/foods', { name: 'Secret oats', calories: 150, protein: 5, carbs: 27, fat: 2.5 })).body;
    expect((await bob.get(`/api/foods/${f.id}`)).statusCode).toBe(404);
    expect((await bob.put(`/api/foods/${f.id}`, { calories: 1 })).statusCode).toBe(404);
    expect((await bob.del(`/api/foods/${f.id}`)).statusCode).toBe(404);
    expect((await alice.get(`/api/foods/${f.id}`)).body.calories).toBe(150);
  });
});

describe('existing data', () => {
  it('seeded test-account entries have a time of day', async () => {
    const today = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const local = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    const res = await request(app).get(`/api/logs?date=${local}`).set('x-user-id', '1');
    expect(res.body.entries.length).toBeGreaterThan(0);
    for (const e of res.body.entries) expect(e.logged_at).toMatch(/^\d{2}:\d{2}$/);
  });
});
