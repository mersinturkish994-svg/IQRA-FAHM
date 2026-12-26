export function current(lesson, progress) {
  return lesson.questions.find(q => !progress.done.includes(q.id))
}

export function answer(progress, question, choice) {
  if (choice !== question.answer || progress.done.includes(question.id)) return progress
  return {...progress, done: [...progress.done, question.id]}
}
