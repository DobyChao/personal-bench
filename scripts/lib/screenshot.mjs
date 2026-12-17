/**
 * 使用 playwright-core 与本机 Chromium / Edge 自动探测静态网页交付物并截取 1440px / 390px 双视口图。
 */
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { cleanPngFile } from './png-clean.mjs';

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

export function findBrowserExecutable() {
  const fromEnv = process.env.PB_BROWSER_PATH;
  if (fromEnv && fs.existsSync(fromEnv)) return fromEnv;

  const candidates = [];
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const pwDir = path.join(localAppData, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const dirs = fs
        .readdirSync(pwDir, { withFileTypes: true })
        .filter((d) => d.isDirectory() && (d.name.startsWith('chromium-') || d.name.startsWith('chromium_headless_shell-')))
        .map((d) => d.name)
        .sort()
        .reverse();
      for (const dir of dirs) {
        candidates.push(
          path.join(pwDir, dir, 'chrome-win64', 'chrome.exe'),
          path.join(pwDir, dir, 'chrome-headless-shell-win64', 'chrome-headless-shell.exe'),
          path.join(pwDir, dir, 'chrome-linux', 'chrome'),
          path.join(pwDir, dir, 'chrome-mac', 'Chromium.app', 'Contents', 'MacOS', 'Chromium')
        );
      }
    }
  }

  // Linux/macOS ms-playwright cache
  const home = process.env.HOME || process.env.USERPROFILE;
  if (home) {
    const cachePw = path.join(home, '.cache', 'ms-playwright');
    if (fs.existsSync(cachePw)) {
      const dirs = fs
        .readdirSync(cachePw, { withFileTypes: true })
        .filter((d) => d.isDirectory() && d.name.startsWith('chromium'))
        .map((d) => d.name)
        .sort()
        .reverse();
      for (const dir of dirs) {
        candidates.push(
          path.join(cachePw, dir, 'chrome-linux', 'chrome'),
          path.join(cachePw, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell')
        );
      }
    }
  }

  candidates.push(
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
  );

  return candidates.find((p) => fs.existsSync(p)) ?? null;
}

function startStaticServer(rootDir) {
  return new Promise((resolve, reject) => {
    const safeRoot = path.resolve(rootDir);
    const server = http.createServer((req, res) => {
      const reqPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const rel = reqPath.replace(/^\/+/, '');
      let filePath = path.resolve(safeRoot, rel || 'index.html');
      if (filePath !== safeRoot && !filePath.startsWith(safeRoot + path.sep)) {
        res.statusCode = 403;
        res.end('Forbidden');
        return;
      }
      if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
      }
      if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
        res.statusCode = 404;
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.setHeader('Content-Type', MIME_MAP[ext] || 'application/octet-stream');
      fs.createReadStream(filePath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        reject(new Error('无法监听本地临时端口'));
        return;
      }
      resolve({ server, port: addr.port });
    });
  });
}

export async function probeAndScreenshotHtml({
  artifactDir,
  entryRelPath = 'index.html',
  outDesktopPath,
  outMobilePath,
}) {
  const executablePath = findBrowserExecutable();
  if (!executablePath) {
    throw new Error('未找到可用的 Chromium / Chrome / Edge 浏览器，请设置 PB_BROWSER_PATH 或安装 Playwright Chromium。');
  }

  const { server, port } = await startStaticServer(artifactDir);
  const url = `http://127.0.0.1:${port}/${entryRelPath.replace(/^\/+/, '')}`;
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage'],
  });

  const consoleErrors = [];
  const pageErrors = [];
  let desktopOverflowPx = 0;
  let mobileOverflowPx = 0;

  try {
    // 1. Desktop 1440x900
    const ctxDesktop = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const pageDesktop = await ctxDesktop.newPage();
    pageDesktop.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[desktop] ${msg.text()}`);
    });
    pageDesktop.on('pageerror', (err) => {
      pageErrors.push(`[desktop] ${err.message}`);
    });
    await pageDesktop.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await pageDesktop.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
    await pageDesktop.waitForTimeout(450);
    desktopOverflowPx = await pageDesktop.evaluate(() =>
      Math.max(0, Math.round(document.documentElement.scrollWidth - window.innerWidth))
    );
    await pageDesktop.screenshot({ path: outDesktopPath, fullPage: false });
    cleanPngFile(outDesktopPath);
    await ctxDesktop.close();

    // 2. Mobile 390x844
    const ctxMobile = await browser.newContext({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      hasTouch: true,
    });
    const pageMobile = await ctxMobile.newPage();
    pageMobile.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[mobile] ${msg.text()}`);
    });
    pageMobile.on('pageerror', (err) => {
      pageErrors.push(`[mobile] ${err.message}`);
    });
    await pageMobile.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
    await pageMobile.waitForLoadState('networkidle', { timeout: 3000 }).catch(() => {});
    await pageMobile.waitForTimeout(350);
    mobileOverflowPx = await pageMobile.evaluate(() =>
      Math.max(0, Math.round(document.documentElement.scrollWidth - window.innerWidth))
    );
    await pageMobile.screenshot({ path: outMobilePath, fullPage: false });
    cleanPngFile(outMobilePath);
    await ctxMobile.close();
  } finally {
    await browser.close();
    await new Promise((res) => server.close(() => res()));
  }

  return {
    executablePath,
    consoleErrors,
    pageErrors,
    desktopOverflowPx,
    mobileOverflowPx,
    desktopShot: outDesktopPath,
    mobileShot: outMobilePath,
  };
}
