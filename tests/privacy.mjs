#!/usr/bin/env node
/**
 * 端到端公开构建逐文件隐私泄漏审计测试：
 * 1. 在系统临时目录构造一个刻意塞满未公开课题、草稿评分、withheld 评语、local-workspace 与预览素材的内容仓；
 * 2. 以该临时目录作为 CONTENT_DIR 执行真实 `vite build --outDir <tmpDist>`；
 * 3. 逐文件、逐字节审计全部构建产物，确保零私有信息、零本机路径、零 sourcemap 泄露。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { auditDirectoryForLeaks, writeJsonAtomic } from '../scripts/lib/io.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SITE_ROOT = path.resolve(__dirname, '..');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-privacy-audit-'));
const contentDir = path.join(tmpRoot, 'content');
const outDir = path.join(tmpRoot, 'dist-public');

try {
  const baseTopic = {
    id: 'PUB01',
    title: '公开可见示例课题',
    summary: '用于端到端隐私构建测试的公开课题摘要。',
    subject: '模型 + Harness 组合',
    trackAxis: '单档 S',
    coreGoals: ['验证白名单课题可正常输出'],
    rankingRules: ['无综合榜'],
    materials: [],
    selfEvalSteps: [{ title: '核对导出', detail: '确认公开产物不含未授权内容。' }],
    doNot: ['不要泄露私有内容'],
    displayOnlyMetrics: ['耗时'],
    protocol: ['公开白名单过滤'],
    tracks: [
      {
        id: 'S',
        label: '标准档',
        description: '测试分档',
        prompt: '请输出公开测试页面。',
      },
    ],
  };

  writeJsonAtomic(path.join(contentDir, 'data', 'topics.json'), [
    baseTopic,
    {
      ...baseTopic,
      id: 'SECRET_UNLISTED_TOPIC',
      title: 'SECRET_UNLISTED_TITLE',
      summary: 'SECRET_UNLISTED_SUMMARY',
    },
  ]);

  writeJsonAtomic(path.join(contentDir, 'publish.json'), {
    topics: ['PUB01'],
    releases: [],
  });

  // 故意放入草稿、隐藏评语、预览图与 local-workspace 私有数据
  writeJsonAtomic(path.join(contentDir, 'data', 'draft', 'release-display.json'), {
    releaseId: 'secret-draft-rel',
    draftFile: 'secret-draft.json',
    trackId: 'S',
    dateFallback: '2026-12-01',
    title: 'SECRET_DRAFT_TITLE',
    shortConclusion: 'SECRET_DRAFT_CONCLUSION',
    screenshotLabelTemplate: '{combo}',
  });
  writeJsonAtomic(path.join(contentDir, 'data', 'draft', 'secret-draft.json'), {
    meta: { question_id: 'PUB01' },
    scoring_sets: [{ id: 's1', judge: 'SECRET_JUDGE', standard: 'v1' }],
    runs: [
      {
        id: 'run-secret',
        combo: 'SECRET_COMBO',
        scoring: [
          {
            scoring_set_id: 's1',
            total: 95,
            judge_impression: { text: 'SECRET_WITHHELD_IMPRESSION', withheld: true },
          },
        ],
      },
    ],
  });
  fs.mkdirSync(path.join(contentDir, 'data', 'preview-artifacts'), { recursive: true });
  fs.writeFileSync(path.join(contentDir, 'data', 'preview-artifacts', 'secret.txt'), 'SECRET_ARTIFACT');

  writeJsonAtomic(path.join(contentDir, 'local-workspace', 'topics', 'L99.json'), {
    ...baseTopic,
    id: 'L99',
    title: 'SECRET_LOCAL_TOPIC',
  });
  writeJsonAtomic(path.join(contentDir, 'local-workspace', 'releases', 'L99-S.json'), {
    id: 'l99-s',
    topicId: 'L99',
    trackId: 'S',
    status: 'draft',
    date: '2026-12-01',
    title: 'SECRET_LOCAL_RELEASE',
    shortConclusion: 'SECRET_LOCAL_CONCLUSION',
    primarySetId: null,
    rawProcessPublic: false,
    scoringSets: [],
    runs: [],
  });

  const viteBin = path.join(SITE_ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  assert.ok(fs.existsSync(viteBin), `未找到 Vite 入口：${viteBin}`);

  const buildRes = spawnSync(process.execPath, [viteBin, 'build', '--outDir', outDir], {
    cwd: SITE_ROOT,
    env: { ...process.env, CONTENT_DIR: contentDir },
    encoding: 'utf-8',
  });
  if (buildRes.status !== 0) {
    throw new Error(`Vite 公开构建失败：\n${buildRes.stdout}\n${buildRes.stderr}`);
  }

  const contentJsonPath = path.join(outDir, 'data', 'content.json');
  assert.ok(fs.existsSync(contentJsonPath), '公开构建缺少 data/content.json');
  const bundle = JSON.parse(fs.readFileSync(contentJsonPath, 'utf-8'));

  assert.equal(bundle.preview, false, '公开构建 preview 必须为 false');
  assert.equal(bundle.workbench, undefined, '公开构建不得包含 workbench 字段');
  assert.deepEqual(
    bundle.topics.map((t) => t.id),
    ['PUB01'],
    '公开构建仅允许输出 publish.json 白名单课题'
  );
  assert.deepEqual(bundle.releases, [], '公开构建白名单为空时不得带出任何草稿发布');

  // 公开产物中不应出现预览素材目录
  assert.equal(fs.existsSync(path.join(outDir, 'artifacts')), false, '公开构建不应复制 preview-artifacts');

  // 逐文件审计整个 dist 目录
  const { filesScanned, hits } = auditDirectoryForLeaks(outDir, {
    extraForbidden: [
      'SECRET_',
      'DEMO-C01',
      'DEMO-S01',
      '/live-demo/',
      '/local-artifacts/',
      tmpRoot,
      contentDir,
    ],
    forbidSourceMaps: true,
  });

  assert.ok(filesScanned >= 3, `预期扫描至少 3 个产物文件，实际 ${filesScanned}`);
  assert.deepEqual(hits, [], `公开产物逐文件隐私审计发现泄漏：\n${hits.join('\n')}`);

  // 再用 pb-validate.mjs --check-dist 双重验证
  const valRes = spawnSync(
    process.execPath,
    [path.join(SITE_ROOT, 'scripts', 'pb-validate.mjs'), '--check-dist', outDir],
    { cwd: SITE_ROOT, encoding: 'utf-8' }
  );
  assert.equal(valRes.status, 0, `pb-validate --check-dist 失败：\n${valRes.stdout}\n${valRes.stderr}`);

  console.log(`✓ 隐私逐文件审计通过：已扫描 ${filesScanned} 个构建产物文件，0 泄漏、0 sourcemap。`);
} finally {
  fs.rmSync(tmpRoot, { recursive: true, force: true });
}
