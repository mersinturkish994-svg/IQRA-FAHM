export const metadata = {
  source: 'Авторский демонстрационный набор IQF',
  version: 1, license: null, reviewer: null, verified: false
}

// Each media entry requires its own provenance, independent of the lesson.
export function mountMedia(container, media, renderers) {
  container.replaceChildren()
  for (const item of media) {
    const {source, version, license, reviewer, verified} = item
    if (verified === true && source && version && license && reviewer && item.url)
      renderers.get(item.kind)?.(container, item)
  }
}

export const lessons = {
  iqra: {
    title: 'Знакомство с буквами',
    prompt: 'Как называется эта буква?',
    choices: ['Алиф', 'Ба', 'Та'],
    questions: [
      {id: 'ba', text: 'ب', answer: 1, hint: 'У ба одна точка снизу.'},
      {id: 'ta', text: 'ت', answer: 2, hint: 'У та две точки сверху.'}
    ]
  },
  fahm: {
    title: 'Первые слова',
    prompt: 'Что означает это слово?',
    choices: ['Дом', 'Книга', 'Вода'],
    questions: [
      {id: 'book', text: 'كِتَاب', answer: 1, hint: 'У этого предмета есть страницы.'},
      {id: 'house', text: 'بَيْت', answer: 0, hint: 'В нём можно жить.'}
    ]
  }
}
