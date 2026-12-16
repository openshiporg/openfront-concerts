// Run from the repository root with node --test tests/camera-lifecycle.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const { readFileSync } = require('node:fs')
const { runInNewContext } = require('node:vm')
const ts = require('typescript')

function deferred() {
  let resolve, reject
  const promise = new Promise((yes, no) => { resolve = yes; reject = no })
  return { promise, resolve, reject }
}

// Drive the component's actual effect and cleanup, not a camera or a rendered UI.
const source = readFileSync('features/platform/door/components/CameraScan.tsx', 'utf8')
const start = source.indexOf('React.useEffect(() => {\n    if (!on)')
const end = source.indexOf('}, [on]);', start)
assert.ok(start >= 0 && end > start)
const effect = ts.transpile(source.slice(start, end + 9), { target: ts.ScriptTarget.ES2022 })
const flush = () => new Promise(resolve => setImmediate(resolve))

function camera() {
  const grant = deferred(), frame = deferred()
  const log = { tracks: 0, codes: [], timers: 0, errors: [], frames: 0 }
  const stream = { getTracks: () => [{ stop() { log.tracks++ } }] }
  let stop
  runInNewContext(effect, {
    React: { useEffect: fn => { stop = fn() } }, on: true,
    makeDetector: async () => () => { log.frames++; return frame.promise },
    navigator: { mediaDevices: { getUserMedia: () => grant.promise } },
    video: { current: { play: async () => {} } }, paused: { current: false },
    handler: { current: value => log.codes.push(value) },
    setTimeout: () => ++log.timers, clearTimeout: () => {},
    setError: error => log.errors.push(error), setOn: () => {},
  })
  return { stop, log, frame, grant, stream }
}

test('stop before permission resolves releases the late stream', async () => {
  const c = camera()
  await flush()
  c.stop()
  c.grant.resolve(c.stream)
  await flush()
  assert.equal(c.log.tracks, 1)
  assert.equal(c.log.frames, 0)
})

test('a late permission denial cannot change a closed camera', async () => {
  const c = camera()
  await flush()
  c.stop()
  c.grant.reject({ name: 'NotAllowedError' })
  await flush()
  assert.deepEqual(c.log.errors, [])
})

for (const stopped of [true, false]) {
  test(stopped ? 'no scan or timer after stop during detection' : 'active scan emits once and schedules another frame', async () => {
    const c = camera()
    c.grant.resolve(c.stream)
    await flush()
    assert.equal(c.log.frames, 1)
    if (stopped) c.stop()
    c.frame.resolve([' ABC ', 'ABC'])
    await flush()
    if (!stopped) c.stop()
    assert.deepEqual(c.log.codes, stopped ? [] : ['ABC'])
    assert.equal(c.log.timers, stopped ? 0 : 1)
    assert.equal(c.log.tracks, 1)
  })
}
