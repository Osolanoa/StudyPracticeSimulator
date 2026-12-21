(function () {
  const courseId = String((window.COURSE_CONFIG || {}).id || window.STUDY_COURSE_ID || 'default')
    .toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  /* El banco MEP 2025–2026 usa almacenamiento independiente: conserva el historial antiguo sin mezclarlo. */
  const prefix = 'study_' + courseId + (courseId === 'matematicas-9-mep' ? '_v2' : '') + '_';
  const names = ['stats', 'history', 'bookmarks', 'exams', 'practiceTests', 'practiceTestsV2', 'practiceTestsV3', 'activeSession', 'settings'];
  const KEYS = Object.fromEntries(names.map(name => [name, prefix + ({
    stats: 'stats',
    history: 'question_history',
    bookmarks: 'bookmarks',
    exams: 'exam_history',
    practiceTests: 'practice_tests',
    practiceTestsV2: 'practice_tests_v2',
    practiceTestsV3: 'practice_tests_v3',
    activeSession: 'active_session',
    settings: 'settings'
  })[name]]));
  const THEME_KEY = prefix + 'theme';
  const GLOBAL_THEME_KEY = 'study_theme';
  const defaults = { randomizeAnswers: true, showTips: true, keyboard: true, timer: true,
    practiceCount: (window.COURSE_CONFIG || {}).questionsPerPractice || 10 };

  function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch (_) { return fallback; } }
  function write(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
  function migrateAz900() {
    if (courseId !== 'az900' || localStorage.getItem(prefix + 'migration_v1')) return;
    const legacy = {
      stats: 'az900_stats', history: 'az900_question_history', bookmarks: 'az900_bookmarks',
      exams: 'az900_exam_history', practiceTests: 'az900_practice_tests', settings: 'az900_settings'
    };
    if (localStorage.getItem(THEME_KEY) === null && localStorage.getItem('az900_theme') !== null) {
      localStorage.setItem(THEME_KEY, localStorage.getItem('az900_theme'));
    }
    Object.entries(legacy).forEach(([name, oldKey]) => {
      if (localStorage.getItem(KEYS[name]) === null && localStorage.getItem(oldKey) !== null) {
        localStorage.setItem(KEYS[name], localStorage.getItem(oldKey));
      }
    });
    localStorage.setItem(prefix + 'migration_v1', '1');
  }
  migrateAz900();
  if (localStorage.getItem(GLOBAL_THEME_KEY) === null && localStorage.getItem(THEME_KEY) !== null) {
    localStorage.setItem(GLOBAL_THEME_KEY, localStorage.getItem(THEME_KEY));
  }

  window.StudyStorage = {
    get: (key, fallback) => read(KEYS[key], fallback),
    set: (key, value) => write(KEYS[key], value),
    settings: () => ({ ...defaults, ...read(KEYS.settings, {}) }),
    theme: () => 'dark',
    setTheme: () => {}, // Legacy API preserved; the visual design is now fixed.
    reset: () => Object.values(KEYS).forEach(key => localStorage.removeItem(key)),
    resetStats: () => ['stats', 'history', 'exams', 'practiceTests', 'practiceTestsV2', 'practiceTestsV3', 'activeSession'].forEach(name => localStorage.removeItem(KEYS[name])),
    keys: KEYS,
    courseId
  };
})();
