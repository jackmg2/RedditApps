import {crc32} from 'node:zlib'

function number(value: number): Buffer {
  const bytes: number[] = []
  while (value >= 128) {
    bytes.push(value % 128)
    value = Math.floor(value / 128) - 1
  }
  return Buffer.from([...bytes, value + 128])
}

function checksum(bytes: Uint8Array): Buffer {
  const buf = Buffer.alloc(4)
  buf.writeUInt32LE(crc32(bytes))
  return buf
}

/** Defaults to one literal instruction so tests can choose the exact target ROM. */
export function makeBps(
  source: Uint8Array,
  target: Uint8Array,
  instructions?: Buffer,
): Buffer {
  const metadata = Buffer.from('fixture')
  const data = Buffer.concat([
    Buffer.from('BPS1'),
    number(source.length),
    number(target.length),
    number(metadata.length),
    metadata,
    instructions ??
      Buffer.concat([number((target.length - 1) * 4 + 1), target]),
    checksum(source),
    checksum(target),
  ])
  return Buffer.concat([data, checksum(data)])
}
