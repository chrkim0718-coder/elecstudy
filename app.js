/* 전기기사 왕기초 학습장 — 정적 웹앱 스크립트
   데이터: data/lessons.json (매일 06:00 메일 루틴이 커밋·푸시하면 자동 반영)
   저장: localStorage 항목별 개별 키 — done_day_N, quiz_day_N (사용자 탭 시에만 기록) */
(function () {
  'use strict';

  var DATA = null;
  var LESSONS = [];
  var byDay = {};
  var DAYS = [];
  var ROADMAP = [];
  var META = {};
  var TOTAL = 55;
  var CIRC = ['①', '②', '③', '④'];
  var SEARCH_INDEX = [];

  var state = {
    day: null,
    mode: 'day',            // 'day' | 'cards'
    filter: 'all',          // 'all' | 'todo' | 'done'
    cardFilter: 'all',      // 'all' | '1'..'6'
    query: '',
    oxOpen: {}
  };

  /* ── 저장소 ── */
  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  function isDone(day) { return LS.get('done_day_' + day) === '1'; }
  function setDone(day, on) { if (on) LS.set('done_day_' + day, '1'); else LS.del('done_day_' + day); }
  function getQuiz(day) {
    var raw = LS.get('quiz_day_' + day);
    if (!raw) return {};
    try { var o = JSON.parse(raw); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; }
    catch (e) { return {}; }
  }
  function saveQuiz(day, obj) {
    if (Object.keys(obj).length === 0) LS.del('quiz_day_' + day);
    else LS.set('quiz_day_' + day, JSON.stringify(obj));
  }

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function num(n) { return CIRC[n] || String(n + 1); }
  function stripHtml(html) {
    return String(html || '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ')
      .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
  }

  /* ══════════ 데이터 로드 ══════════ */
  function init(data) {
    DATA = data;
    LESSONS = data.lessons || [];
    ROADMAP = data.roadmap || [];
    META = data.meta || {};
    TOTAL = META.total_days || 55;
    byDay = {};
    LESSONS.forEach(function (l) { byDay[l.day] = l; });
    DAYS = LESSONS.map(function (l) { return l.day; }).sort(function (a, b) { return a - b; });
    buildSearchIndex();

    readUrl();
    bindEvents();
    renderAll();
  }

  function readUrl() {
    var p = new URLSearchParams(location.search);
    var d = p.get('day');
    var v = p.get('view');
    var hash = location.hash || '';
    if (!d) {
      var hm = hash.match(/^#(?:day=)?(\d+)$/);
      if (hm) d = hm[1];
    }
    var day = Number(d);
    if (!byDay[day]) day = byDay[META.current_day] ? META.current_day : DAYS[DAYS.length - 1];
    state.day = day;
    state.mode = (v === 'cards') ? 'cards' : 'day';
  }

  function writeUrl(replace) {
    if (!DATA) return;
    var p = new URLSearchParams();
    if (state.mode === 'cards') {
      p.set('view', 'cards');
    } else {
      p.set('day', String(state.day));
    }
    var url = location.pathname + '?' + p.toString();
    try {
      if (replace) history.replaceState({}, '', url);
      else history.pushState({}, '', url);
    } catch (e) {}
  }

  /* ══════════ 상단 진도 배전함 ══════════ */
  function renderProgress() {
    var doneCount = 0;
    for (var d = 1; d <= TOTAL; d++) if (isDone(d)) doneCount++;
    var countEl = $('doneCount');
    if (countEl) countEl.textContent = String(doneCount);

    var html = '';
    for (var day = 1; day <= TOTAL; day++) {
      var open = !!byDay[day];
      var cls = 'lamp' + (open ? ' is-open' : '') + (isDone(day) ? ' is-done' : '');
      html += '<span class="' + cls + '"></span>';
    }
    var board = $('lampBoard');
    if (board) board.innerHTML = html;

    var note = $('progressNote');
    if (note) {
      var nx = META.next_day;
      var nxDate = nx && nx.date ? ' (' + Number(nx.date.slice(5, 7)) + '/' + Number(nx.date.slice(8, 10)) + ' 예정)' : '';
      note.textContent = 'Day 1~' + META.current_day + ' 공개' + (nx ? ' · 다음 Day ' + nx.day + nxDate : '') +
        ' · 지금 ' + DAYS.length + '일 중 ' + DAYS.filter(isDone).length + '일 완료';
    }
  }

  /* ══════════ 블록 렌더 (미니앱과 같은 구조) ══════════ */
  function blockHtml(b) {
    if (!b || !b.type) return '';
    switch (b.type) {
      case 'p': return '<p class="b-p">' + b.html + '</p>';
      case 'ul':
      case 'ol':
        return '<' + b.type + ' class="blist">' +
          (b.items || []).map(function (it) { return '<li>' + it + '</li>'; }).join('') +
          '</' + b.type + '>';
      case 'table': {
        var cols = (b.headers || []).length;
        var cls = 'tbl' + (cols >= 4 ? ' cols4' : (cols === 3 ? ' cols3' : ''));
        var head = '<tr>' + b.headers.map(function (h) { return '<th>' + h + '</th>'; }).join('') + '</tr>';
        var body = (b.rows || []).map(function (r) {
          return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>';
        }).join('');
        return (b.caption ? '<p class="tbl-cap">' + b.caption + '</p>' : '') +
          '<div class="table-wrap"><table class="' + cls + '"><thead>' + head + '</thead><tbody>' + body + '</tbody></table></div>';
      }
      case 'callout':
        return '<div class="callout tone-' + (b.tone || 'tip') + '">' +
          '<div class="callout-title">' + b.title + '</div>' +
          '<div class="callout-body">' + b.html + '</div></div>';
      case 'formula':
        return '<div class="formula">' +
          (b.lines || []).map(function (l) { return '<div class="f-line">' + l + '</div>'; }).join('') +
          (b.caption ? '<div class="f-caption">' + b.caption + '</div>' : '') + '</div>';
      case 'pre':
        return '<pre class="b-pre">' + esc(b.text) + '</pre>';
      default:
        return '';
    }
  }

  function sectionHtml(sec, day, idx) {
    return '<section class="sec" id="sec-d' + day + '-' + idx + '">' +
      '<h3 class="sec-h"><span class="sec-no" aria-hidden="true">' + sec.no + '</span><span>' + sec.heading + '</span></h3>' +
      (sec.blocks || []).map(blockHtml).join('') +
      '</section>';
  }

  function oxHtml(lesson) {
    var traps = lesson.ox_traps || [];
    if (!traps.length) return '';
    var rows = traps.map(function (t, i) {
      var key = lesson.day + ':' + i;
      var open = !!state.oxOpen[key];
      return '<button type="button" class="ox-row' + (open ? ' is-open' : '') + '" data-ox="' + i + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
        '<span class="ox-text">' + esc(t.text) + '</span>' +
        (open
          ? '<span class="ox-stamp ' + (t.answer ? 'ok' : 'ng') + '">' + (t.answer ? 'O' : 'X') + '</span>' +
            '<span class="ox-note">' + (t.note ? esc(t.note) : '') + '</span>'
          : '<span class="ox-stamp" hidden>?</span>') +
        '</button>';
    }).join('');
    return '<section class="oxbox" id="ox-d' + lesson.day + '"><h3 class="sub-h">✅ 헷갈리는 함정 O/X로 30초 점검</h3>' +
      '<p class="ox-hint">문장을 누르면 정답(O/X)이 도장처럼 찍혀요.</p>' +
      '<div class="ox-list">' + rows + '</div></section>';
  }

  function mistakesHtml(lesson) {
    var m = lesson.mistakes || [];
    if (!m.length) return '';
    return '<div class="mistakes"><h3>⚠️ 시험에서 가장 많이 나오는 실수 TOP ' + m.length + '</h3><ol>' +
      m.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol></div>';
  }

  function quizHtml(lesson, q, rec) {
    var answered = rec && typeof rec.choice === 'number';
    var opts = q.options.map(function (o, i) {
      var cls = 'opt';
      var mark = '';
      var disabled = answered ? ' disabled' : '';
      if (answered) {
        if (i === q.answer) { cls += ' is-correct'; mark = '<span class="mark" aria-label="정답">✓</span>'; }
        if (i === rec.choice && !rec.ok) { cls += ' is-wrong'; mark = '<span class="mark" aria-label="틀린 선택">✗</span>'; }
        if (i !== q.answer && i !== rec.choice) cls += ' is-muted';
      }
      return '<button type="button" class="' + cls + '" data-q="' + q.no + '" data-idx="' + i + '"' + disabled + '>' +
        '<span class="num" aria-hidden="true">' + num(i) + '</span>' +
        '<span class="otext">' + esc(o) + '</span>' + mark + '</button>';
    }).join('');

    var result = '';
    if (answered) {
      var verdict = rec.ok
        ? '<span class="verdict ok stamp-in">합격! 정답이에요</span>'
        : '<span class="verdict ng stamp-in">재시험 — 정답은 ' + num(q.answer) + '</span>';
      result = '<div class="q-result">' + verdict +
        '<div class="expl">' + q.explanation + '</div>' +
        (q.one_liner ? '<div class="one-liner">한 줄 정리: ' + esc(q.one_liner) + '</div>' : '') +
        (!rec.ok ? '<button type="button" class="retry" data-retry="' + q.no + '">다시 풀기</button>' : '') +
        '</div>';
    }

    return '<article class="quiz" id="quiz-d' + lesson.day + '-q' + q.no + '">' +
      '<div class="quiz-head"><span class="q-no">Q' + q.no + '</span>' +
      (q.badge ? '<span class="q-badge">' + esc(q.badge) + '</span>' : '') + '</div>' +
      '<p class="q-stem">' + esc(q.question) + '</p>' +
      (q.hint ? '<p class="q-hint">💡 ' + esc(q.hint) + '</p>' : '') +
      '<div class="q-opts" role="group" aria-label="Q' + q.no + ' 보기">' + opts + '</div>' +
      result + '</article>';
  }

  function quizboxHtml(lesson) {
    var recs = getQuiz(lesson.day);
    return '<section class="quizbox" id="quiz-d' + lesson.day + '"><h3 class="sub-h">오늘의 5문제 — 보기를 누르면 바로 채점!</h3>' +
      (lesson.quiz_intro ? '<p class="q-intro">' + esc(lesson.quiz_intro) + '</p>' : '') +
      lesson.quizzes.map(function (q) { return quizHtml(lesson, q, recs[String(q.no)]); }).join('') +
      '</section>';
  }

  /* ══════════ Day 학습 뷰 ══════════ */
  function lessonHtml() {
    var lesson = byDay[state.day];
    var chips = DAYS.map(function (d) {
      var done = isDone(d);
      return '<button type="button" class="chip" data-day="' + d + '" aria-pressed="' + (d === state.day ? 'true' : 'false') + '">' +
        'Day ' + d + (done ? ' <span class="tick" aria-label="완료">✓</span>' : '') + '</button>';
    }).join('');

    var done = isDone(lesson.day);
    var idx = DAYS.indexOf(lesson.day);
    var prevD = idx > 0 ? DAYS[idx - 1] : null;
    var nextD = idx < DAYS.length - 1 ? DAYS[idx + 1] : null;

    var head = '<div class="sheet" id="lesson-top">' +
      '<span class="l-badge">' + esc(lesson.badge) + '</span>' +
      '<h2 class="l-title">' + esc(lesson.title) + '</h2>' +
      '<p class="l-meta">' + lesson.date + ' (' + lesson.weekday + ') · ' + esc(lesson.duration) + ' · ' + esc(lesson.subject) + ' · ' + esc(lesson.step_title) + '</p>' +
      '<div class="goal"><b>🎯 오늘의 학습 목표</b><p>' + esc(lesson.goal) + '</p>' +
      (lesson.goal_note ? '<p class="goal-note">' + esc(lesson.goal_note) + '</p>' : '') + '</div>' +
      '<div class="intro">' + (lesson.intro || []).map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</div>';

    var sections = (lesson.sections || []).map(function (sec, i) { return sectionHtml(sec, lesson.day, i); }).join('');

    var sum = '<div class="sumwrap" id="sum-d' + lesson.day + '"><h3 class="sub-h">오늘의 3줄 암기 카드</h3><ol class="sumcards">' +
      lesson.summary_cards.map(function (c, i) {
        return '<li class="sumcard"><span class="sumcard-no" aria-hidden="true">' + (i + 1) + '</span><p>' + c + '</p></li>';
      }).join('') + '</ol></div>';

    var celebration = lesson.celebration
      ? '<div class="celebration"><h3>' + esc(lesson.celebration.title) + '</h3><p>' + lesson.celebration.html + '</p></div>'
      : '';

    var tail = '<div class="homework"><b>✏️ 30초 숙제</b>' + esc(lesson.homework) + '</div>' +
      celebration +
      '<p class="next-preview">내일 예고 — ' + esc(lesson.next_preview) + '</p>' +
      '<p class="closing">' + esc(lesson.closing) + '</p>' +
      '<div class="done-bar"><button type="button" class="done-btn" id="doneBtn" aria-pressed="' + (done ? 'true' : 'false') + '">' +
      '<span class="done-mark" aria-hidden="true">' + (done ? '✓' : '') + '</span>' +
      '<span>' + (done ? '오늘 학습 완료! (다시 누르면 해제)' : '이 Day 학습 완료로 표시') + '</span></button></div>' +
      '<div class="daynav">' +
      '<button type="button" class="navbtn" id="prevDay"' + (prevD ? ' data-day="' + prevD + '"' : ' disabled') + '>' + (prevD ? '← Day ' + prevD : '← 처음') + '</button>' +
      (nextD
        ? '<button type="button" class="navbtn" id="nextDay" data-day="' + nextD + '">Day ' + nextD + ' →</button>'
        : '<button type="button" class="navbtn" disabled>Day ' + (lesson.day + 1) + ' 예정 (내일)</button>') +
      '</div></div>';

    return '<div class="daychips" role="group" aria-label="Day 선택">' + chips + '</div>' +
      head + sections + oxHtml(lesson) + mistakesHtml(lesson) + quizboxHtml(lesson) + sum + tail;
  }

  /* ══════════ 사이드바: 진도 필터 + Step 0~6 로드맵 ══════════ */
  function dayMatchesFilter(d) {
    if (state.filter === 'done') return isDone(d);
    if (state.filter === 'todo') return !isDone(d);
    return true;
  }

  function sidebarHtml() {
    var html = '';
    ROADMAP.forEach(function (st) {
      var stepOpenDays = (st.entries || []).filter(function (e) { return e.day && byDay[e.day]; }).map(function (e) { return e.day; });
      var stepAllDone = stepOpenDays.length > 0 && stepOpenDays.every(isDone);

      var entriesHtml = '';
      var shown = 0;
      (st.entries || []).forEach(function (e) {
        if (e.day && byDay[e.day]) {
          if (!dayMatchesFilter(e.day)) return;
          shown++;
          var l = byDay[e.day];
          var dn = isDone(e.day);
          var cur = (e.day === state.day && state.mode === 'day');
          entriesHtml += '<li><button type="button" class="rm-day' + (dn ? ' is-done' : '') + '" data-day="' + e.day + '"' +
            (cur ? ' aria-current="true"' : '') + '>' +
            '<span class="rm-day-label">Day ' + e.day + '</span>' +
            '<span class="rm-day-text">' + esc(l.title) + '</span>' +
            '<span class="rm-day-state">' + (dn ? '완료 ✓' : '보기 →') + '</span></button></li>';
          return;
        }
        if (state.filter !== 'all') return;   // 필터 중에는 예정 항목을 접어 둔다
        shown++;
        var soon = e.planned
          ? '예정 · ' + (e.date ? Number(e.date.slice(5, 7)) + '/' + Number(e.date.slice(8, 10)) : '')
          : '예정';
        entriesHtml += '<li class="rm-future"><b>' + esc(e.label) + '</b><span>' +
          (e.topics || []).map(esc).join(' · ') + '</span><span class="soon">' + soon + '</span></li>';
      });

      if (!shown) {
        entriesHtml = '<li class="rm-empty">조건에 맞는 Day가 이 Step에 없어요.</li>';
      }

      html += '<section class="rm-step' + (stepAllDone ? ' is-done' : '') + '">' +
        '<div class="rm-head"><span class="rm-no">STEP ' + st.step + '</span>' +
        '<span class="rm-title">' + esc(st.title) + '</span></div>' +
        '<div class="rm-range">' + esc(st.range) + (st.subtitle ? ' · ' + esc(st.subtitle) : '') + '</div>' +
        '<ul class="rm-entries">' + entriesHtml + '</ul></section>';
    });
    return html;
  }

  function renderSidebar() {
    var el = $('roadmapNav');
    if (el) el.innerHTML = sidebarHtml();
    Array.prototype.forEach.call(document.querySelectorAll('.sidebar .fbtn'), function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-filter') === state.filter ? 'true' : 'false');
    });
  }

  /* ══════════ 검색 ══════════ */
  function buildSearchIndex() {
    SEARCH_INDEX = [];
    LESSONS.forEach(function (l) {
      SEARCH_INDEX.push({
        day: l.day, kind: 'Day 개요', anchor: 'lesson-top',
        title: l.title, text: '🎯 ' + l.goal + ' ' + (l.intro || []).map(stripHtml).join(' ')
      });
      (l.sections || []).forEach(function (sec, i) {
        var text = (sec.blocks || []).map(function (b) {
          if (!b) return '';
          if (b.type === 'p' || b.type === 'callout') return stripHtml(b.html) + ' ' + stripHtml(b.title || '');
          if (b.type === 'ul' || b.type === 'ol') return (b.items || []).map(stripHtml).join(' ');
          if (b.type === 'table') return (b.headers || []).join(' ') + ' ' + (b.rows || []).map(function (r) { return r.map(stripHtml).join(' '); }).join(' ');
          if (b.type === 'formula') return (b.lines || []).map(stripHtml).join(' ') + ' ' + (b.caption || '');
          if (b.type === 'pre') return b.text || '';
          return '';
        }).join(' ');
        SEARCH_INDEX.push({
          day: l.day, kind: '본문 ' + sec.no, anchor: 'sec-d' + l.day + '-' + i,
          title: sec.heading, text: text
        });
      });
      (l.mnemonics || []).forEach(function (m) {
        SEARCH_INDEX.push({ day: l.day, kind: '암기법', anchor: 'lesson-top', title: '[' + m.tag + '] ' + m.title, text: m.body || '' });
      });
      (l.summary_cards || []).forEach(function (c, i) {
        SEARCH_INDEX.push({ day: l.day, kind: '3줄 요약 ' + (i + 1), anchor: 'sum-d' + l.day, title: stripHtml(c).slice(0, 46), text: stripHtml(c) });
      });
      (l.ox_traps || []).forEach(function (t) {
        SEARCH_INDEX.push({ day: l.day, kind: 'O/X 함정', anchor: 'ox-d' + l.day, title: t.text, text: (t.answer ? 'O' : 'X') + ' · ' + (t.note || '') });
      });
      (l.quizzes || []).forEach(function (q) {
        SEARCH_INDEX.push({
          day: l.day, kind: '퀴즈 Q' + q.no, anchor: 'quiz-d' + l.day + '-q' + q.no,
          title: q.question, text: q.options.join(' / ') + ' ' + q.explanation + ' ' + (q.one_liner || '')
        });
      });
    });
  }

  function highlight(text, q) {
    var low = text.toLowerCase();
    var ql = q.toLowerCase();
    var idx = low.indexOf(ql);
    if (idx < 0) return esc(text.slice(0, 120)) + (text.length > 120 ? '…' : '');
    var start = Math.max(0, idx - 36);
    var end = Math.min(text.length, idx + ql.length + 84);
    return (start > 0 ? '…' : '') + esc(text.slice(start, idx)) + '<mark>' + esc(text.slice(idx, idx + ql.length)) + '</mark>' +
      esc(text.slice(idx + ql.length, end)) + (end < text.length ? '…' : '');
  }

  function searchHtml() {
    var q = state.query.trim();
    if (!q) return '';
    var ql = q.toLowerCase();
    var hits = [];
    for (var i = 0; i < SEARCH_INDEX.length && hits.length < 40; i++) {
      var e = SEARCH_INDEX[i];
      if ((e.title + ' ' + e.text).toLowerCase().indexOf(ql) >= 0) hits.push(e);
    }
    var head = '<h2 class="sr-head">“' + esc(q) + '” 검색 결과</h2>' +
      '<p class="sr-sub">' + (hits.length ? hits.length + '건 찾았어요. 결과를 누르면 그 Day의 해당 위치로 이동합니다.' : '') + '</p>';
    if (!hits.length) {
      return head + '<p class="sr-empty">검색 결과가 없어요. 다른 낱말로 찾아보세요. (예: 실효값, 합분의 곱, ELI, 페이저)</p>';
    }
    var items = hits.map(function (e) {
      return '<li><button type="button" class="sr-item" data-day="' + e.day + '" data-anchor="' + e.anchor + '">' +
        '<span class="sr-badge">Day ' + e.day + '</span>' +
        '<span class="sr-text"><span class="sr-kind">' + e.kind + '</span>' +
        '<span class="sr-title">' + highlight(e.title, q) + '</span>' +
        '<span class="sr-snippet">' + highlight(e.text, q) + '</span></span></button></li>';
    }).join('');
    return head + '<ul class="sr-list">' + items + '</ul>';
  }

  /* ══════════ 암기 카드 모아보기 (웹) ══════════ */
  function cardsHtml() {
    var filters = '<button type="button" class="fbtn cfbtn" data-card-filter="all" aria-pressed="' + (state.cardFilter === 'all' ? 'true' : 'false') + '">전체</button>' +
      DAYS.map(function (d) {
        return '<button type="button" class="fbtn cfbtn" data-card-filter="' + d + '" aria-pressed="' + (state.cardFilter === String(d) ? 'true' : 'false') + '">Day ' + d + '</button>';
      }).join('');

    var list = DAYS.filter(function (d) { return state.cardFilter === 'all' || state.cardFilter === String(d); });
    var body = list.map(function (d) {
      var l = byDay[d];
      var sums = l.summary_cards.map(function (c, i) {
        return '<li class="sumcard"><span class="sumcard-no" aria-hidden="true">' + (i + 1) + '</span><p>' + c + '</p></li>';
      }).join('');
      var mnem = (l.mnemonics || []).map(function (m) {
        return '<li class="mnemo"><span class="mnemo-tag">' + esc(m.tag) + '</span><b>' + esc(m.title) + '</b><p>' + esc(m.body) + '</p></li>';
      }).join('');
      return '<article class="card-day" id="card-d' + d + '">' +
        '<div class="card-day-top"><div style="min-width:0">' +
        '<span class="l-badge">DAY ' + d + ' · ' + esc(l.subject) + ' · ' + l.date + '</span>' +
        '<h3 class="card-day-title">' + esc(l.title) + '</h3></div>' +
        '<button type="button" class="viewtab card-jump" data-day="' + d + '">이 Day 학습하기 →</button></div>' +
        '<h4 class="card-block-h">📌 오늘의 3줄 요약</h4><ol class="sumcards">' + sums + '</ol>' +
        '<h4 class="card-block-h">🧠 핵심 암기법</h4><ul class="mnemo-list">' + mnem + '</ul>' +
        '</article>';
    }).join('');

    return '<div class="card-course">' +
      '<h2 class="card-course-head">암기 카드 모아보기</h2>' +
      '<p class="card-course-sub">Day 1~11의 3줄 요약과 핵심 암기법을 한눈에 복습하세요.</p>' +
      '<div class="cards-top" role="group" aria-label="암기 카드 Day 필터">' + filters + '</div>' +
      body + '</div>';
  }

  /* ══════════ 전체 렌더 ══════════ */
  function renderAll() {
    if (!DATA) return;
    renderProgress();
    renderSidebar();

    var searchEl = $('searchResults');
    var lessonEl = $('lessonView');
    var cardsEl = $('cardsView');

    // 보기 탭 상태
    Array.prototype.forEach.call(document.querySelectorAll('.viewtab[data-mode]'), function (b) {
      b.setAttribute('aria-selected', b.getAttribute('data-mode') === state.mode ? 'true' : 'false');
    });

    if (state.query.trim()) {
      searchEl.hidden = false;
      searchEl.innerHTML = searchHtml();
      lessonEl.hidden = true;
      cardsEl.hidden = true;
      return;
    }
    searchEl.hidden = true;
    searchEl.innerHTML = '';

    if (state.mode === 'cards') {
      lessonEl.hidden = true;
      cardsEl.hidden = false;
      cardsEl.innerHTML = cardsHtml();
    } else {
      cardsEl.hidden = true;
      lessonEl.hidden = false;
      lessonEl.innerHTML = lessonHtml();
    }
  }

  function openDay(day, anchor, opts) {
    if (!byDay[day]) return;
    state.day = day;
    state.mode = 'day';
    if (opts && opts.clearQuery) {
      state.query = '';
      var si = $('searchInput');
      if (si) si.value = '';
    }
    writeUrl(false);
    renderAll();
    if (anchor) {
      var el = document.getElementById(anchor);
      if (el && el.scrollIntoView) {
        try { el.scrollIntoView({ block: 'start' }); } catch (e) {}
      }
    } else if (opts && opts.scrollTop) {
      var top = $('lesson-top');
      if (top && top.scrollIntoView) { try { top.scrollIntoView({ block: 'start' }); } catch (e) {} }
    }
  }

  function scrollToMain() {
    var m = $('lesson-top') || $('searchResults');
    if (window.innerWidth < 1000 && m && m.scrollIntoView) {
      try { m.scrollIntoView({ block: 'start' }); } catch (e) {}
    }
  }

  /* ══════════ 이벤트 ══════════ */
  function bindEvents() {
    document.addEventListener('click', function (e) {
      var t = e.target;

      var viewtab = t.closest('.viewtab');
      if (viewtab && viewtab.getAttribute('data-mode')) {
        state.mode = viewtab.getAttribute('data-mode');
        state.query = '';
        var si0 = $('searchInput'); if (si0) si0.value = '';
        writeUrl(false);
        renderAll();
        try { window.scrollTo({ top: 0 }); } catch (err) {}
        return;
      }

      var filterBtn = t.closest('.sidebar .fbtn[data-filter]');
      if (filterBtn) {
        state.filter = filterBtn.getAttribute('data-filter');
        renderSidebar();
        return;
      }

      var cfBtn = t.closest('.cfbtn[data-card-filter]');
      if (cfBtn) {
        state.cardFilter = cfBtn.getAttribute('data-card-filter');
        renderAll();
        return;
      }

      var rmDay = t.closest('.rm-day[data-day]');
      if (rmDay) { openDay(Number(rmDay.getAttribute('data-day')), null, { scrollTop: true }); return; }

      var chip = t.closest('.chip[data-day]');
      if (chip) { openDay(Number(chip.getAttribute('data-day')), null, { scrollTop: false }); return; }

      var srItem = t.closest('.sr-item[data-day]');
      if (srItem) {
        openDay(Number(srItem.getAttribute('data-day')), srItem.getAttribute('data-anchor'), { clearQuery: true });
        return;
      }

      var cardJump = t.closest('.card-jump[data-day]');
      if (cardJump) { openDay(Number(cardJump.getAttribute('data-day')), null, { scrollTop: true }); return; }

      var oxBtn = t.closest('.ox-row');
      if (oxBtn) {
        var i = Number(oxBtn.getAttribute('data-ox'));
        var key = state.day + ':' + i;
        state.oxOpen[key] = !state.oxOpen[key];
        renderAll();
        var again = document.querySelector('#lessonView .ox-row[data-ox="' + i + '"]');
        if (again) again.focus();
        return;
      }

      var opt = t.closest('.opt');
      if (opt && !opt.disabled) {
        var qno = opt.getAttribute('data-q');
        var idx = Number(opt.getAttribute('data-idx'));
        var lesson = byDay[state.day];
        var q = null;
        for (var k = 0; k < lesson.quizzes.length; k++) if (String(lesson.quizzes[k].no) === String(qno)) q = lesson.quizzes[k];
        if (!q) return;
        var recs = getQuiz(lesson.day);
        recs[qno] = { choice: idx, ok: idx === q.answer };
        saveQuiz(lesson.day, recs);            // 사용자가 보기를 눌렀을 때만 저장
        renderAll();
        var card = document.getElementById('quiz-d' + lesson.day + '-q' + qno);
        if (card && card.scrollIntoView) { try { card.scrollIntoView({ block: 'nearest' }); } catch (err) {} }
        return;
      }

      var retry = t.closest('.retry');
      if (retry) {
        var rq = retry.getAttribute('data-retry');
        var recs2 = getQuiz(state.day);
        delete recs2[rq];
        saveQuiz(state.day, recs2);            // 다시 풀기 탭 → 저장 갱신
        renderAll();
        return;
      }

      var doneBtn = t.closest('#doneBtn');
      if (doneBtn) {
        setDone(state.day, !isDone(state.day));
        renderAll();
        return;
      }

      var nav = t.closest('.navbtn[data-day]');
      if (nav) { openDay(Number(nav.getAttribute('data-day')), null, { scrollTop: true }); return; }
    });

    var si = $('searchInput');
    if (si) {
      si.addEventListener('input', function () {
        state.query = si.value;
        renderAll();
      });
    }

    window.addEventListener('popstate', function () {
      readUrl();
      state.query = '';
      var s = $('searchInput'); if (s) s.value = '';
      renderAll();
    });
  }

  function showLoadError(err) {
    var el = $('lessonView');
    if (el) {
      el.innerHTML = '<div class="sheet"><h2 class="l-title">학습 데이터를 불러오지 못했어요</h2>' +
        '<p class="b-p">data/lessons.json 파일을 확인해 주세요. (' + esc(err && err.message ? err.message : 'fetch 오류') + ')</p></div>';
    }
    var note = $('progressNote');
    if (note) note.textContent = '데이터를 불러오지 못했어요. 잠시 후 다시 열어 주세요.';
  }

  /* ── 시작 ── */
  document.addEventListener('DOMContentLoaded', function () {
    fetch('data/lessons.json', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(init)
      .catch(showLoadError);
  });
})();
