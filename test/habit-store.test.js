const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { HabitStore, calculateStreak, serializeHabit } = require('../lib/habit-store');

test('calculateStreak counts only consecutive days ending at the reference date', () => {
  assert.equal(calculateStreak(['2026-03-24', '2026-03-25', '2026-03-26'], '2026-03-26'), 3);
  assert.equal(calculateStreak(['2026-03-20', '2026-03-22', '2026-03-26'], '2026-03-26'), 1);
  assert.equal(calculateStreak(['2026-03-24', '2026-03-25'], '2026-03-26'), 0);
});

test('serializeHabit exposes streak and completedToday fields', () => {
  const habit = serializeHabit({
    id: 'habit-1',
    name: 'Walk',
    createdAt: '2026-03-20T12:00:00.000Z',
    completions: ['2026-03-25', '2026-03-26'],
  }, '2026-03-26');

  assert.equal(habit.streak, 2);
  assert.equal(habit.completedToday, true);
});

test('HabitStore adds habits and toggles today in a persisted JSON file', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'habit-store-'));
  const store = new HabitStore(path.join(tempDir, 'habits.json'));

  const created = await store.addHabit('Read');
  assert.equal(created.name, 'Read');
  assert.equal(created.completedToday, false);

  const toggledOn = await store.toggleToday(created.id, '2026-03-26');
  assert.equal(toggledOn.completedToday, true);
  assert.equal(toggledOn.streak, 1);

  const toggledOff = await store.toggleToday(created.id, '2026-03-26');
  assert.equal(toggledOff.completedToday, false);
  assert.equal(toggledOff.streak, 0);

  const stored = JSON.parse(await fs.readFile(path.join(tempDir, 'habits.json'), 'utf8'));
  assert.equal(stored.habits.length, 1);
  assert.deepEqual(stored.habits[0].completions, []);
});
