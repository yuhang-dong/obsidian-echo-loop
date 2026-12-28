import test from 'node:test'
import assert from 'node:assert/strict'
import { parseQuestions } from './questions'
import { questionMessages } from './questionPrompt'

const choice = {
  kind: 'choice',
  prompt: '选出正确的英文',
  stem: '城市慢慢醒来。',
  options: ['The city wake slowly.', 'The city wakes slowly.', 'The city woke slowly.'],
  answer: 1,
  explanation: 'the city 是第三人称单数，动词加 -s。',
  focus: 'wakes',
}
const listening = {
  kind: 'listening',
  prompt: '听录音，选出你听到的英文',
  audioText: 'The city wakes slowly.',
  options: ['The city wake slowly.', 'The city wakes slowly.'],
  answer: 1,
  explanation: '听到的是 wakes。',
  focus: 'wakes',
}
const fill = {
  kind: 'fill',
  prompt: '把空格里缺少的词或短语填上',
  stem: 'There are lots of apps ___ .',
  answers: ['for that'],
  explanation: '表示“为此”用 for that。',
  focus: 'for that',
}
const translate = {
  kind: 'translate',
  prompt: '把下面的中文翻译成英文，必须用到 for that',
  stem: '这些方面有很多应用。',
  mustUse: ['for that'],
  reference: 'There are lots of apps for that.',
  answers: ['There are lots of apps for that.'],
  explanation: 'for that 表示“针对那件事”。',
  focus: 'for that',
}
const correct = {
  kind: 'correct',
  prompt: '下面这句有错，写出改正后的句子',
  stem: 'There are lots of apps about these aspects.',
  answers: ['There are lots of apps for that.'],
  explanation: 'about these aspects 是生造搭配。',
  focus: 'for that',
}
const dictation = {
  kind: 'dictation',
  prompt: '听录音，写出你听到的句子',
  audioText: 'There are lots of apps for that.',
  answers: ['There are lots of apps for that.'],
  explanation: '整句听写。',
  focus: 'for that',
}
const analysis = {
  focus: ['for that'],
  note: 'about these aspects 是生造搭配，表示“为此”要用 for that。',
}

test('prompt asks for diagnosis first, a varied batch and a production question', () => {
  const messages = questionMessages('**中译英**\n城市慢慢醒来。', 3)
  assert.equal(messages.length, 2)
  assert.equal(messages[0]?.role, 'system')
  const system = messages[0]?.content ?? ''
  assert.match(system, /恰好 3 道题/)
  assert.match(system, /第一步：诊断/)
  assert.match(system, /for that/)
  assert.match(system, /至少用 2 种题型/)
  assert.match(system, /产出型/)
  assert.match(system, /translate 中译英/)
  assert.match(system, /不要直接透露答案或 focus/)
  assert.equal(messages[1]?.role, 'user')
  assert.match(messages[1]?.content ?? '', /\*\*中译英\*\*/)
})

test('parses all six question kinds and the analysis', () => {
  const batch = parseQuestions({
    analysis,
    questions: [choice, listening, fill, translate, correct, dictation],
  })
  assert.equal(batch.questions.length, 3)
  assert.deepEqual(batch.analysis, analysis)
  assert.deepEqual(batch.questions.map((question) => question.kind), ['choice', 'listening', 'fill'])
  const parsedFill = batch.questions[2]
  assert.equal(parsedFill?.kind, 'fill')
  assert.deepEqual(parsedFill?.kind === 'fill' ? parsedFill.answers : [], ['for that'])
})

test('parses each kind when it is part of the first batch', () => {
  const kinds = [fill, translate, correct, dictation]
  for (const fixture of kinds) {
    const batch = parseQuestions({ analysis, questions: [fixture] })
    assert.equal(batch.questions[0]?.kind, fixture.kind)
  }
  const translateBatch = parseQuestions({ questions: [translate] })
  const parsedTranslate = translateBatch.questions[0]
  assert.equal(parsedTranslate?.kind, 'translate')
  if (parsedTranslate?.kind === 'translate') {
    assert.deepEqual(parsedTranslate.mustUse, ['for that'])
    assert.equal(parsedTranslate.reference, 'There are lots of apps for that.')
  }
})

test('accepts a bare array and letter answers', () => {
  const batch = parseQuestions([{ ...choice, answer: 'B' }])
  assert.equal(batch.questions[0]?.kind, 'choice')
  if (batch.questions[0]?.kind === 'choice') assert.equal(batch.questions[0].answer, 1)
  const letter = parseQuestions([{ ...choice, answer: 'b.' }])
  if (letter.questions[0]?.kind === 'choice') assert.equal(letter.questions[0].answer, 1)
})

test('drops broken questions instead of failing the batch', () => {
  const batch = parseQuestions({
    questions: [
      { ...choice, options: ['only one'], answer: 0 },
      { ...fill, answers: [] },
      { ...translate, reference: '', answers: [], mustUse: [] },
      { ...correct, stem: '' },
      { ...dictation, audioText: '', answers: [] },
      { ...choice, answer: 9 },
      { ...choice, kind: 'essay' },
      choice,
    ],
  })
  assert.equal(batch.questions.length, 1)
  assert.equal(batch.questions[0]?.kind, 'choice')
})

test('listening without audioText falls back to its correct option', () => {
  const { audioText, ...withoutAudio } = listening
  const batch = parseQuestions([withoutAudio])
  const parsed = batch.questions[0]
  assert.equal(parsed?.kind, 'listening')
  if (parsed?.kind === 'listening') assert.equal(parsed.audioText, 'The city wakes slowly.')
})

test('dictation falls back to its answer and translate falls back to its reference', () => {
  const { audioText, ...dictationWithoutAudio } = dictation
  const parsedDictation = parseQuestions([dictationWithoutAudio]).questions[0]
  assert.equal(parsedDictation?.kind, 'dictation')
  if (parsedDictation?.kind === 'dictation') {
    assert.equal(parsedDictation.audioText, 'There are lots of apps for that.')
    assert.deepEqual(parsedDictation.answers, ['There are lots of apps for that.'])
  }
  const translateWithoutAnswers = parseQuestions([{ ...translate, answers: [] }]).questions[0]
  assert.equal(translateWithoutAnswers?.kind, 'translate')
  if (translateWithoutAnswers?.kind === 'translate') {
    assert.deepEqual(translateWithoutAnswers.answers, ['There are lots of apps for that.'])
  }
})

test('fill defaults prompt and stem, and focus falls back to the analysis', () => {
  const batch = parseQuestions({
    analysis,
    questions: [{ ...fill, prompt: '', stem: undefined, focus: '' }],
  })
  const question = batch.questions[0]
  assert.equal(question?.prompt, '把空格里缺少的词或短语填上')
  assert.equal(question?.stem, '')
  assert.equal(question?.focus, 'for that')
})

test('keeps at most one batch of three questions', () => {
  const batch = parseQuestions({ questions: [choice, choice, choice, choice] })
  assert.equal(batch.questions.length, 3)
})

test('throws when there is no usable question', () => {
  assert.throws(() => parseQuestions({ nope: true }))
  assert.throws(() => parseQuestions([{ kind: 'choice' }]))
})
