/* Run: node tests/question-import.test.js
   Private question files: validation, practice-score safety and no published questions. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');
const ctx = { window: {} };
vm.createContext(ctx);
for (const f of ['courses/terraform-004/config.js', 'js/question-import.js']) vm.runInContext(read(f), ctx, { filename: f });
const cfg = ctx.window.COURSE_CONFIG, { parse, changedTests } = ctx.window.QuestionImport;

const question = (n, extra = {}) => ({
  id: 'TF-' + n, domain: 'workflow', topic: 'Init', difficulty: 'easy', type: 'single-choice', question: 'Sample ' + n + '?',
  options: [{ id: 'A', text: 'one' }, { id: 'B', text: 'two' }], correctAnswers: ['A'],
  explanation: 'Because.', optionExplanations: { A: 'Yes.', B: 'No.' }, ...extra
});
const file = (questions, extra = {}) => JSON.stringify({ format: 'study-question-bank', version: 1, course: 'terraform-004', questions, ...extra });
const errors = (...args) => Array.from(parse(file(...args), cfg).errors);

const good = parse('\uFEFF' + file([question(1, { visual: { type: 'x' }, reference: 'Doc' }), question(2)]), cfg);
assert.equal(good.errors.length, 0);
assert.equal(good.questions.length, 2);
assert.equal(good.questions[0].reference, 'Doc');
assert.ok(!('visual' in good.questions[0]), 'Unknown fields are dropped');

assert.match(parse('{oops', cfg).errors[0], /valid JSON/);
assert.match(parse('null', cfg).errors[0], /not a question file/);
assert.match(errors([question(1)], { course: 'az900' })[0], /another course/);
assert.match(errors([])[0], /no questions/);
for (const [extra, pattern] of [
  [{ id: 'a"b' }, /needs an id/], [{ domain: 'nope' }, /domain/], [{ type: 'essay' }, /type/],
  [{ difficulty: '"><img>' }, /difficulty/], [{ topic: '' }, /topic/], [{ explanation: '' }, /explanation/], [{ reference: {} }, /not text/],
  [{ options: [{ id: '"', text: 'x' }, { id: 'B', text: 'y' }] }, /valid id/],
  [{ optionExplanations: { A: 'Yes.' } }, /without explanation/],
  [{ correctAnswers: ['C'] }, /answer key/], [{ correctAnswers: ['A', 'B'] }, /not multiple-choice/]
]) assert.match(errors([question(1, extra)])[0], pattern);
assert.match(errors([question(1), question(1)])[0], /repeats an id/);
const partial = parse(file([question(1), null]), cfg);
assert.equal(partial.questions, undefined, 'One bad question rejects the whole file');

const list = n => Array.from({ length: n }, (_, i) => question(i));
assert.deepEqual(Array.from(changedTests(list(20), list(30), 10)), [], 'Adding at the end keeps scores');
assert.deepEqual(Array.from(changedTests(list(25), list(30), 10)), [3], 'A partial last test that grows changes');
assert.deepEqual(Array.from(changedTests(list(20), list(20).reverse(), 10)), [1, 2]);

assert.deepEqual(fs.readdirSync(path.join(root, 'courses/terraform-004')), ['config.js'], 'Terraform questions must stay out of the repository');
assert.match(read('.gitignore'), /^\*\.questions\.json$/m);
console.log('PASS: private question files are validated and stay out of the repository.');
