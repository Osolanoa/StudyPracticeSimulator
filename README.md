# Study / Practice Exam Simulator

A framework-free static web application for study courses and practice exams. The generic engine is separate from course packs, so the same site can host certification, technology, accounting, or other question banks.

## Features

- Course selection with `?course=<course-id>`
- Practice tests, retakes, best/latest scoring, bookmarks, mistake review, and timed exams
- Stable-ID answer randomization and rich per-option feedback
- Course-specific domains, score threshold, practice group size, and reference labels
- Dark/light theme and course-isolated browser persistence
- Optional offline HTML/CSS educational visuals
- No framework, package manager, build process, backend, database, or API required

## Screenshot

_Add a screenshot here before publishing, for example `docs/screenshot.png`._

## Project structure

```text
index.html
css/style.css
js/app.js          generic simulator engine
js/storage.js      course-namespaced browser storage
js/visuals.js      reusable visual renderer
js/question-import.js  private question files, kept in the browser
js/loader.js       static course loader and registry
courses/az900/     audited Microsoft Azure Fundamentals course pack
courses/ccar-p/    126-unique-question Claude Certified Architect – Professional practice set
courses/terraform-004/  Terraform Associate (004) settings; questions come from a private file
courses/example/   three-question authoring template
courses/matematicas-9-mep/  Spanish ninth-year mathematics (60 questions)
docs/              schema and course-authoring guides
```

## Local use

Open `index.html` in a modern browser. The root page is a course selector; choose one of the public courses to begin. The template course remains available for development with `index.html?course=example`.

The Costa Rica mathematics course has six mixed practice tests of ten questions and a full 60-question, 180-minute examination. Its Spanish feedback teaches the solution steps, and its diagrams work offline in both themes.

The CCAR-P course contains **126 unique questions** retained from the original 163-question third-party practice PDF collection after removal of 37 duplicate/near-duplicate entries. Nine visual question matrices were adapted into equivalent multi-select exercises. The bank is organized into **13 mixed practice tests** (12 of ten questions and one of six); every ten-question test spans at least six domains, and no test repeats a question from the same original PDF page. Question presentation order is shuffled on each attempt. Timed exams can include up to 126 questions, with detailed per-option feedback.

**Progress preservation:** The deduplicated mixed-group scores use `study_ccar-p_practice_tests_v3`, because the 13 new groups must not inherit scores from unrelated previous groups. Earlier v1/v2 practice results remain archived in `study_ccar-p_practice_tests` and `study_ccar-p_practice_tests_v2`. Per-question attempts and bookmarks are mapped from removed duplicate IDs to retained IDs where appropriate; original historical records are not deleted. Existing exam results remain saved. See [deduplication audit](courses/ccar-p/DEDUP_AUDIT_V3.md) for all 37 canonical-ID decisions. Suggested answer keys are from third-party PDFs, not official Anthropic certification materials or independently verified keys. Run `node --test tests/*.test.js tests/*.test.cjs` for all checks.

The Terraform Associate (004) course has **no questions in this repository**. The learner imports a private JSON file, which is kept only in that browser; see [private question files](docs/question-schema.md#private-question-files). Do not commit question files. Its areas follow the public exam content list. The exam sizes and 70% passing score are simulator choices, because HashiCorp publishes neither.

No installation is required. Course scripts load with relative classic script URLs, so the application normally also works from `file://`.

## GitHub Pages

Commit the repository and configure GitHub Pages to deploy from the repository root. The app uses relative paths such as `./js/loader.js` and `./courses/az900/config.js`; it does not assume a domain-root deployment. This supports project URLs such as `https://username.github.io/repository-name/`. Course changes retain that clean root URL.

Cloudflare Pages, Netlify, Vercel static deployment, and other ordinary static hosts work the same way.

## Adding a course

Copy `courses/example/`, edit its configuration and questions, register the folder ID in `js/loader.js`, then open `?course=your-course-id`. See [creating a course](docs/creating-a-course.md) and the [question schema](docs/question-schema.md).

## LocalStorage behavior

An unfinished exam or practice is saved per course (`study_<course>_active_session`) and can be resumed from the dashboard. Exam time only runs while the session is open. The session is ignored if any of its questions is no longer in the bank.

Progress uses a course namespace, for example `study_az900_question_history` or `study_example_question_history`. Courses therefore do not mix bookmarks, statistics, exams, settings, or themes.

On first AZ-900 load, existing legacy keys such as `az900_question_history` and `az900_settings` are copied to their new `study_az900_...` equivalents when no new key exists. Legacy records are left intact as a safety fallback.

## Disclaimer

The AZ-900 questions are original study questions and are **not** real Microsoft certification exam questions. This project is independent and is not affiliated with, endorsed by, or provided by Microsoft.

The mathematics course is an independent study aid using original exercises based on the stated ninth-year topics. It is not an official MEP examination, does not contain leaked questions, and does not predict the questions that will appear in an examination.
