/* Run: node tests/session-flow.test.js
   Drives the real js/storage.js and js/app.js with a small DOM stub: saved
   sessions, answer locking, list practices, exam options and old progress. */
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(root, f), 'utf8');

/* One page load. Passing the same store again simulates a reload. */
function open(store = new Map(), { course = 'az900', confirm = () => true } = {}) {
  const clock = { now: 1e12 }, listeners = {}, timers = [], fields = {};
  let nodes = [];
  const app = {
    _html: '',
    get innerHTML() { return this._html; },
    set innerHTML(html) {
      this._html = html;
      nodes = [...html.matchAll(/<(?:button|article)\b[^>]*>/g)].map(([tag]) => ({
        dataset: Object.fromEntries([...tag.matchAll(/data-([a-z-]+)="([^"]*)"/g)].map(m => [m[1].replace(/-(.)/g, (_, c) => c.toUpperCase()), m[2]])),
        disabled: /\sdisabled\b/.test(tag)
      }));
      for (const key of Object.keys(fields)) delete fields[key];
      for (const [, id, body] of html.matchAll(/<select id="(\w+)">(.*?)<\/select>/g)) {
        const options = [...body.matchAll(/<option([^>]*)>([^<]*)/g)].map(m => ({ value: m[1].match(/value="([^"]*)"/)?.[1] ?? m[2], selected: /\bselected\b/.test(m[1]) }));
        fields[id] = { value: (options.find(o => o.selected) || options[0]).value };
      }
      if (html.includes('id="clock"')) fields.clock = { textContent: '' };
    }
  };
  const on = (type, fn) => (listeners[type] ||= new Set()).add(fn), off = (type, fn) => listeners[type]?.delete(fn);
  const document = {
    hidden: false, title: '', body: { dataset: {} }, documentElement: { dataset: {} },
    getElementById: id => id === 'app' ? app : fields[id] || null,
    querySelector: () => null,
    querySelectorAll: sel => { const key = sel.slice(6, -1); return nodes.filter(n => key in n.dataset); },
    addEventListener: on, removeEventListener: off
  };
  class FakeDate extends Date { constructor(...a) { a.length ? super(...a) : super(clock.now); } static now() { return clock.now; } }
  const sandbox = {
    document, confirm, console, Date: FakeDate,
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    setTimeout: fn => timers.push(fn), clearTimeout: id => { if (id) timers[id - 1] = null; },
    addEventListener: on, removeEventListener: off
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  const files = course === 'az900' ? ['courses/az900/config.js', 'courses/az900/questions.js', 'courses/az900/questions-extra.js'] : ['courses/ccar-p/config.js', 'courses/ccar-p/questions.js'];
  for (const f of [...files, 'js/storage.js', 'js/app.js']) vm.runInContext(read(f), sandbox, { filename: f });
  const bank = sandbox.COURSE_QUESTIONS;
  const click = (key, value) => {
    const node = nodes.find(n => n.dataset[key] === value && !n.disabled);
    assert.ok(node, 'Missing button ' + key + '=' + value);
    node.onclick();
  };
  const esc = s => s.replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[m]);
  const page = {
    store, clock, fields, sandbox,
    html: () => app.innerHTML,
    view: v => click('view', v), act: a => click('action', a),
    startTest: id => nodes.find(n => n.dataset.testId === String(id)).onclick(),
    question: () => bank.find(q => app.innerHTML.includes('<div class="question">' + esc(q.question) + '</div>')),
    shown: () => nodes.filter(n => n.dataset.answer).map(n => n.dataset.answer),
    pick: (right = true) => { const q = page.question(); (right ? q.correctAnswers : [q.options.find(o => !q.correctAnswers.includes(o.id)).id]).forEach(id => click('answer', id)); },
    key: (key, extra = {}) => listeners.keydown.forEach(fn => fn({ key, target: { matches: () => false }, ...extra })),
    fire: type => listeners[type]?.forEach(fn => fn({})),
    tick: () => { const due = timers.splice(0).filter(Boolean); timers.length = 0; due.forEach(fn => fn()); return due.length; },
    json: name => JSON.parse(store.get('study_' + (course) + '_' + name) ?? 'null')
  };
  return page;
}
const startExam = (p, count = '30') => { p.view('examSetup'); p.fields.count.value = count; p.act('startExam'); };

/* An exam survives a reload and a menu change; time runs only while it is open. */
{
  let p = open(); startExam(p);
  const first = p.question().id, order = p.shown();
  p.pick(); p.act('next'); p.act('mark');
  const second = p.question().id;
  p.clock.now += 60000; p.fire('pagehide');
  p = open(p.store); p.clock.now += 86400000;
  assert.ok(p.html().includes('Resume session') && p.html().includes('59:00 remaining'), 'A reload offers the exam again with its remaining time');
  p.act('resumeSession');
  assert.equal(p.question().id, second); assert.ok(p.html().includes('⚑ Marked'));
  assert.equal(p.fields.clock.textContent, '59:00', 'Time away is not counted');
  p.act('prev');
  assert.equal(p.question().id, first); assert.deepEqual(p.shown(), order, 'Option order is preserved');
  assert.equal((p.html().match(/class="option selected"/g) || []).length, p.question().correctAnswers.length, 'Answers are preserved');
  p.view('dashboard'); p.clock.now += 3600000; p.act('resumeSession');
  assert.equal(p.fields.clock.textContent, '59:00', 'A menu change pauses the exam');
  for (let i = 0; i < 4; i++) p.act('mark');
  assert.equal(p.tick(), 1, 'Only one clock runs after many renders');
  p.clock.now += 59 * 60000; p.tick();
  assert.ok(p.html().includes('Exam results'), 'The exam ends when time runs out');
  assert.equal(p.json('exam_history').length, 1); assert.equal(p.json('exam_history')[0].timeUsed, 3600);
  assert.equal(p.json('active_session'), null);
  p.view('dashboard'); assert.ok(!p.html().includes('Resume session'));
}
/* Starting something else asks before discarding answers. */
{
  let answer = false; const p = open(undefined, { confirm: () => answer });
  startExam(p); p.pick(); p.view('practiceTests'); p.startTest(1);
  assert.equal(p.json('active_session').kind, 'exam', 'Declining keeps the exam');
  answer = true; p.startTest(1);
  assert.equal(p.json('active_session').kind, 'practice');
}
/* A saved session whose questions left the bank is ignored. */
{
  const store = new Map([['study_az900_active_session', JSON.stringify({ kind: 'exam', ids: ['GONE-1'], answers: {} })]]);
  assert.ok(!open(store).html().includes('Resume session'));
}
/* Checked answers are locked for the keyboard too; first-question arrow is safe. */
{
  const p = open(); p.view('practiceTests'); p.startTest(1);
  p.key('ArrowLeft'); assert.ok(p.html().includes('Question 1 of 10'));
  p.pick(false); p.act('check'); assert.ok(p.html().includes('✕ Incorrect'));
  for (const n of '1234') p.key(n);
  assert.ok(p.html().includes('✕ Incorrect') && !p.html().includes('✓ Correct'));
  p.act('next'); p.key('1', { ctrlKey: true }); assert.ok(!p.html().includes('option selected'), 'Browser shortcuts are not answers');
  for (let i = 0; i < 8; i++) p.act('next');
  p.pick(); p.act('finishPractice');
  assert.equal(p.json('practice_tests')[1].latestScore, 1);
  p.act('reviewPracticeWrong'); p.view('practiceResults'); assert.ok(p.html().includes('Practice Test 1 Complete'), 'Review returns to practice results');
}
/* Bookmarks and mistakes are practiced without touching practice test scores. */
{
  const p = open(); p.view('practiceTests'); p.startTest(1); p.act('bookmark');
  p.view('bookmarks'); p.act('practiceList');
  assert.ok(p.html().includes('Bookmarked questions') && !p.html().includes('undefined'));
  p.pick(); p.act('finishPractice');
  assert.ok(!p.html().includes('undefined')); assert.equal(p.json('practice_tests'), null);
  p.act('retakePractice'); assert.ok(p.html().includes('Question 1 of 1'), 'Retake works');
}
{
  const id = 'AZ900-CLOU-001', store = new Map([['study_az900_question_history', JSON.stringify({ [id]: { attempts: 3, correct: 1, incorrect: 2, lastResult: 'correct' } })]]);
  const p = open(store); p.view('mistakes'); assert.ok(p.html().includes('1 question available.'));
  p.act('practiceList'); assert.equal(p.question().id, id, 'The practice has the listed questions');
}
/* Exam options and the marked count. */
{
  const p = open(); p.view('examSetup'); p.fields.count.value = '30'; p.fields.randomAnswers.value = 'no'; p.act('startExam');
  for (let i = 0; i < 30; i++) {
    assert.deepEqual(p.shown(), Array.from(p.question().options, o => o.id), 'Options keep their order when randomizing is off');
    p.pick(); if (i < 29) p.act('next');
  }
  p.act('mark'); p.act('mark'); p.act('submit');
  assert.ok(p.html().includes('Exam results'), 'An unmarked question does not hold the exam');
}
{
  const p = open(new Map([['study_az900_settings', JSON.stringify({ randomizeAnswers: false })]]));
  p.view('examSetup'); assert.equal(p.fields.randomAnswers.value, 'no', 'Exam setup follows the saved setting');
}
/* Progress saved by the previous version is read and left as it was. */
for (const [course, key] of [['az900', 'practice_tests'], ['ccar-p', 'practice_tests_v3']]) {
  const old = {
    [key]: JSON.stringify({ 1: { testId: 1, completed: true, attempts: 2, latestScore: 8, bestScore: 9, latestPercentage: 80, bestPercentage: 90, attemptHistory: [] }, undefined: { completed: true, attempts: 1 } }),
    exam_history: JSON.stringify([{ date: '2026-11-01', score: 84, correct: 42, total: 50, timeUsed: 900, domainScores: [] }]),
    bookmarks: JSON.stringify([course === 'az900' ? 'AZ900-CLOU-001' : 'CCARP-001']),
    question_history: JSON.stringify({ [course === 'az900' ? 'AZ900-CLOU-001' : 'CCARP-001']: { attempts: 1, correct: 0, incorrect: 1, lastResult: 'incorrect' } })
  };
  const p = open(new Map(Object.entries(old).map(([k, v]) => ['study_' + course + '_' + k, v])), { course });
  assert.ok(p.html().includes('<strong>84%</strong>') && p.html().includes('<b>1 / ') && p.html().includes('<b>90%</b>'));
  startExam(p); p.pick(); p.view('dashboard');
  for (const [k, v] of Object.entries(old)) assert.equal(p.store.get('study_' + course + '_' + k), v, k + ' unchanged');
}
console.log('PASS: saved sessions, single clock, locked answers, list practices, exam options and existing progress.');
