import test from 'node:test'
import assert from 'node:assert/strict'
import {lessons, mountMedia} from '../content/demo.js'
import {answer, current} from '../src/learning/engine.js'
import {storage} from '../src/storage/progress.js'

const empty = {version:1, done:[]}
const first = current(lessons.iqra, empty)
const solved = answer(empty, first, 1)
test('incorrect answer leaves question available', () => {
  assert.equal(current(lessons.iqra, answer(empty, first, 0)), first)
})
test('correct answer once, independent tracks', () => {
  assert.deepEqual(solved.done, ['ba'])
  assert.equal(answer(solved, first, 1), solved)
  assert.equal(current(lessons.iqra, solved).id, 'ta')
  assert.equal(current(lessons.fahm, solved).id, 'book')
})
test('restore, reload and reject invalid backups atomically', () => {
  let raw = null
  const backend = {getItem:()=>raw, setItem:(_, value)=>{ raw = value }}
  const store = storage(backend, lessons)
  assert.deepEqual(store.load(), empty)
  store.save(solved)
  const backup = raw
  store.save(empty)
  store.restore(backup)
  for (const bad of ['{','null','{}', '{"version":2,"done":[]}',
    ...[['ba','ba'],['unknown'],null,'ba'].map(done=>JSON.stringify({version:1,done}))]) {
    assert.throws(()=>store.restore(bad))
    assert.deepEqual(storage(backend, lessons).load(), solved)
  }
})
test('unverified media stays hidden', () => {
  mountMedia({replaceChildren(){}}, [{kind:'audio',url:'sample'}], new Map([['audio',assert.fail]]))
})
