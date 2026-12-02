export type ThemeId = 'risograph' | 'hardware' | 'nordic' | 'paper';

export interface ThemeMeta {
  id: ThemeId;
  label: string;
  shortLabel: string;
  dotColor: string;
  ringColor: string;
  themeColor: string;
  description: string;
}

export const DEFAULT_THEME: ThemeId = 'risograph';

export const THEMES: ThemeMeta[] = [
  {
    id: 'risograph',
    label: '孔版画廊',
    shortLabel: 'Risograph',
    dotColor: '#1e40af',
    ringColor: '#f43f5e',
    themeColor: '#faf7f2',
    description: '群青蓝线框叠印珊瑚红版画阴影，当代美术馆互动展感',
  },
  {
    id: 'hardware',
    label: '硬件合成器',
    shortLabel: 'Hardware',
    dotColor: '#ff4d00',
    ringColor: '#c6c4bb',
    themeColor: '#e6e5e0',
    description: '哑光暖铝面板、微凹槽预览屏与实体高光按压键',
  },
  {
    id: 'nordic',
    label: '北欧极夜',
    shortLabel: 'Nordic',
    dotColor: '#0b1117',
    ringColor: '#38bdf8',
    themeColor: '#0b1117',
    description: '午夜石板蓝黑、冰青极光微光与深海磨砂玻璃',
  },
  {
    id: 'paper',
    label: '暖纸基线',
    shortLabel: 'Paper',
    dotColor: '#f6f5f1',
    ringColor: '#141413',
    themeColor: '#f6f5f1',
    description: '克制暖灰纸底与炭黑强调的经典基线方案',
  },
];

const THEME_STORAGE_KEY = 'personal-bench:theme:v1';

export function isThemeId(value: unknown): value is ThemeId {
  return (
    value === 'risograph' ||
    value === 'hardware' ||
    value === 'nordic' ||
    value === 'paper'
  );
}

export function readStoredTheme(): ThemeId {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeId(raw)) return raw;
  } catch {
    // 忽略无痕模式等存储受限情况
  }
  return DEFAULT_THEME;
}

export function applyThemeToDocument(theme: ThemeId, persist = true): void {
  document.documentElement.setAttribute('data-theme', theme);
  const meta = THEMES.find((t) => t.id === theme);
  const themeColorEl = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (meta && themeColorEl) {
    themeColorEl.content = meta.themeColor;
  }
  if (!persist) return;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // ignore
  }
}
