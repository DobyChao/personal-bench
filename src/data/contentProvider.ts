import type { ContentBundle, Topic } from '../types/content';

export interface ExportPublicResult {
  exportedAt: string;
  outputFile: string;
  snapshotFile: string;
  topicIds: string[];
  topicCount: number;
  byteLength: number;
  bundle: ContentBundle;
}

/**
 * 统一内容访问层（DataSource）。
 * - Web 公开静态站：只读拉取 ./data/content.json；
 * - Desktop / 本地工作台模式：同源调用 Local Daemon /api/workbench/* 接口读写本地工作区。
 */
export async function loadContentBundle(): Promise<ContentBundle> {
  const res = await fetch('./data/content.json', { cache: 'no-store' });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return (await res.json()) as ContentBundle;
}

export async function saveLocalTopic(topic: Topic): Promise<{ topic: Topic; filePath: string }> {
  const res = await fetch('/api/workbench/topics', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(topic),
  });
  const payload = (await res.json()) as { topic?: Topic; filePath?: string; error?: string };
  if (!res.ok || !payload.topic || !payload.filePath) {
    throw new Error(payload.error || `保存本地课题失败（HTTP ${res.status}）`);
  }
  return { topic: payload.topic, filePath: payload.filePath };
}

export async function deleteLocalTopic(topicId: string): Promise<void> {
  const res = await fetch(`/api/workbench/topics/${encodeURIComponent(topicId)}`, {
    method: 'DELETE',
  });
  const payload = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) {
    throw new Error(payload.error || `删除本地课题失败（HTTP ${res.status}）`);
  }
}

export async function exportPublicBundle(topicIds: string[]): Promise<ExportPublicResult> {
  const res = await fetch('/api/workbench/export', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topics: topicIds }),
  });
  const payload = (await res.json()) as Partial<ExportPublicResult> & { error?: string };
  if (!res.ok || !payload.bundle || !payload.outputFile) {
    throw new Error(payload.error || `导出公开构建包失败（HTTP ${res.status}）`);
  }
  return payload as ExportPublicResult;
}
