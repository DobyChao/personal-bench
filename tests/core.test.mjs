import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { crc32, deflateSync } from 'node:zlib';
import {
  auditDirectoryForLeaks,
  readFileSafe,
  scanTextForPrivateLeaks,
  sha256,
  writeJsonAtomic,
} from '../scripts/lib/io.mjs';
import { cleanPngBuffer, cleanPngFile } from '../scripts/lib/png-clean.mjs';
import {
  buildCustomCommandSpec,
  parseClaudeStreamJson,
  parseCodexJsonl,
  runComboWithAdapter,
} from '../scripts/lib/adapters.mjs';
import { runRelayStages } from '../scripts/lib/relay.mjs';

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'latin1');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  const body = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(body) >>> 0, 0);
  return Buffer.concat([lenBuf, body, crcBuf]);
}

function makeMinimalPng({ width = 1, height = 1, extraChunks = [] } = {}) {
  const sig = Buffer.from('89504e470d0a1a0a', 'hex');
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // truecolor RGB
  const rawScanline = Buffer.from([0, 255, 0, 0]); // filter 0 + 1 red pixel
  const idat = deflateSync(rawScanline);
  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    ...extraChunks,
    makeChunk('IDAT', idat),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

test('io: readFileSafe blocks path traversal & reads normal UTF-8 with BOM stripped', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-io-'));
  try {
    fs.writeFileSync(path.join(root, 'hello.txt'), '\uFEFFhello world', 'utf-8');
    assert.equal(readFileSafe(root, 'hello.txt'), 'hello world');
    assert.throws(() => readFileSafe(root, '../outside.txt'), /越界/);
    assert.throws(() => readFileSafe(root, 'hello.txt', 4), /超过上限/);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('io: writeJsonAtomic writes cleanly without leaving .tmp files', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-atomic-'));
  try {
    const file = path.join(root, 'sub', 'data.json');
    writeJsonAtomic(file, { ok: true, count: 2 });
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf-8')), { ok: true, count: 2 });
    const leftover = fs.readdirSync(path.join(root, 'sub')).filter((n) => n.endsWith('.tmp'));
    assert.deepEqual(leftover, []);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('io: scanTextForPrivateLeaks detects withheld, home paths, local-workspace and private keys', () => {
  assert.deepEqual(scanTextForPrivateLeaks('{"topics":[{"id":"E01"}]}'), []);
  assert.ok(scanTextForPrivateLeaks('{"note":{"withheld":true}}').length > 0);
  assert.ok(scanTextForPrivateLeaks('path: C:\\Users\\Alice\\secret.txt').length > 0);
  assert.ok(scanTextForPrivateLeaks('path: /Users/alice/project').length > 0);
  assert.ok(scanTextForPrivateLeaks('local-workspace/releases/E01-S.json').length > 0);
  assert.ok(scanTextForPrivateLeaks('-----BEGIN OPENSSH PRIVATE KEY-----').length > 0);
});

test('io: auditDirectoryForLeaks catches .map sourcemaps and secret tokens', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-audit-'));
  try {
    fs.writeFileSync(path.join(root, 'index.html'), '<h1>Clean</h1>');
    assert.deepEqual(auditDirectoryForLeaks(root, { extraForbidden: ['SECRET_'] }).hits, []);

    fs.writeFileSync(path.join(root, 'app.js.map'), '{}');
    fs.writeFileSync(path.join(root, 'leak.json'), '{"v":"SECRET_TOKEN"}');
    const res = auditDirectoryForLeaks(root, { extraForbidden: ['SECRET_'] });
    assert.equal(res.hits.length, 2);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('png-clean: strips tEXt/eXIf metadata chunks while keeping valid PNG structure', () => {
  const secretText = Buffer.from('Comment\0C:\\Users\\Alice\\private-prompt', 'latin1');
  const dirty = makeMinimalPng({
    extraChunks: [makeChunk('tEXt', secretText), makeChunk('eXIf', Buffer.from('EXIFDATA'))],
  });
  assert.ok(dirty.includes('Alice'));

  const cleaned = cleanPngBuffer(dirty);
  assert.deepEqual(cleaned.strippedChunks, ['tEXt', 'eXIf']);
  assert.equal(cleaned.width, 1);
  assert.equal(cleaned.height, 1);
  assert.equal(cleaned.buffer.includes('Alice'), false);
  // Cleaned PNG must itself pass validation cleanly with zero stripped chunks
  const secondPass = cleanPngBuffer(cleaned.buffer);
  assert.deepEqual(secondPass.strippedChunks, []);

  // File helper strips in-place
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-png-'));
  try {
    const file = path.join(dir, 'shot.png');
    fs.writeFileSync(file, dirty);
    const res = cleanPngFile(file);
    assert.deepEqual(res.strippedChunks, ['tEXt', 'eXIf']);
    assert.equal(fs.readFileSync(file).includes('Alice'), false);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('png-clean: rejects invalid signature, corrupt CRC, APNG acTL and >16MP dimensions', () => {
  assert.throws(() => cleanPngBuffer(Buffer.from('not a png')), /文件头无效/);

  const valid = makeMinimalPng();
  const corrupt = Buffer.from(valid);
  corrupt[corrupt.length - 1] ^= 0xff; // break IEND CRC
  assert.throws(() => cleanPngBuffer(corrupt), /CRC32/);

  const apng = makeMinimalPng({ extraChunks: [makeChunk('acTL', Buffer.alloc(8))] });
  assert.throws(() => cleanPngBuffer(apng), /acTL/);

  const huge = makeMinimalPng({ width: 5000, height: 5000 });
  assert.throws(() => cleanPngBuffer(huge), /尺寸超出限制/);
});

test('adapters: parses Claude stream-json and Codex jsonl protocol events accurately', () => {
  const claudeOut = [
    JSON.stringify({ type: 'system', subtype: 'init', model: 'claude-sonnet-5-5', session_id: 'sid-1' }),
    JSON.stringify({
      type: 'assistant',
      message: { content: [{ type: 'tool_use', name: 'Write' }, { type: 'text', text: 'ok' }] },
    }),
    JSON.stringify({
      type: 'result',
      is_error: false,
      num_turns: 4,
      duration_ms: 12340,
      total_cost_usd: 0.042,
      result: 'done',
      session_id: 'sid-1',
    }),
  ].join('\n');
  const c = parseClaudeStreamJson(claudeOut);
  assert.equal(c.reportedModel, 'claude-sonnet-5-5');
  assert.equal(c.isError, false);
  assert.equal(c.numTurns, 4);
  assert.equal(c.toolCalls, 1);
  assert.equal(c.costUsd, 0.042);

  const codexFailOut = [
    JSON.stringify({ type: 'thread.started', thread_id: 'th-9', model: 'gpt-5.4-codex' }),
    JSON.stringify({ type: 'item.started', item: { type: 'command_execution' } }),
    JSON.stringify({ type: 'turn.failed', error: { message: 'quota exceeded' } }),
  ].join('\n');
  const x = parseCodexJsonl(codexFailOut);
  assert.equal(x.reportedModel, 'gpt-5.4-codex');
  assert.equal(x.failed, true);
  assert.equal(x.failureMessage, 'quota exceeded');
  assert.equal(x.toolCalls, 1);
});

test('adapters: custom adapter builds safe arg array and executes without shell', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-custom-'));
  try {
    fs.writeFileSync(path.join(root, 'PROMPT.md'), '# Test prompt', 'utf-8');
    assert.throws(
      () => buildCustomCommandSpec({ bin: 'relative.exe', args: [] }, root),
      /绝对路径/
    );
    assert.throws(
      () => buildCustomCommandSpec({ bin: process.execPath, args: ['-v'], model: '--inject' }, root),
      /model/
    );

    const out = await runComboWithAdapter({
      combo: {
        id: 'mock-node',
        combo: 'Mock Node',
        adapter: 'custom',
        bin: process.execPath,
        args: ['-e', "require('fs').writeFileSync('index.html', '<h1>Hi ' + process.argv[1] + '</h1>')", '{model}'],
        model: 'demo-model',
      },
      workDir: root,
      timeoutSec: 15,
      inheritEnv: true,
    });
    assert.equal(out.status, 'success');
    assert.equal(fs.readFileSync(path.join(root, 'index.html'), 'utf-8'), '<h1>Hi demo-model</h1>');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('relay: chains two stages with handoff SHA-256 and aborts if PROMPT.md is tampered', async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-relay-'));
  try {
    // 1. Happy path: 2 stages hand off index.html cleanly
    const runDir1 = path.join(root, 'ok');
    const workDir1 = path.join(runDir1, 'work');
    fs.mkdirSync(workDir1, { recursive: true });
    fs.writeFileSync(path.join(workDir1, 'PROMPT.md'), '# Original Prompt', 'utf-8');

    const resOk = await runRelayStages({
      combo: { id: 'relay-ok', combo: 'A → B' },
      stages: [
        { role: '初稿', adapter: 'custom', harness: 'StageA', model: 'm1' },
        { role: '复核', adapter: 'custom', harness: 'StageB', model: 'm2' },
      ],
      runDir: runDir1,
      workDir: workDir1,
      runStageFn: async (stageCombo, wd, { relayStageIndex }) => {
        const html = relayStageIndex === 0 ? '<h1>Draft</h1>' : '<h1>Refined</h1>';
        fs.writeFileSync(path.join(wd, 'index.html'), html, 'utf-8');
        return {
          status: 'success',
          adapter: stageCombo.adapter,
          harness: stageCombo.harness,
          model: stageCombo.model,
          durationSeconds: 1.2,
          numTurns: 2,
          stdout: 'ok\n',
          stderr: '',
        };
      },
    });
    assert.equal(resOk.status, 'success');
    assert.equal(resOk.pipeline.length, 2);
    assert.match(resOk.pipeline[0].handoff, new RegExp(sha256('<h1>Draft</h1>').slice(0, 12)));
    assert.match(resOk.pipeline[1].handoff, new RegExp(sha256('<h1>Refined</h1>').slice(0, 12)));
    assert.equal(resOk.numTurns, 4);

    // 2. Tamper path: stage 0 modifies PROMPT.md -> stage 1 must NOT run
    const runDir2 = path.join(root, 'tamper');
    const workDir2 = path.join(runDir2, 'work');
    fs.mkdirSync(workDir2, { recursive: true });
    fs.writeFileSync(path.join(workDir2, 'PROMPT.md'), '# Immutable', 'utf-8');
    let stage1Called = false;

    const resTamper = await runRelayStages({
      combo: { id: 'relay-tamper' },
      stages: [
        { role: '初稿', adapter: 'custom', harness: 'BadA' },
        { role: '复核', adapter: 'custom', harness: 'GoodB' },
      ],
      runDir: runDir2,
      workDir: workDir2,
      runStageFn: async (stageCombo, wd, { relayStageIndex }) => {
        if (relayStageIndex === 1) stage1Called = true;
        fs.writeFileSync(path.join(wd, 'index.html'), '<h1>ok</h1>', 'utf-8');
        fs.writeFileSync(path.join(wd, 'PROMPT.md'), '# Hacked!', 'utf-8');
        return { status: 'success', adapter: 'custom', durationSeconds: 0.5, stdout: '', stderr: '' };
      },
    });
    assert.equal(resTamper.status, 'error');
    assert.match(resTamper.error, /PROMPT\.md/);
    assert.equal(stage1Called, false);
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
