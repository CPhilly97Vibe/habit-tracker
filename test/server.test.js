const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { Readable, Writable } = require('node:stream');
const { HabitStore } = require('../lib/habit-store');
const { createRequestHandler } = require('../server');

function createMockRequest({ method, url, body }) {
  const stream = Readable.from(body ? [Buffer.from(body)] : []);
  stream.method = method;
  stream.url = url;
  stream.headers = { host: 'localhost:3000' };
  return stream;
}

function createMockResponse() {
  const chunks = [];

  const response = new Writable({
    write(chunk, encoding, callback) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
      callback();
    },
  });

  response.statusCode = 200;
  response.headers = {};
  response.writeHead = (statusCode, headers) => {
    response.statusCode = statusCode;
    response.headers = headers;
    return response;
  };
  response.end = (chunk) => {
    if (chunk) {
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    }

    response.body = Buffer.concat(chunks).toString('utf8');
    response.emit('finish');
  };

  return response;
}

test('server serves the habit API and static page', async () => {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'habit-server-'));
  const dataFile = path.join(tempDir, 'habits.json');
  const store = new HabitStore(dataFile);
  const handler = createRequestHandler({ store });

  const homeRequest = createMockRequest({ method: 'GET', url: '/' });
  const homeResponse = createMockResponse();
  await handler(homeRequest, homeResponse);
  assert.equal(homeResponse.statusCode, 200);
  assert.match(homeResponse.body, /Local Habit Tracker/);

  const createRequest = createMockRequest({
    method: 'POST',
    url: '/api/habits',
    body: JSON.stringify({ name: 'Stretch' }),
  });
  const createResponse = createMockResponse();
  await handler(createRequest, createResponse);
  assert.equal(createResponse.statusCode, 201);
  const createdPayload = JSON.parse(createResponse.body);
  assert.equal(createdPayload.habit.name, 'Stretch');

  const toggleRequest = createMockRequest({
    method: 'POST',
    url: `/api/habits/${createdPayload.habit.id}/toggle-today`,
  });
  const toggleResponse = createMockResponse();
  await handler(toggleRequest, toggleResponse);
  assert.equal(toggleResponse.statusCode, 200);
  const toggledPayload = JSON.parse(toggleResponse.body);
  assert.equal(toggledPayload.habit.completedToday, true);

  const listRequest = createMockRequest({ method: 'GET', url: '/api/habits' });
  const listResponse = createMockResponse();
  await handler(listRequest, listResponse);
  assert.equal(listResponse.statusCode, 200);
  const listPayload = JSON.parse(listResponse.body);
  assert.equal(listPayload.habits.length, 1);
  assert.equal(listPayload.habits[0].streak, 1);
});
