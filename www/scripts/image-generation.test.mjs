import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import test from 'node:test';
import { buildGenerationBody, extractGeneratedImage, parseGenerationInput } from '../server/lib/image-generation.ts';

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const valid = () => ({ requestId: '123e4567-e89b-42d3-a456-426614174000', prompt: '原始提示词\n\n追加设置', image: png, mimeType: 'image/png', aspectRatio: '3:4', resolution: '1K' });

test('preserves the full original prompt and supported image parameters', () => {
  const value = parseGenerationInput(valid());
  const body = buildGenerationBody(value);
  assert.equal(body.contents[0].parts[0].text, valid().prompt);
  assert.deepEqual(body.generationConfig.imageConfig, { aspectRatio: '3:4', imageSize: '1K' });
  assert.equal(body.contents[0].parts[1].inlineData.data, png);
});

test('rejects missing fields, malformed base64, disallowed mime and unsupported ratio', () => {
  for (const patch of [{ prompt: '' }, { prompt: 'a'.repeat(50001) }, { image: 'garbage' }, { image: '' }, { mimeType: 'image/svg+xml' }, { aspectRatio: '5:7' }, { resolution: '4K' }, { requestId: '../x' }])
    assert.throws(() => parseGenerationInput({ ...valid(), ...patch }));
  assert.throws(() => parseGenerationInput(null));
});

test('rejects oversized input before decoding', () => {
  assert.throws(() => parseGenerationInput({ ...valid(), image: Buffer.alloc(3 * 1024 * 1024 + 1).toString('base64') }));
});

test('extracts only final image output and skips thought images', () => {
  const result = extractGeneratedImage({ candidates: [{ content: { parts: [
    { thought: true, inlineData: { data: 'thought', mimeType: 'image/png' } },
    { text: 'Here is your result' },
    { inlineData: { data: png, mimeType: 'image/png' } },
  ] } }] });
  assert.equal(result.data, png);
});

test('reports blocked and empty results without treating text as success', () => {
  assert.throws(() => extractGeneratedImage({ promptFeedback: { blockReason: 'SAFETY' } }), /无法/);
  assert.throws(() => extractGeneratedImage({ candidates: [{ finishReason: 'IMAGE_SAFETY' }] }), /无法/);
  assert.throws(() => extractGeneratedImage({ candidates: [{ content: { parts: [{ text: 'No image' }] } }] }), /图片/);
});
