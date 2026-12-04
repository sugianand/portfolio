import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'

// The Off-Screen photos: each one in the grid needs its larger copy for the enlarged view,
// real alt text, a file small enough for the grid, and no location data left in it.
const root = new URL('../', import.meta.url)
const src = readFileSync(new URL('src/components/Personal.tsx', root), 'utf8')
const frames = [...src.matchAll(/\{ caption: '([^']+)', src: '([^']+)', alt: '([^']+)'/g)].map(([, caption, path, alt]) => ({ caption, path, alt }))
const file = (path: string) => new URL(`public${path}`, root)

/** True when a JPEG's EXIF block has a GPS section (tag 0x8825), i.e. where it was taken. */
export function hasGps(jpeg: Buffer) {
  const at = jpeg.indexOf('Exif\0\0')
  if (at < 2) return false
  const exif = jpeg.subarray(at + 6, at - 2 + jpeg.readUInt16BE(at - 2))
  const tag = exif.subarray(0, 2).toString() === 'II' ? Buffer.from([0x25, 0x88]) : Buffer.from([0x88, 0x25])
  const ifd = exif.subarray(0, 2).toString() === 'II' ? exif.readUInt32LE(4) : exif.readUInt32BE(4)
  const count = exif.subarray(0, 2).toString() === 'II' ? exif.readUInt16LE(ifd) : exif.readUInt16BE(ifd)
  for (let i = 0; i < count; i++) if (exif.subarray(ifd + 2 + i * 12, ifd + 4 + i * 12).equals(tag)) return true
  return false
}

test('the reel lists its photos', () => {
  assert.ok(frames.length > 0)
  assert.equal(frames.length, (src.match(/src: '\/broll\//g) ?? []).length, 'every photo has alt text in the expected shape')
})

for (const f of frames) {
  test(`photo "${f.caption}" is ready to show`, () => {
    assert.ok(existsSync(file(f.path)), `${f.path} is missing`)
    const full = f.path.replace('/broll/', '/broll/full/')
    assert.ok(existsSync(file(full)), `${full} is missing, so the enlarged view would break`)
    assert.ok(f.alt.length >= 20 && f.alt !== f.caption, `${f.caption}: alt text should describe the photo`)
    assert.ok(statSync(file(f.path)).size < 450_000, `${f.path} is too heavy for the grid`)
    for (const p of [f.path, full]) assert.ok(!hasGps(readFileSync(file(p))), `${p} carries GPS location data`)
  })
}

test('hasGps spots a GPS section and ignores photos without one', () => {
  // A minimal little-endian EXIF block whose first directory holds one entry: the GPS pointer.
  const tiff = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0, 0, 0, 0x01, 0x00, 0x25, 0x88, 0x04, 0x00, 1, 0, 0, 0, 0x1a, 0, 0, 0, 0, 0, 0, 0])
  const app1 = (body: Buffer) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe1]), Buffer.from([0, body.length + 8]), Buffer.from('Exif\0\0'), body])
  assert.equal(hasGps(app1(tiff)), true)
  const noGps = Buffer.from(tiff); noGps[10] = 0x12; noGps[11] = 0x01 // tag 0x0112, orientation
  assert.equal(hasGps(app1(noGps)), false)
  assert.equal(hasGps(Buffer.from([0xff, 0xd8, 0xff, 0xd9])), false)
})
