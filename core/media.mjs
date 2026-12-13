import { crc32 } from 'node:zlib'
import { requireThat } from './io.mjs'

const maxBytes = 8 * 1024 ** 2
const maxImages = 24
const imageHeader = Buffer.from('89504e470d0a1a0a', 'hex')
const webmHeader = Buffer.from('1a45dfa3', 'hex')
const badImage = '需要完整的静态 PNG 图片'

// Keep the pixel stream and palette, never EXIF, filenames, text or unknown chunks.
// The desktop decodes and draws its input first, including EXIF orientation.
function cleanPng(bytes) {
  requireThat(bytes.subarray(0, 8).equals(imageHeader), badImage)
  const chunks = [imageHeader]
  let hasPixels = false
  for (let start = 8, count = 0; start + 12 <= bytes.length; count++) {
    const end = start + 12 + bytes.readUInt32BE(start)
    const tag = bytes.toString('latin1', start + 4, start + 8)
    requireThat(
      count < 8192 &&
        end <= bytes.length &&
        crc32(bytes.subarray(start + 4, end - 4)) === bytes.readUInt32BE(end - 4),
      badImage,
    )
    if (start === 8) {
      requireThat(tag === 'IHDR' && end === 33, badImage)
      const width = bytes.readUInt32BE(start + 8)
      const height = bytes.readUInt32BE(start + 12)
      requireThat(width && height && width * height <= 16_000_000, '每张图片最多 1600 万像素')
    } else if (tag === 'IEND') {
      requireThat(hasPixels && start + 12 === end && end === bytes.length, badImage)
      return Buffer.concat([...chunks, bytes.subarray(start, end)])
    } else if (tag === 'IDAT') {
      if (end > start + 12) hasPixels = true
    } else if (!['PLTE', 'tRNS'].includes(tag)) {
      requireThat(/^[a-z]/.test(tag) && tag !== 'acTL', badImage)
      start = end
      continue
    }
    chunks.push(bytes.subarray(start, end))
    start = end
  }
  throw Error(badImage)
}

// These are container checks, not codec tests. A selected movie is the original
// binary and needs the same editorial review as a selected text deliverable.
function checkVideo(bytes, mime) {
  const bad = '视频容器不完整或与格式不符'
  if (mime === 'video/webm') {
    const tracks = bytes.indexOf(Buffer.from('1654ae6b', 'hex'))
    const cluster = bytes.indexOf(Buffer.from('1f43b675', 'hex'))
    requireThat(
      bytes.subarray(0, 4).equals(webmHeader) &&
        bytes.subarray(4, 256).includes('webm') &&
        tracks > 0 &&
        cluster > tracks &&
        cluster + 8 < bytes.length &&
        bytes.subarray(tracks, cluster).includes('V_'),
      bad,
    )
  } else {
    let video = false,
      frames = false
    for (let start = 0; start < bytes.length; ) {
      requireThat(start + 8 <= bytes.length, bad)
      const tag = bytes.toString('latin1', start + 4, start + 8)
      let size = bytes.readUInt32BE(start)
      if (size === 1) {
        requireThat(start + 16 <= bytes.length, bad)
        size = Number(bytes.readBigUInt64BE(start + 8))
        requireThat(size >= 16, bad)
      } else if (!size) size = bytes.length - start
      requireThat(size >= 8 && start + size <= bytes.length, bad)
      if (!start) requireThat(tag === 'ftyp' && size >= 16, bad)
      if (tag === 'moov') video = bytes.subarray(start, start + size).includes('vide')
      if (tag === 'mdat' && size > 8) frames = true
      start += size
    }
    requireThat(video && frames, bad)
  }
  // Avoid hiding the textual privacy markers from the catalog's JSON scan in Base64.
  requireThat(
    !/withheld\\?["']?\s*:\s*true|local-workspace[\\/]|[a-z]:\\+Users\\|\/(?:Users|home)\/[^/]+\/|-----BEGIN [^"]*PRIVATE KEY-----/i.test(
      bytes.toString('latin1'),
    ),
    '视频含私有标记或本机路径，请先脱敏',
  )
}

export function normalizeMedia(raw) {
  if (raw == null) return null
  requireThat(
    typeof raw === 'object' &&
      !Array.isArray(raw) &&
      (!('withheld' in raw) || raw.withheld === false) &&
      (!('private' in raw) || raw.private === false) &&
      (!('public' in raw) || raw.public === true) &&
      (!('published' in raw) || raw.published === true) &&
      (!('draft' in raw) || raw.draft === false) &&
      raw.status !== 'draft',
    '不接受私有或无效的媒体对象',
  )
  const { type, items } = raw
  requireThat(
    Array.isArray(items) &&
      (type === 'sequence'
        ? items.length >= 2 && items.length <= maxImages
        : (type === 'image' || type === 'video') && items.length === 1),
    '需要一张图片、2 至 24 张图序或一个视频',
  )
  let remaining = maxBytes
  const clean = []
  for (const item of items) {
    requireThat(typeof item === 'string', '媒体文件必须是内嵌数据')
    const match = /^data:(image\/png|video\/mp4|video\/webm);base64,/.exec(item)
    requireThat(match && (type === 'video') === match[1].startsWith('video/'), '媒体格式不支持或类型不匹配')
    const encoded = item.slice(match[0].length)
    requireThat(encoded.length <= 4 * Math.ceil(remaining / 3), '媒体总量超过 8 MiB')
    let bytes = Buffer.from(encoded, 'base64')
    requireThat(bytes.length && bytes.toString('base64') === encoded, '媒体编码无效')
    remaining -= bytes.length
    requireThat(remaining >= 0, '媒体总量超过 8 MiB')
    if (type === 'video') checkVideo(bytes, match[1])
    else bytes = cleanPng(bytes)
    clean.push(match[0] + bytes.toString('base64'))
  }
  return { type, items: clean }
}

export function mediaLabel(media) {
  return media.type === 'sequence'
    ? '图序 · ' + media.items.length + ' 张'
    : media.type === 'image'
      ? '图片'
      : '视频'
}

export function verifyMedia(raw) {
  try {
    const media = normalizeMedia(raw)
    requireThat(media, '缺少媒体文件')
    return [{ label: mediaLabel(media) + ' · 已检查文件格式与大小，内容待人工评审', pass: true }]
  } catch (err) {
    return [{ label: err.message, pass: false }]
  }
}
