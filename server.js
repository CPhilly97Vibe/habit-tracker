const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const { URL } = require('node:url');
const { HabitStore } = require('./lib/habit-store');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '127.0.0.1';
const defaultPublicDir = path.join(__dirname, 'public');
const dataFile = path.join(__dirname, 'data', 'habits.json');
const defaultStore = new HabitStore(dataFile);

const MIME_TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(payload));
}

async function parseJsonBody(request) {
  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  if (chunks.length === 0) {
    return {};
  }

  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}

async function serveStatic(publicDir, requestPath, response) {
  const normalizedPath = requestPath === '/' ? '/index.html' : requestPath;
  const targetPath = path.normalize(path.join(publicDir, normalizedPath));
  const allowedPrefix = `${publicDir}${path.sep}`;

  if (targetPath !== publicDir && !targetPath.startsWith(allowedPrefix)) {
    sendJson(response, 403, { error: 'Forbidden' });
    return;
  }

  try {
    const content = await fs.readFile(targetPath);
    const extension = path.extname(targetPath);
    response.writeHead(200, {
      'Content-Type': MIME_TYPES[extension] || 'application/octet-stream',
    });
    response.end(content);
  } catch {
    sendJson(response, 404, { error: 'Not found' });
  }
}

async function handleApi(store, request, response, pathname) {
  try {
    if (request.method === 'GET' && pathname === '/api/habits') {
      const habits = await store.listHabits();
      sendJson(response, 200, { habits });
      return;
    }

    if (request.method === 'POST' && pathname === '/api/habits') {
      const body = await parseJsonBody(request);
      const habit = await store.addHabit(body.name);
      sendJson(response, 201, { habit });
      return;
    }

    const match = pathname.match(/^\/api\/habits\/([^/]+)\/toggle-today$/);
    if (request.method === 'POST' && match) {
      const habit = await store.toggleToday(decodeURIComponent(match[1]));
      sendJson(response, 200, { habit });
      return;
    }

    sendJson(response, 404, { error: 'Not found' });
  } catch (error) {
    const statusCode = error instanceof SyntaxError ? 400 : error.message === 'Habit not found.' ? 404 : 400;
    sendJson(response, statusCode, { error: error.message || 'Request failed' });
  }
}

function createRequestHandler(options = {}) {
  const store = options.store || defaultStore;
  const publicDir = options.publicDir || defaultPublicDir;

  return async (request, response) => {
    const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);

    if (url.pathname.startsWith('/api/')) {
      await handleApi(store, request, response, url.pathname);
      return;
    }

    await serveStatic(publicDir, url.pathname, response);
  };
}

function createServer(options = {}) {
  return http.createServer(createRequestHandler(options));
}

if (require.main === module) {
  const server = createServer();

  server.on('error', (error) => {
    console.error(`Failed to start Habit Tracker on http://${HOST}:${PORT}`);
    console.error(error.message);
    process.exit(1);
  });

  server.listen(PORT, HOST, () => {
    console.log(`Habit Tracker running at http://${HOST}:${PORT}`);
  });
}

module.exports = {
  createRequestHandler,
  createServer,
};
