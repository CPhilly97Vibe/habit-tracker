# Habit Tracker

Small local web habit tracker built with a tiny Node.js server, plain HTML/CSS/JS, and a JSON data file.

## Features

- Add habits
- Mark today's completion
- See a simple current streak count for each habit
- Persist everything locally in `data/habits.json`
- Run with the Node.js runtime already installed on macOS

## Run locally

1. Confirm Node.js is installed.
2. Start the app:

```bash
npm start
```

3. Open `http://localhost:3000` in your browser.

## Run tests

```bash
npm test
```

## Notes

- Data is stored locally in `data/habits.json`.
- The app uses no external runtime dependencies.
