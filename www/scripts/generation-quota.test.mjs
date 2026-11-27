import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { randomUUID } from 'node:crypto';
import { createConnection } from 'node:net';
import process from 'node:process';
import test from 'node:test';
import { reserveGenerationScript } from '../server/lib/image-generation.ts';

const redisUrl = process.env.REDIS_TEST_URL;
const integration = { skip: !redisUrl };

function command(parts) {
  const url = new URL(redisUrl);
  return new Promise((resolve, reject) => {
    const socket = createConnection({ host: url.hostname, port: Number(url.port || 6379) });
    let buffer = Buffer.alloc(0);
    socket.setTimeout(5000, () => socket.destroy(new Error('Redis test timeout')));
    socket.on('error', reject);
    socket.on('connect', () => {
      socket.write(`*${parts.length}\r\n${parts.map((part) => {
        const text = String(part);
        return `$${Buffer.byteLength(text)}\r\n${text}\r\n`;
      }).join('')}`);
    });
    socket.on('data', (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      const end = buffer.indexOf('\r\n');
      if (end < 0)
        return;
      const line = buffer.subarray(1, end).toString();
      const prefix = String.fromCharCode(buffer[0]);
      if (prefix === '$' && Number(line) >= 0 && buffer.length < end + 2 + Number(line) + 2)
        return;
      socket.end();
      if (prefix === '-')
        reject(new Error(line));
      else if (prefix === ':')
        resolve(Number(line));
      else if (prefix === '$')
        resolve(Number(line) < 0 ? null : buffer.subarray(end + 2, end + 2 + Number(line)).toString());
      else if (prefix === '_')
        resolve(null);
      else
        resolve(line);
    });
  });
}

function reserve(prefix, user, request, userLimit = 5, globalLimit = 100) {
  return command(['EVAL', reserveGenerationScript, 4, `${prefix}:request:${user}:${request}`, `${prefix}:busy:${user}`, `${prefix}:user:${user}`, `${prefix}:global`, userLimit, globalLimit]);
}

test('concurrent requests reserve only one generation per user', integration, async () => {
  const prefix = `test:generation:${randomUUID()}`;
  const results = await Promise.all(Array.from({ length: 12 }, (_, i) => reserve(prefix, 'a', String(i))));
  assert.equal(results.filter(value => value === 'ok').length, 1);
  assert.equal(await command(['GET', `${prefix}:global`]), '1');
});

test('replayed requests and exhausted user/global caps never reserve again', integration, async () => {
  const prefix = `test:generation:${randomUUID()}`;
  assert.equal(await reserve(prefix, 'a', 'first', 1, 2), 'ok');
  assert.equal(await reserve(prefix, 'a', 'first', 1, 2), 'duplicate');
  await command(['DEL', `${prefix}:busy:a`]);
  assert.equal(await reserve(prefix, 'a', 'second', 1, 2), 'user_limit');
  assert.equal(await reserve(prefix, 'b', 'first', 1, 2), 'ok');
  assert.equal(await reserve(prefix, 'c', 'first', 1, 2), 'global_limit');
  assert.equal(await command(['GET', `${prefix}:global`]), '2');
});
