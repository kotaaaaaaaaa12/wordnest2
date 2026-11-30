import test from 'node:test';
import assert from 'node:assert/strict';
import { validateSet, portable, parseImport, parseQuizLines, isCorrect, createQuiz, isQuizSet } from '../public/core.js';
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

test('quiz files use readable keys and round-trip through import', () => {
  const file = portable(set);
  assert.deepEqual(Object.keys(file), ['format', 'version', 'kind', 'title', 'questions']);
  assert.equal(file.kind, 'quiz');
  assert.deepEqual(file.questions[0], { question: '血糖値を上げるホルモンは？', answer: 'アドレナリン', explanation: '副腎髄質から分泌' });
  assert.deepEqual(Object.keys(file.questions[1]), ['question', 'answer'], 'empty explanations are left out');
  assert.deepEqual(parseImport(JSON.parse(JSON.stringify(file))), [quiz]);
  assert.equal('kind' in portable({ title: 'W', words: [] }), false);
  assert.ok(Array.isArray(portable({ title: 'W', words: [] }).words));
});

test('import accepts questions without kind, older quiz files, and rejects bad items', () => {
  assert.equal(parseImport({ title: 'Q', questions: [{ question: 'a?', answer: 'b' }] })[0].kind, 'quiz');
  assert.deepEqual(parseImport({ title: 'Old', kind: 'quiz', words: [{ english: 'a?', meaning: 'b' }] })[0].words, [{ english: 'a?', meaning: 'b', explanation: '' }]);
  assert.throws(() => parseImport({ title: 'Q', kind: 'words', questions: [{ question: 'a?', answer: 'b' }] }), /invalidKind/);
  assert.throws(() => parseImport({ title: 'Q', questions: [{ question: 'a?' }] }), /invalidWords/);
});

test('bulk lines accept pipes, full-width pipes, and tab-separated rows', () => {
  const { words, invalid } = parseQuizLines('問1 | 答1 | 解説\n\n問2\t答2\n答えなし\n問3 ｜ 答3');
  assert.deepEqual(words, [
    { english: '問1', meaning: '答1', explanation: '解説' },
    { english: '問2', meaning: '答2', explanation: '' },
    { english: '問3', meaning: '答3', explanation: '' }
  ]);
  assert.deepEqual(invalid, [4]);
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
