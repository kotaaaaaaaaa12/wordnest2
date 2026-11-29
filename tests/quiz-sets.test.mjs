import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSet, portable, isCorrect, createQuiz, isQuizSet } from '../public/core.js';
import { sourceQuestions, quizFromPool, canMultipleChoice } from '../public/personal.js';

const quiz = validateSet({ title: '生理学', kind: 'quiz', words: [
  { english: '血糖値を上げるホルモンは？', meaning: 'アドレナリン', explanation: '副腎髄質から分泌' },
  { english: '血糖値を下げるホルモンは？', meaning: 'インスリン' },
  { english: '成長を促すホルモンは？', meaning: '成長ホルモン' },
  { english: '代謝を高めるホルモンは？', meaning: 'チロキシン' },
  { english: 'ストレスで増えるホルモンは？', meaning: 'コルチゾール' }
] });
const set = { ...quiz, id: 'quiz-1' };
const answers = [...new Set(set.words.map(word => word.meaning))];

test('set type is validated, optional, and only stored for quiz sets', () => {
  assert.equal(quiz.kind, 'quiz');
  assert.equal(isQuizSet(quiz), true);
  const words = validateSet({ title: 'Words', words: [{ english: 'achieve', meaning: '達成する' }] });
  assert.equal('kind' in words, false);
  assert.equal('kind' in validateSet({ title: 'Words', kind: 'words', words: [{ english: 'a', meaning: 'b' }] }), false);
  assert.throws(() => validateSet({ title: 'x', kind: 'bogus', words: [] }), /invalidKind/);
});

test('export keeps the quiz type and leaves word sets unchanged', () => {
  assert.equal(portable(set).kind, 'quiz');
  assert.equal('kind' in portable({ title: 'W', words: [] }), false);
  assert.equal(validateSet(portable(set)).kind, 'quiz');
});

test('multiple choice asks question -> answer with four options', () => {
  const pool = sourceQuestions([set], 'en-ja');
  assert.equal(pool.length, 5);
  assert.ok(pool.every(question => question.quizKind));
  const question = pool.find(item => item.prompt === '血糖値を上げるホルモンは？');
  assert.equal(question.answer, 'アドレナリン');
  assert.ok(canMultipleChoice(pool, answers));
  for (const item of quizFromPool(pool, 'en-ja', 5, answers, set.words.map(word => ({ ...word, setId: set.id })))) {
    assert.equal(item.options.length, 4);
    assert.ok(item.options.includes(item.answer));
  }
});

test('typed answers also ask question -> answer, with simple exact matching', () => {
  const pool = sourceQuestions([set], 'ja-en');
  const question = pool.find(item => item.prompt === '血糖値を上げるホルモンは？');
  assert.ok(question);
  assert.equal(question.answer, 'アドレナリン');
  assert.equal(isCorrect(question, 'アドレナリン', 'ja-en'), true);
  assert.equal(isCorrect(question, '　アドレナリン ', 'ja-en'), true);
  assert.equal(isCorrect(question, 'インスリン', 'ja-en'), false);
  assert.equal(question.explanation, '副腎髄質から分泌');
  assert.equal(question.wordRefs[0].english, '血糖値を上げるホルモンは？');
  assert.ok(createQuiz(set, 'ja-en', 3).every(item => item.prompt.endsWith('は？')));
});

test('word sets keep their original directions', () => {
  const words = { id: 'w', title: 'W', words: [{ english: 'achieve', meaning: '達成する' }] };
  const typed = sourceQuestions([words], 'ja-en')[0];
  assert.equal(typed.prompt, '達成する');
  assert.equal(typed.answer, 'achieve');
  assert.equal(typed.quizKind, undefined);
});
