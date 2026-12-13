import { crc32, deflateSync } from 'node:zlib'
import fs from 'node:fs'
import { NtExecutable, NtExecutableResource, Resource, Data } from 'resedit'

// Render the same two parallelograms as the site favicon, including alpha around the rounded corners.
function icon(size) {
  const uint = (n) => {
    const b = Buffer.alloc(4)
    b.writeUInt32BE(n)
    return b
  }
  const chunk = (name, ...bytes) => {
    const body = Buffer.concat([Buffer.from(name), ...bytes])
    return Buffer.concat([uint(body.length - 4), body, uint(crc32(body))])
  }
  const rgba = Buffer.alloc((1 + size * 4) * size)
  let offset = 0
  for (let y = 0; y < size; y++) {
    offset++
    for (let x = 0; x < size; x++) {
      let alpha = 0,
        accent = 0
      for (let v = 0; v < 4; v++)
        for (let u = 0; u < 4; u++) {
          const a = ((x + (u + 0.5) / 4) * 40) / size,
            b = ((y + (v + 0.5) / 4) * 40) / size
          if (Math.hypot(Math.max(0, Math.abs(a - 20) - 9), Math.max(0, Math.abs(b - 20) - 9)) <= 11) alpha++
          const bar = (left, top) =>
            b >= top && b < top + 17 && Math.abs(a - left - 4 + ((b - top) * 6) / 17) <= 4
          if (bar(14, 10) || bar(25, 13)) accent++
        }
      for (const [base, highlight] of [
        [32, 255],
        [37, 112],
        [33, 64],
      ])
        rgba[offset++] = base + ((highlight - base) * accent) / 16
      rgba[offset++] = Math.round((255 * alpha) / 16)
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', uint(size), uint(size), Buffer.from([8, 6, 0, 0, 0])),
    chunk('IDAT', deflateSync(rgba)),
    chunk('IEND'),
  ])
  return Data.RawIconItem.from(png, size, size, 32)
}

export function brand(file, version) {
  const exe = NtExecutable.from(fs.readFileSync(file), { ignoreCert: true })
  const res = NtExecutableResource.from(exe)
  const group = Resource.IconGroupEntry.fromEntries(res.entries)[0]
  Resource.IconGroupEntry.replaceIconsForResource(
    res.entries,
    group.id,
    group.lang,
    [16, 24, 32, 48, 64, 128, 256].map(icon),
  )
  const info = Resource.VersionInfo.fromEntries(res.entries)[0]
  const [a, b, c] = version.split('.').map(Number)
  info.setFileVersion(a, b, c, 0, 1033)
  info.setProductVersion(a, b, c, 0, 1033)
  info.setStringValues(
    { lang: 1033, codepage: 1200 },
    {
      FileDescription: 'PersonalBench',
      ProductName: 'PersonalBench',
      InternalName: 'PersonalBench',
      OriginalFilename: 'PersonalBench.exe',
      CompanyName: 'PersonalBench',
      LegalCopyright: 'PersonalBench contributors · Includes Electron',
    },
  )
  info.outputToResourceEntries(res.entries)
  res.outputResource(exe)
  fs.writeFileSync(file, Buffer.from(exe.generate()))
}
