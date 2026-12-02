/**
 * PersonalBench 蓝图封面 SVG 校验与消毒工具（零外部依赖）。
 * 供 vite.config.ts、server/localWorkbench.ts 与 scripts/pb-validate.mjs 共同引用。
 */

const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'path',
  'text',
  'tspan',
  'defs',
  'lineargradient',
  'radialgradient',
  'stop',
  'clippath',
]);

const FORBIDDEN_PATTERNS = [
  { re: /<\s*(script|foreignobject|iframe|object|embed|style|image|use|link|meta|animate|set)\b/i, reason: '包含禁止的 SVG 标签（仅允许纯几何线稿与 text）' },
  { re: /\bon[a-z]+\s*=/i, reason: '包含事件处理器属性（on*）' },
  { re: /(?:javascript|vbscript|data)\s*:/i, reason: '包含不安全的 URI 协议' },
  { re: /\b(?:xlink:)?href\s*=/i, reason: '禁止在封面 SVG 中使用 href 外链或引用' },
];

export function validateBlueprintSvg(rawSvg) {
  const errors = [];
  const warnings = [];

  if (typeof rawSvg !== 'string' || !rawSvg.trim()) {
    return { ok: false, svg: null, errors: ['封面 SVG 内容为空'], warnings };
  }

  let cleaned = rawSvg
    .replace(/^\uFEFF/, '')
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .trim();

  for (const rule of FORBIDDEN_PATTERNS) {
    if (rule.re.test(cleaned)) {
      errors.push(rule.reason);
    }
  }

  const rootMatch = cleaned.match(/<svg\b([^>]*)>([\s\S]*)<\/svg>/i);
  if (!rootMatch) {
    errors.push('未找到合法的 <svg>...</svg> 根节点');
    return { ok: false, svg: null, errors, warnings };
  }

  const rootAttrs = rootMatch[1] || '';
  const innerBody = rootMatch[2] || '';

  // 验证所有标签均在安全白名单内
  const tagMatches = cleaned.matchAll(/<\/?\s*([A-Za-z][A-Za-z0-9:-]*)/g);
  for (const m of tagMatches) {
    const tagName = m[1].toLowerCase();
    if (!ALLOWED_TAGS.has(tagName)) {
      errors.push(`不允许的标签 <${m[1]}>`);
    }
  }

  if (errors.length > 0) {
    return { ok: false, svg: null, errors, warnings };
  }

  const viewBoxMatch = rootAttrs.match(/\bviewBox\s*=\s*["']([^"']+)["']/i);
  const viewBox = viewBoxMatch ? viewBoxMatch[1].trim() : '0 0 360 240';
  if (!viewBoxMatch) {
    warnings.push('建议显式声明 viewBox="0 0 360 240"');
  } else if (viewBox !== '0 0 360 240') {
    warnings.push(`建议使用标准画布 viewBox="0 0 360 240"（当前为 "${viewBox}"）`);
  }

  if (!/\bcover-(s|d|a)\b/.test(innerBody)) {
    warnings.push('建议在线稿元素上使用 cover-s / cover-d / cover-a 类名，以便随主题切换配色并触发逐笔描边动画');
  }
  if (!/\bpathLength\s*=\s*["']?1000["']?/.test(innerBody)) {
    warnings.push('建议为描边图形添加 pathLength="1000"，以支持悬停逐笔描边动画');
  }

  // 归一化根 <svg> 属性，保证自适应宽度且跟随主题样式
  const normalizedSvg = `<svg class="cover-illo" viewBox="${viewBox}" aria-hidden="true" focusable="false">${innerBody}</svg>`;
  return { ok: true, svg: normalizedSvg, errors, warnings };
}

export function sanitizeBlueprintSvg(rawSvg) {
  const res = validateBlueprintSvg(rawSvg);
  return res.ok ? res.svg : null;
}
