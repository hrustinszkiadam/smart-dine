import { randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import { io, type Socket } from 'socket.io-client';

const baseUrl = process.env.E2E_BASE_URL ?? 'http://localhost:4000';
// The API only accepts its own site as origin, which in local work is not the API's address.
const origin = new URL(process.env.APP_URL ?? baseUrl).origin;
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const holdSeconds = Number(process.env.HOLD_SECONDS ?? 330);
const timeoutMs = 30_000;
const room = randomUUID();

interface Echo {
  message: string;
  instanceId: string;
}

function connect(name: string) {
  const socket = io(new URL('/experiments', baseUrl).href, {
    path: '/api/socket.io',
    transports: ['websocket'],
    forceNew: true,
    extraHeaders: {
      origin,
      ...(bypassSecret && { 'x-vercel-protection-bypass': bypassSecret }),
    },
  });
  const client = { name, socket, disconnects: 0 };
  socket.on('disconnect', (reason) => {
    client.disconnects += 1;
    console.log(`${name} disconnected: ${reason}`);
  });
  socket.on('connect_error', (error) => {
    console.log(`${name} could not connect: ${error.message}`);
  });
  return client;
}

async function join({ name, socket }: ReturnType<typeof connect>) {
  const { instanceId } = await socket
    .timeout(timeoutMs)
    .emitWithAck('join', { room });
  console.log(`${name} joined on instance ${instanceId}`);
}

function receive(socket: Socket, message: string) {
  return new Promise<Echo>((resolve, reject) => {
    const listener = (echo: Echo) => {
      if (echo.message !== message) return;
      clearTimeout(timer);
      socket.off('echo', listener);
      resolve(echo);
    };
    const timer = setTimeout(() => {
      socket.off('echo', listener);
      reject(new Error(`No echo of "${message}" within ${timeoutMs} ms`));
    }, timeoutMs);
    socket.on('echo', listener);
  });
}

const first = connect('first');
const second = connect('second');

async function exchange(label: string) {
  await Promise.all([join(first), join(second)]);
  for (const [sender, receiver] of [
    [first, second],
    [second, first],
  ] as const) {
    const message = `${label} from ${sender.name}`;
    const received = receive(receiver.socket, message);
    sender.socket.emit('echo', { room, message });
    const { instanceId } = await received;
    console.log(
      `${receiver.name} received "${message}" via instance ${instanceId}`,
    );
  }
}

try {
  await exchange('before the wait');

  console.log(`Staying connected for ${holdSeconds} seconds`);
  await sleep(holdSeconds * 1000);

  for (const { name, socket, disconnects } of [first, second]) {
    if (disconnects > 0) continue;
    console.log(`${name} was not dropped by the server, closing its transport`);
    socket.io.engine.close();
  }

  await exchange('after the wait');
  console.log('PASS: both clients reconnected and exchanged messages again');
} finally {
  first.socket.disconnect();
  second.socket.disconnect();
}
