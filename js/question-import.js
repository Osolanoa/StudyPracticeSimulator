/* Private question files. A course with `importable: true` in js/loader.js has no
   questions in this repository: the learner picks a JSON file, which is checked and
   kept only in this browser (IndexedDB). Nothing is uploaded.
   See docs/question-schema.md, "Private question files". */
(function () {
  'use strict';
  const FORMAT = 'study-question-bank', DB = 'study_question_banks', STORE = 'banks';
  const TYPES = ['single-choice', 'multiple-choice', 'yes-no', 'scenario'];
  const DIFFICULTIES = ['easy', 'medium', 'hard'];
  const TEXTS = ['topic', 'explanation', 'keyClue', 'mentalModel', 'examTip', 'reference'];
  const MAX_BYTES = 20 * 1024 * 1024;
  const esc = value => String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const isText = value => typeof value === 'string' && value.trim() !== '';
  const metaKey = id => 'study_' + id + '_bank_meta';

  function run(mode, action) {
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(DB, 1);
      open.onupgradeneeded = () => open.result.createObjectStore(STORE);
      open.onerror = () => reject(open.error);
      open.onsuccess = () => {
        const db = open.result, tx = db.transaction(STORE, mode), request = action(tx.objectStore(STORE));
        tx.oncomplete = () => { db.close(); resolve(request.result); };
        tx.onerror = tx.onabort = () => { db.close(); reject(tx.error || request.error); };
      };
    });
  }

  /* The landing page needs the question count before IndexedDB answers. */
  function meta(id) { try { return JSON.parse(localStorage.getItem(metaKey(id))); } catch (_) { return null; } }

  async function get(id) {
    const questions = await run('readonly', store => store.get(id));
    if (Array.isArray(questions) && questions.length) return questions;
    localStorage.removeItem(metaKey(id));
    return null;
  }

  function checkQuestion(q, domains, seen) {
    if (!q || typeof q !== 'object') return 'is not a question';
    if (typeof q.id !== 'string' || !/^[\w-]+$/.test(q.id)) return 'needs an id made of letters, numbers, - or _';
    if (seen.has(q.id)) return 'repeats an id';
    if (!domains.includes(q.domain)) return 'has an unknown domain';
    if (!TYPES.includes(q.type)) return 'has an unknown type';
    if (!DIFFICULTIES.includes(q.difficulty)) return 'needs a difficulty: easy, medium or hard';
    if (!isText(q.question)) return 'has no question text';
    if (TEXTS.some(key => q[key] !== undefined && typeof q[key] !== 'string')) return 'has a text field that is not text';
    if (!isText(q.topic)) return 'has no topic';
    if (!isText(q.explanation)) return 'has no explanation';
    if (!Array.isArray(q.options) || q.options.length < 2) return 'needs at least two options';
    if (!q.options.every(o => o && /^[A-Za-z0-9]{1,3}$/.test(o.id) && isText(o.text))) return 'has an option without a valid id or text';
    const ids = q.options.map(o => String(o.id));
    if (new Set(ids).size !== ids.length) return 'repeats an option id';
    if (!ids.every(id => isText(q.optionExplanations?.[id]))) return 'has an option without explanation';
    const answers = q.correctAnswers;
    if (!Array.isArray(answers) || !answers.length || new Set(answers).size !== answers.length || !answers.every(a => ids.includes(a))) return 'has an invalid answer key';
    if (q.type !== 'multiple-choice' && answers.length !== 1) return 'has several answers but is not multiple-choice';
    return null;
  }

  /* Accepts the whole file or nothing, and keeps only known text fields. */
  function parse(text, course) {
    let data;
    try { data = JSON.parse(String(text).replace(/^\uFEFF/, '')); } catch (_) { return { errors: ['This is not a valid JSON file.'] }; }
    if (!data || data.format !== FORMAT || data.version !== 1) return { errors: ['This is not a question file for this simulator.'] };
    if (data.course !== course.id) return { errors: ['This file belongs to another course.'] };
    if (!Array.isArray(data.questions) || !data.questions.length) return { errors: ['The file has no questions.'] };
    const domains = course.domains.map(d => d.id), seen = new Set(), errors = [], questions = [];
    data.questions.forEach((q, i) => {
      const problem = checkQuestion(q, domains, seen);
      if (problem) { errors.push('Question ' + (i + 1) + (isText(q?.id) ? ' (' + q.id + ')' : '') + ' ' + problem + '.'); return; }
      seen.add(q.id);
      const clean = {
        id: q.id, domain: q.domain, type: q.type, difficulty: q.difficulty, question: q.question,
        options: q.options.map(o => ({ id: String(o.id), text: o.text })), correctAnswers: [...q.correctAnswers],
        optionExplanations: Object.fromEntries(q.options.map(o => [o.id, q.optionExplanations[o.id]]))
      };
      TEXTS.forEach(key => { if (q[key]) clean[key] = q[key]; });
      questions.push(clean);
    });
    return errors.length ? { errors } : { errors, questions };
  }

  /* Practice scores are stored by test number, so they only stay valid while that test has the same questions. */
  function changedTests(before, after, size) {
    const group = (list, n) => list.slice((n - 1) * size, n * size).map(q => q.id).join();
    return Array.from({ length: Math.ceil(before.length / size) }, (_, i) => i + 1).filter(n => group(before, n) !== group(after, n));
  }

  async function save(course, questions, before) {
    await run('readwrite', store => store.put(questions, course.id));
    localStorage.setItem(metaKey(course.id), JSON.stringify({ count: questions.length, importedAt: new Date().toISOString() }));
    const changed = changedTests(before || [], questions, course.questionsPerPractice), key = 'study_' + course.id + '_practice_tests';
    if (changed.length) {
      let records = {};
      try { records = JSON.parse(localStorage.getItem(key)) || {}; } catch (_) {}
      changed.forEach(n => delete records[n]);
      localStorage.setItem(key, JSON.stringify(records));
    }
    navigator.storage?.persist?.().catch(() => {});
  }

  /* No accept filter: some phones grey out .json files when it is set.
     onDone runs after an import or, when questions already exist, after Cancel. */
  function screen({ course, current, onDone, onExit }) {
    const app = document.getElementById('app');
    document.body.dataset.cosmicView = 'course';
    document.documentElement.lang = 'en';
    document.title = course.shortName + ' Practice Simulator';
    let pending = null;
    app.innerHTML = '<main id="main" class="content bank-import"><h1>' + esc(course.name) + '</h1>' +
      '<section class="card"><h2>' + (current ? 'Replace your question file' : 'Import your question file') + '</h2>' +
      '<p>The questions for this course are not published on this site. Choose your private file: it is kept only in this browser and is not uploaded.</p>' +
      (current ? '<p class="muted">' + current.length + ' questions are loaded now.</p>' : '') +
      '<p><label class="field" for="bankFile">Question file (.json)</label><input id="bankFile" type="file"></p>' +
      '<div id="bankStatus" role="status"></div>' +
      '<div class="actions"><button class="btn" id="bankImport" disabled>Import questions</button><button class="btn secondary" id="bankBack">' + (current ? 'Cancel' : 'All Courses') + '</button></div></section></main>';
    const el = id => document.getElementById(id), input = el('bankFile'), status = el('bankStatus'), button = el('bankImport');
    const fail = errors => {
      status.innerHTML = '<p class="notice"><b>The file was not imported.</b></p><ul>' + errors.slice(0, 5).map(e => '<li>' + esc(e) + '</li>').join('') + '</ul>' +
        (errors.length > 5 ? '<p>And ' + (errors.length - 5) + ' more problems.</p>' : '');
    };
    input.onchange = async () => {
      pending = null; button.disabled = true; status.innerHTML = '';
      const file = input.files[0];
      if (!file) return;
      if (file.size > MAX_BYTES) return fail(['The file is larger than 20 MB.']);
      let text;
      try { text = await file.text(); } catch (_) { return fail(['The file could not be read.']); }
      if (input.files[0] !== file) return;
      const result = parse(text, course);
      if (result.errors.length) return fail(result.errors);
      pending = result.questions; button.disabled = false;
      const lost = changedTests(current || [], pending, course.questionsPerPractice).length;
      status.innerHTML = '<p class="notice">' + pending.length + ' questions ready to import.' +
        (lost ? ' The questions in ' + lost + ' practice test' + (lost === 1 ? '' : 's') + ' change, so any scores saved for ' + (lost === 1 ? 'it' : 'them') + ' will be cleared. Question history, bookmarks and exams stay.' : '') + '</p>';
    };
    button.onclick = async () => {
      if (!pending) return;
      button.disabled = true;
      try { await save(course, pending, current); } catch (_) { return fail(['This browser could not save the questions. Check that it is not in private mode and has free space.']); }
      onDone();
    };
    el('bankBack').onclick = current ? onDone : onExit;
  }

  window.QuestionImport = { get, meta, parse, changedTests, screen };
})();
