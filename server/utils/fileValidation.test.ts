import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { hasValidImageSignature } from './fileValidation';

test('hasValidImageSignature accepts real JPEG, PNG, and WebP headers and rejects spoofed files', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pzm-sig-'));
  try {
    const jpgPath = path.join(dir, 'ok.jpg');
    fs.writeFileSync(jpgPath, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]));
    assert.equal(hasValidImageSignature(jpgPath), true);

    const pngPath = path.join(dir, 'ok.png');
    fs.writeFileSync(
      pngPath,
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00])
    );
    assert.equal(hasValidImageSignature(pngPath), true);

    const webpPath = path.join(dir, 'ok.webp');
    fs.writeFileSync(webpPath, Buffer.from('RIFF\x24\x00\x00\x00WEBPVP8 '));
    assert.equal(hasValidImageSignature(webpPath), true);

    const spoofPath = path.join(dir, 'fake.png');
    fs.writeFileSync(spoofPath, '<script>alert(1)</script>');
    assert.equal(hasValidImageSignature(spoofPath), false);

    const tinyPath = path.join(dir, 'tiny.jpg');
    fs.writeFileSync(tinyPath, Buffer.from([0xff, 0xd8]));
    assert.equal(hasValidImageSignature(tinyPath), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
