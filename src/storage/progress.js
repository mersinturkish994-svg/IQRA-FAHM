const key = 'iqf.progress'

export function storage(backend, lessons) {
  const ids = new Set(Object.values(lessons).flatMap(l => l.questions.map(q => q.id)))

  function parse(raw) {
    const data = JSON.parse(raw)
    if (data?.version !== 1 || Object.keys(data).length !== 2 ||
        !Array.isArray(data.done) || data.done.length !== new Set(data.done).size ||
        !data.done.every(id => ids.has(id))) throw new Error('Некорректный прогресс')
    return data
  }

  function restore(raw) {
    const data = parse(raw)
    backend.setItem(key, JSON.stringify(data))
    return data
  }

  return {
    load() {
      const raw = backend.getItem(key)
      return raw === null ? {version: 1, done: []} : parse(raw)
    },
    parse, restore,
    save: data => restore(JSON.stringify(data))
  }
}
