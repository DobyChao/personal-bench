/**
 * 零依赖 PNG 元数据消毒器：
 * - 校验 PNG 文件头、每个 chunk 的 CRC32、尺寸上限（≤1600 万像素）与完整 IEND
 * - 仅保留渲染必需块（IHDR / PLTE / tRNS / IDAT / IEND），彻底剥离 EXIF、tEXt/zTXt/iTXt、tIME 等隐藏元数据
 * - 拒绝 APNG 动图（acTL）与畸形关键块
 */
import fs from 'node:fs';
import { crc32 } from 'node:zlib';
import { writeFileAtomic } from './io.mjs';

const PNG_SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const KEEP_CHUNKS = new Set(['IHDR', 'PLTE', 'tRNS', 'IDAT', 'IEND']);
const MAX_PIXELS = 16_000_000;
const MAX_CHUNKS = 8192;

/**
 * 校验并清洗 PNG Buffer，剥离所有非必要辅助块（EXIF / 文本 / 时间戳等）。
 */
export function cleanPngBuffer(input, { maxPixels = MAX_PIXELS } = {}) {
  const bytes = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (bytes.length < 33 || !bytes.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('需要完整的静态 PNG 图片（文件头无效）');
  }

  const kept = [PNG_SIGNATURE];
  const strippedChunks = [];
  let hasPixels = false;
  let width = 0;
  let height = 0;

  for (let start = 8, count = 0; start + 12 <= bytes.length; count += 1) {
    if (count >= MAX_CHUNKS) {
      throw new Error('PNG chunk 数量超过安全上限');
    }
    const dataLen = bytes.readUInt32BE(start);
    const end = start + 12 + dataLen;
    if (end > bytes.length) {
      throw new Error('PNG chunk 长度越界或文件被截断');
    }
    const tag = bytes.toString('latin1', start + 4, start + 8);
    const expectedCrc = bytes.readUInt32BE(end - 4);
    const actualCrc = crc32(bytes.subarray(start + 4, end - 4)) >>> 0;
    if (actualCrc !== expectedCrc) {
      throw new Error(`PNG chunk「${tag}」CRC32 校验失败`);
    }

    if (start === 8) {
      if (tag !== 'IHDR' || dataLen !== 13) {
        throw new Error('PNG 首块必须为合法的 IHDR');
      }
      width = bytes.readUInt32BE(start + 8);
      height = bytes.readUInt32BE(start + 12);
      if (!width || !height || width * height > maxPixels) {
        throw new Error(`PNG 尺寸超出限制（${width}x${height}，上限 ${maxPixels} 像素）`);
      }
      kept.push(bytes.subarray(start, end));
    } else if (tag === 'IEND') {
      if (!hasPixels || dataLen !== 0 || end !== bytes.length) {
        throw new Error('PNG 缺少像素数据或 IEND 后存在尾随字节');
      }
      kept.push(bytes.subarray(start, end));
      const buffer = Buffer.concat(kept);
      return {
        buffer,
        strippedChunks,
        width,
        height,
        bytesBefore: bytes.length,
        bytesAfter: buffer.length,
      };
    } else if (KEEP_CHUNKS.has(tag)) {
      if (tag === 'IDAT' && dataLen > 0) hasPixels = true;
      kept.push(bytes.subarray(start, end));
    } else {
      // 关键块（首字母大写）或 APNG 动图头（acTL）不可静默丢弃，直接拒绝
      if (!/^[a-z]/.test(tag) || tag === 'acTL') {
        throw new Error(`不支持的 PNG chunk 类型：${tag}`);
      }
      strippedChunks.push(tag);
    }

    start = end;
  }

  throw new Error('PNG 缺少完整的 IEND 结束块');
}

/** 原地（或输出到指定路径）清洗 PNG 文件的隐藏元数据。 */
export function cleanPngFile(filePath, outPath = filePath) {
  const raw = fs.readFileSync(filePath);
  const result = cleanPngBuffer(raw);
  if (outPath !== filePath || result.strippedChunks.length > 0) {
    writeFileAtomic(outPath, result.buffer);
  }
  return result;
}
