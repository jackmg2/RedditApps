import assert from 'node:assert/strict'
import {test} from 'node:test'
import {makeBps} from '../../test/bpsFixture.ts'
import {applyBps} from './bps.ts'

test('BPS supports all four commands, backward offsets and overlapping target copies', () => {
  const source = Buffer.from('abcdef')
  const target = Buffer.from('ab!efbc!!!!!')
  const commands = Buffer.from([
    0x84, // SourceRead 2 -> ab
    0x81,
    33, // TargetRead 1 -> !
    0x86,
    0x88, // SourceCopy 2 at +4 -> ef
    0x86,
    0x8b, // SourceCopy 2 at -5 -> bc
    0x83,
    0x84, // TargetCopy 1 at +2 -> !
    0x8f,
    0x88, // TargetCopy 4 at +4 from the preceding !, overlapping
  ])
  assert.deepEqual(
    applyBps(source, makeBps(source, target, commands), 64),
    target,
  )
})

test('BPS validates the source, result, patch checksum and output bound', () => {
  const source = Buffer.from('base')
  const target = Buffer.from('game')
  const patch = makeBps(source, target)
  assert.throws(() => applyBps(source, patch, 3), /size limit/)
  assert.throws(() => applyBps(target, patch, 4), /original ROM revision/)
  assert.throws(
    () => applyBps(source, makeBps(source, source), 4),
    /must change/,
  )
  assert.throws(
    () => applyBps(source, makeBps(source, target, Buffer.from([0x8c])), 4),
    /expected game/,
  )
  patch[7] = 0
  assert.throws(() => applyBps(source, patch, 4), /checksum/)
})

test('BPS bounds each instruction and rejects truncated integers and trailing data', () => {
  const source = Buffer.from('X')
  const target = Buffer.from('YY')
  for (const commands of [
    [0],
    [0x88],
    [0x84],
    [0x85, 89],
    [0x86, 0x83],
    [0x87, 0x80],
    [0x85, 89, 89, 0x80],
  ]) {
    assert.throws(
      () => applyBps(source, makeBps(source, target, Buffer.from(commands)), 2),
      {code: 'REJECT_PATCH'},
    )
  }
})
