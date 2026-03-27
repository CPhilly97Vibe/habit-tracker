const fs = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');

const DEFAULT_DATA = { habits: [] };

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function normalizeHabit(habit) {
  return {
    id: String(habit.id),
    name: String(habit.name),
    createdAt: String(habit.createdAt),
    completions: Array.isArray(habit.completions)
      ? [...new Set(habit.completions.map(String))].sort()
      : [],
  };
}

function calculateStreak(completions, referenceDate = todayKey()) {
  const completionSet = new Set(completions);
  const cursor = new Date(`${referenceDate}T12:00:00Z`);
  let streak = 0;

  while (completionSet.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return streak;
}

function serializeHabit(habit, referenceDate = todayKey()) {
  const normalized = normalizeHabit(habit);

  return {
    ...normalized,
    streak: calculateStreak(normalized.completions, referenceDate),
    completedToday: normalized.completions.includes(referenceDate),
  };
}

class HabitStore {
  constructor(filePath) {
    this.filePath = filePath;
  }

  async ensureFile() {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true });

    try {
      await fs.access(this.filePath);
    } catch {
      await fs.writeFile(this.filePath, JSON.stringify(DEFAULT_DATA, null, 2));
    }
  }

  async readData() {
    await this.ensureFile();
    const raw = await fs.readFile(this.filePath, 'utf8');

    try {
      const parsed = JSON.parse(raw);
      return {
        habits: Array.isArray(parsed.habits)
          ? parsed.habits.map(normalizeHabit)
          : [],
      };
    } catch {
      return { ...DEFAULT_DATA };
    }
  }

  async writeData(data) {
    await this.ensureFile();
    await fs.writeFile(this.filePath, JSON.stringify(data, null, 2) + '\n');
  }

  async listHabits(referenceDate = todayKey()) {
    const data = await this.readData();
    return data.habits.map((habit) => serializeHabit(habit, referenceDate));
  }

  async addHabit(name) {
    const trimmedName = String(name || '').trim();

    if (!trimmedName) {
      throw new Error('Habit name is required.');
    }

    const data = await this.readData();
    const habit = {
      id: crypto.randomUUID(),
      name: trimmedName,
      createdAt: new Date().toISOString(),
      completions: [],
    };

    data.habits.push(habit);
    await this.writeData(data);
    return serializeHabit(habit);
  }

  async toggleToday(id, referenceDate = todayKey()) {
    const data = await this.readData();
    const habit = data.habits.find((item) => item.id === String(id));

    if (!habit) {
      throw new Error('Habit not found.');
    }

    const hasToday = habit.completions.includes(referenceDate);
    habit.completions = hasToday
      ? habit.completions.filter((date) => date !== referenceDate)
      : [...habit.completions, referenceDate].sort();

    await this.writeData(data);
    return serializeHabit(habit, referenceDate);
  }
}

module.exports = {
  HabitStore,
  calculateStreak,
  serializeHabit,
  todayKey,
};
