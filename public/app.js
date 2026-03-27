const habitForm = document.querySelector('#habit-form');
const habitNameInput = document.querySelector('#habit-name');
const formMessage = document.querySelector('#form-message');
const habitList = document.querySelector('#habit-list');
const emptyState = document.querySelector('#empty-state');
const habitCount = document.querySelector('#habit-count');

let habits = [];

function setFormMessage(message, isError = false) {
  formMessage.textContent = message;
  formMessage.classList.toggle('is-error', isError);
}

function renderHabits() {
  habitList.innerHTML = '';
  emptyState.hidden = habits.length > 0;
  habitCount.textContent = habits.length === 1 ? '1 habit' : `${habits.length} habits`;

  for (const habit of habits) {
    const item = document.createElement('li');
    item.className = 'habit-card';

    const buttonLabel = habit.completedToday ? 'Completed today' : 'Mark today';
    item.innerHTML = `
      <div class="habit-main">
        <p class="habit-name"></p>
        <p class="habit-subtitle"></p>
      </div>
      <div class="habit-actions">
        <span class="streak-pill">${habit.streak} day streak</span>
        <button class="toggle-button ${habit.completedToday ? 'is-complete' : ''}" data-id="${habit.id}">
          ${buttonLabel}
        </button>
      </div>
    `;

    item.querySelector('.habit-name').textContent = habit.name;
    item.querySelector('.habit-subtitle').textContent = habit.completedToday
      ? 'Checked off for today.'
      : 'Not completed yet today.';
    habitList.appendChild(item);
  }
}

async function loadHabits() {
  const response = await fetch('/api/habits');

  if (!response.ok) {
    throw new Error('Failed to load habits.');
  }

  const data = await response.json();
  habits = data.habits;
  renderHabits();
}

async function createHabit(name) {
  const response = await fetch('/api/habits', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  });
  const data = await response.json();

  if (!response.ok) {
    throw new Error(data.error || 'Failed to add habit.');
  }

  habits = [...habits, data.habit];
  renderHabits();
}

async function toggleHabit(id, button) {
  button.disabled = true;

  try {
    const response = await fetch(`/api/habits/${encodeURIComponent(id)}/toggle-today`, {
      method: 'POST',
    });
    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Failed to update habit.');
    }

    habits = habits.map((habit) => (habit.id === id ? data.habit : habit));
    renderHabits();
  } finally {
    button.disabled = false;
  }
}

habitForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const name = habitNameInput.value.trim();

  if (!name) {
    setFormMessage('Enter a habit name first.', true);
    return;
  }

  const submitButton = habitForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  try {
    await createHabit(name);
    habitForm.reset();
    setFormMessage(`Added "${name}".`);
    habitNameInput.focus();
  } catch (error) {
    setFormMessage(error.message, true);
  } finally {
    submitButton.disabled = false;
  }
});

habitList.addEventListener('click', async (event) => {
  const button = event.target.closest('.toggle-button');

  if (!button) {
    return;
  }

  try {
    await toggleHabit(button.dataset.id, button);
  } catch (error) {
    setFormMessage(error.message, true);
  }
});

loadHabits().catch((error) => {
  setFormMessage(error.message, true);
});
