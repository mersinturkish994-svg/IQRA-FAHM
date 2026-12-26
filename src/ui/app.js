import {lessons, mountMedia} from '../../content/demo.js'
import {current, answer} from '../learning/engine.js'
import {storage} from '../storage/progress.js'

const el = selector => document.querySelector(selector)
const renderers = new Map() // audio, articulation
const getStore = () => storage(window.localStorage, lessons)
let progress = {version: 1, done: []}
let track = 'iqra'
let completed = false
let loaded = false
try {
  progress = getStore().load()
  loaded = true
} catch {
  el('#warning').textContent = 'Хранилище недоступно или повреждено. Изменения только в памяти.'
}

function persist(data) {
  progress = data
  try {
    const store = getStore()
    // Never overwrite unreadable data. Preserve previous answers after access returns.
    if (!loaded) {
      const previous = store.load()
      progress = {...data, done: [...new Set([...previous.done, ...data.done])]}
      loaded = true
    }
    store.save(progress)
    el('#warning').textContent = ''
  } catch {
    el('#warning').textContent = 'Изменения только в памяти. Скачайте копию перед закрытием.'
  }
}

function updateCount(lesson) {
  const total = lesson.questions.length
  const solved = lesson.questions.filter(q => progress.done.includes(q.id)).length
  el('#count').textContent = 'УРОК 01 · Решено ' + solved + ' из ' + total
  el('progress').max = total
  el('progress').value = solved
}

function render() {
  const lesson = lessons[track]
  const q = current(lesson, progress)
  completed = !q
  for (const id of Object.keys(lessons))
    el('#' + id).setAttribute('aria-pressed', id === track)
  updateCount(lesson)
  el('h1').textContent = lesson.title
  el('#symbol').textContent = q?.text ?? '✓'
  mountMedia(el('#media'), q?.media ?? [], renderers)
  el('h2').textContent = q ? lesson.prompt : 'Урок завершён!'
  el('#feedback').textContent = ''
  el('#options').replaceChildren()
  el('#next').hidden = !!q
  el('#next').textContent = q ? 'Дальше →' : 'Повторить урок'
  if (!q) return

  lesson.choices.forEach((label, index) => {
    const button = document.createElement('button')
    button.textContent = label
    button.onclick = () => {
      const updated = answer(progress, q, index)
      if (updated === progress) {
        button.dataset.state = 'wrong'
        el('#feedback').textContent = label + ' — неверно. ' + q.hint + ' Попробуйте ещё раз.'
        return
      }
      persist(updated)
      updateCount(lesson)
      button.dataset.state = 'right'
      for (const option of el('#options').children) option.disabled = true
      el('#feedback').textContent = 'Верно! ' + label + '.'
      el('#next').hidden = false
      el('#next').focus()
    }
    el('#options').append(button)
  })
}

for (const id of Object.keys(lessons)) {
  el('#' + id).onclick = () => { track = id; render() }
}
el('#next').onclick = () => {
  if (completed) {
    const ids = lessons[track].questions.map(q => q.id)
    persist({...progress, done: progress.done.filter(id => !ids.includes(id))})
  }
  render()
  el('h1').focus()
}

el('#save').onclick = () => {
  const link = document.createElement('a')
  link.download = 'iqf-progress.json'
  link.href = URL.createObjectURL(new Blob([JSON.stringify(progress)], {type:'application/json'}))
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}
el('#open').onclick = () => el('input').click()
el('input').onchange = async event => {
  const [file] = event.target.files
  event.target.value = ''
  if (!file) return
  try {
    if (file.size > 65536) throw new Error()
    const raw = await file.text()
    const store = getStore()
    const data = store.parse(raw)
    if (!confirm('Заменить текущий прогресс? Решено в копии — ' + data.done.length)) return
    progress = store.restore(raw)
    loaded = true
    el('#warning').textContent = ''
    el('#result').textContent = 'Прогресс восстановлен.'
    render()
  } catch {
    el('#result').textContent = 'Импорт не выполнен. Проверьте файл и доступ к хранилищу.'
  }
}

render()

const offline = el('#offline')
const unavailable = 'Офлайн-режим недоступен'
const workers = navigator.serviceWorker

let pending
function checkOffline() {
  pending?.close()
  const worker = workers.controller
  if (!worker) {
    offline.textContent = unavailable
    return
  }
  offline.textContent = 'Проверяем офлайн-режим…'
  const {port1, port2} = new MessageChannel()
  pending = port1
  function finish(ready) {
    port1.close()
    clearTimeout(timer)
    if (pending === port1 && worker === workers.controller)
      offline.textContent = ready ? 'Доступно без интернета' : unavailable
  }
  const timer = setTimeout(() => finish(false), 5000)
  port1.onmessage = ({data}) => finish(data === true)
  try { worker.postMessage('check-shell', [port2]) }
  catch { finish(false) }
}

offline.textContent = unavailable
if (workers) {
  offline.textContent = 'Проверяем офлайн-режим…'
  workers.addEventListener('controllerchange', checkOffline)
  window.addEventListener('focus', checkOffline)
  window.addEventListener('offline', checkOffline)
  workers.register('./sw.js').then(registration => {
    const installing = registration.installing
    if (workers.controller || !installing) return checkOffline()
    installing.addEventListener('statechange', () => {
      if (installing.state === 'redundant') checkOffline()
    })
  }).catch(() => { offline.textContent = unavailable })
}
