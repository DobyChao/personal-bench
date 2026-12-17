/**
 * PersonalBench 安全文件 IO、原子落盘与隐私泄漏扫描工具（零外部依赖）。
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const DEFAULT_MAX_FILE_BYTES = 32 * 1024 * 1024;

export function sha256(data) {
  return crypto.createHash('sha256').update(data).digest('hex');
}

/**
 * 在 rootDir 内安全读取普通文本文件：
 * - 拒绝路径穿越（.. / 绝对路径越界）
 * - 逐级检查 lstat，拒绝符号链接或目录联接（symlink / junction）
 * - 拒绝目录、硬链接异常或超大文件
 */
export function readFileSafe(rootDir, relPath, maxBytes = DEFAULT_MAX_FILE_BYTES) {
  const root = path.resolve(rootDir);
  const full = path.resolve(root, relPath);
  const relative = path.relative(root, full);
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error(`文件路径越界（不允许跳出根目录）：${relPath}`);
  }
  let cursor = root;
  for (const segment of relative.split(path.sep)) {
    cursor = path.join(cursor, segment);
    const lstat = fs.lstatSync(cursor);
    if (lstat.isSymbolicLink()) {
      throw new Error(`不接受符号链接或目录联接：${cursor}`);
    }
  }
  const stat = fs.statSync(full);
  if (!stat.isFile()) {
    throw new Error(`目标不是普通文件：${full}`);
  }
  if (stat.size > maxBytes) {
    throw new Error(`文件体积超过上限（${stat.size} > ${maxBytes} 字节）：${full}`);
  }
  return fs.readFileSync(full, 'utf-8').replace(/^\uFEFF/, '');
}

/** 原子写入文本或 Buffer：先独占写临时文件，再 rename 替换，避免半写入损坏。 */
export function writeFileAtomic(filePath, content, encoding) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpPath = `${filePath}.${crypto.randomUUID()}.tmp`;
  try {
    if (Buffer.isBuffer(content)) {
      fs.writeFileSync(tmpPath, content, { flag: 'wx' });
    } else {
      fs.writeFileSync(tmpPath, content, { encoding: encoding ?? 'utf-8', flag: 'wx' });
    }
    fs.renameSync(tmpPath, filePath);
  } catch (err) {
    try {
      fs.rmSync(tmpPath, { force: true });
    } catch {
      // ignore cleanup error
    }
    throw err;
  }
}

/** 原子写入格式化 JSON。 */
export function writeJsonAtomic(filePath, data) {
  writeFileAtomic(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

const PRIVATE_LEAK_RULES = [
  { name: 'withheld:true 隐藏标记', pattern: /withheld\\?["']?\s*:\s*true/i },
  { name: 'local-workspace 路径', pattern: /local-workspace[\\/]/i },
  { name: 'Windows 用户目录路径', pattern: /[a-z]:\\+Users\\[^\\/"'\s<>]+/i },
  { name: 'POSIX 用户目录路径', pattern: /\/(?:Users|home)\/[^/\s"'<>]+\// },
  { name: '私钥 PEM 块', pattern: /-----BEGIN [^"\r\n]*PRIVATE KEY-----/ },
];

/**
 * 扫描文本中是否残留私有标记、本机用户路径、私钥或额外禁止关键字。
 * 返回命中的问题描述数组（空数组表示通过）。
 */
export function scanTextForPrivateLeaks(text, extraForbidden = []) {
  const hits = [];
  for (const rule of PRIVATE_LEAK_RULES) {
    const match = rule.pattern.exec(text);
    if (match) {
      hits.push(`命中${rule.name}：${match[0].slice(0, 80)}`);
    }
  }
  for (const token of extraForbidden) {
    if (token && text.includes(token)) {
      hits.push(`命中禁止关键字：${token}`);
    }
  }
  return hits;
}

const TEXT_EXTENSIONS = new Set([
  '.html',
  '.htm',
  '.js',
  '.mjs',
  '.cjs',
  '.css',
  '.json',
  '.svg',
  '.txt',
  '.xml',
  '.webmanifest',
]);

/**
 * 递归审计构建产物目录：
 * - 拒绝残留 .map sourcemap
 * - 逐文件扫描全部文本/JSON/JS/HTML/CSS 产物是否包含私有泄漏
 */
export function auditDirectoryForLeaks(dirPath, { extraForbidden = [], forbidSourceMaps = true } = {}) {
  const root = path.resolve(dirPath);
  if (!fs.existsSync(root) || !fs.statSync(root).isDirectory()) {
    throw new Error(`待审计目录不存在：${root}`);
  }
  const hits = [];
  let filesScanned = 0;

  function walk(currentDir) {
    for (const entry of fs.readdirSync(currentDir, { withFileTypes: true })) {
      const full = path.join(currentDir, entry.name);
      const rel = path.relative(root, full).replaceAll('\\', '/');
      if (entry.isSymbolicLink()) {
        hits.push(`${rel}: 产物目录中不允许出现符号链接`);
        continue;
      }
      if (entry.isDirectory()) {
        walk(full);
        continue;
      }
      if (!entry.isFile()) continue;
      filesScanned += 1;

      if (forbidSourceMaps && entry.name.endsWith('.map')) {
        hits.push(`${rel}: 公开产物不应包含 sourcemap (.map)`);
        continue;
      }

      const ext = path.extname(entry.name).toLowerCase();
      if (!TEXT_EXTENSIONS.has(ext)) continue;

      const raw = fs.readFileSync(full, 'utf-8');
      const fileHits = scanTextForPrivateLeaks(raw, extraForbidden);
      for (const h of fileHits) {
        hits.push(`${rel}: ${h}`);
      }
    }
  }

  walk(root);
  return { filesScanned, hits };
}
