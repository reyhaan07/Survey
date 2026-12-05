/*
 * Perfume Market Research Survey — front-end logic (no libraries).
 *
 * Flow: home → 25 questions (one per screen) → review → submit → thank you.
 * Progress is kept in localStorage, so a refresh or a closed tab never loses answers.
 * Answers are sent to a Google Apps Script Web App (see apps-script/Code.gs),
 * which writes one row per response into the Google Sheet.
 */
(() => {
  'use strict';

  const DATA = window.SURVEY_DATA;
  const CONFIG = window.SURVEY_CONFIG || {};
  if (!DATA || !Array.isArray(DATA.questions)) {
    console.error('[survey] questions.js did not load.');
    return;
  }

  const QUESTIONS = DATA.questions;
  const CHAPTERS = DATA.chapters;
  const TOTAL = QUESTIONS.length;
  const LETTERS = ['A', 'B', 'C', 'D'];
  const STORE_KEY = 'perfume-survey/v1';
  const ENDPOINT = String(CONFIG.scriptUrl || '').trim();
  const CONNECTED = /^https?:\/\/\S+$/i.test(ENDPOINT);
  const PER_CHAPTER = CHAPTERS.map((_, c) => QUESTIONS.filter((q) => q.chapter === c).length);
  const reducedMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  if (CONNECTED && !/^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/exec\/?$/.test(ENDPOINT)) {
    console.warn('[survey] scriptUrl does not look like an Apps Script Web App URL ending in /exec:', ENDPOINT);
  }

  /* ---------------- helpers ---------------- */
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const motionOK = () => !reducedMotion.matches;
  const pageUrl = () => location.href.split('#')[0];

  function uid() {
    try {
      if (window.crypto && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    } catch (e) { /* fall through */ }
    let hex = '';
    try {
      crypto.getRandomValues(new Uint8Array(16)).forEach((b) => { hex += b.toString(16).padStart(2, '0'); });
    } catch (e) {
      for (let i = 0; i < 32; i++) hex += Math.floor(Math.random() * 16).toString(16);
    }
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32)].join('-');
  }

  /* ---------------- state (saved on this device) ---------------- */
  const storage = (() => {
    try {
      const k = '__probe__';
      localStorage.setItem(k, k);
      localStorage.removeItem(k);
      return localStorage;
    } catch (e) {
      return null;
    }
  })();

  const blankState = (submittedAt = null) => ({ v: 1, id: uid(), answers: {}, index: 0, startedAt: null, submittedAt, preview: false });

  function loadState() {
    try {
      const raw = storage && storage.getItem(STORE_KEY);
      if (!raw) return null;
      const s = JSON.parse(raw);
      if (!s || s.v !== 1 || typeof s.answers !== 'object' || s.answers === null) return null;
      const answers = {};
      QUESTIONS.forEach((q) => {
        if (LETTERS.includes(s.answers[q.id])) answers[q.id] = s.answers[q.id];
      });
      const index = Number.isInteger(s.index) ? Math.min(Math.max(s.index, 0), TOTAL - 1) : 0;
      return {
        v: 1,
        id: typeof s.id === 'string' && /^[\w-]{8,64}$/.test(s.id) ? s.id : uid(),
        answers,
        index,
        startedAt: Number(s.startedAt) || null,
        submittedAt: Number(s.submittedAt) || null,
        preview: !!s.preview,
      };
    } catch (e) {
      return null;
    }
  }

  function save() {
    try { if (storage) storage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* storage full or blocked */ }
  }

  let state = loadState() || blankState();

  const answeredCount = () => QUESTIONS.reduce((n, q) => n + (state.answers[q.id] ? 1 : 0), 0);
  const chapterCounts = () => CHAPTERS.map((_, c) => QUESTIONS.reduce((n, q) => n + (q.chapter === c && state.answers[q.id] ? 1 : 0), 0));
  const firstUnanswered = () => QUESTIONS.findIndex((q) => !state.answers[q.id]);

  /* ---------------- views ---------------- */
  const views = { home: $('#view-home'), flow: $('#view-flow'), thanks: $('#view-thanks') };
  let view = 'home';
  let panel = 'question'; // inside the flow view: 'question' | 'review'
  let editing = false; // true while changing one answer from the review screen

  function setView(name) {
    view = name;
    document.body.dataset.view = name;
    Object.keys(views).forEach((k) => { views[k].hidden = k !== name; });
    if ('scrollRestoration' in history) history.scrollRestoration = name === 'home' ? 'auto' : 'manual';
    window.scrollTo(0, 0);
  }

  /* ---------------- the perfume bottle ---------------- */
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const CAVITY_BOTTOM = 412; // inside floor of the bottle (SVG units)
  const FULL_SURFACE = 146; // liquid surface when all 25 are answered
  const UNIT = (CAVITY_BOTTOM - FULL_SURFACE) / TOTAL; // one answer = one drop of height

  function makeBottle(svg) {
    if (!svg) return null;
    const layerGroup = svg.querySelector('.layers');
    const surface = svg.querySelector('.surface');
    const waveFill = svg.querySelector('.wave-fill');
    const rects = CHAPTERS.map((ch) => {
      const r = document.createElementNS(SVG_NS, 'rect');
      r.setAttribute('x', '40');
      r.setAttribute('width', '240');
      r.setAttribute('fill', ch.color);
      layerGroup.appendChild(r);
      return r;
    });
    let heights = CHAPTERS.map(() => 0);
    let raf = 0;

    function draw(h) {
      let base = CAVITY_BOTTOM;
      let top = -1;
      h.forEach((height, i) => {
        const extra = i === 0 ? 26 : 0.8; // first layer reaches under the rounded floor; others overlap a hair to avoid seams
        rects[i].setAttribute('y', (base - height).toFixed(2));
        rects[i].setAttribute('height', Math.max(0, height + (height > 0 ? extra : 0)).toFixed(2));
        base -= height;
        if (height > 0.4) top = i;
      });
      surface.setAttribute('transform', `translate(0 ${base.toFixed(2)})`);
      surface.style.opacity = base < CAVITY_BOTTOM - 0.4 ? '1' : '0';
      if (top >= 0 && waveFill) waveFill.setAttribute('fill', CHAPTERS[top].color);
    }

    function set(counts, animate = true) {
      const target = counts.map((n) => n * UNIT);
      cancelAnimationFrame(raf);
      if (!animate || !motionOK()) {
        heights = target;
        draw(heights);
        return;
      }
      const from = heights.slice();
      const t0 = performance.now();
      const duration = 750;
      const step = (now) => {
        const k = Math.min(1, (now - t0) / duration);
        const e = 1 - Math.pow(1 - k, 3);
        heights = from.map((f, i) => f + (target[i] - f) * e);
        draw(heights);
        if (k < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }

    const surfaceY = () => CAVITY_BOTTOM - heights.reduce((a, b) => a + b, 0);
    draw(heights);
    return { svg, set, surfaceY };
  }

  function drip(bottle, color, landed) {
    const drop = bottle && bottle.svg.querySelector('.droplet');
    const visible = bottle && bottle.svg.getClientRects().length > 0;
    if (!drop || !visible || !motionOK() || typeof drop.animate !== 'function') {
      landed();
      return;
    }
    drop.setAttribute('fill', color);
    const fall = Math.max(0, bottle.surfaceY() - 104 - 4);
    const anim = drop.animate([
      { transform: 'translateY(0) scale(.4)', opacity: 0 },
      { transform: 'translateY(0) scale(1)', opacity: 1, offset: 0.18 },
      { transform: `translateY(${fall}px) scale(.9, 1.2)`, opacity: 1, offset: 0.88 },
      { transform: `translateY(${fall + 6}px) scale(1.8, .3)`, opacity: 0 },
    ], { duration: 520, easing: 'cubic-bezier(.5, 0, .9, .4)' });
    anim.onfinish = landed;
  }

  const bottles = {
    flow: makeBottle($('#flow-bottle')),
    thanks: makeBottle($('#thanks-bottle')),
  };

  /* ---------------- progress chrome ---------------- */
  const els = {
    count: $('#s-count'),
    progress: $('#progress'),
    segs: $$('#progress .seg i'),
    miniFill: $('#mini-fill'),
    legend: $('#legend'),
    fillLabel: $('#fill-label'),
    qStage: $('#q-stage'),
    qError: $('#q-error'),
    prevBtn: $('#prev-btn'),
    nextLabel: $('#next-label'),
    panelQuestion: $('#panel-question'),
    panelReview: $('#panel-review'),
    reviewList: $('#review-list'),
    submitBtn: $('#submit-btn'),
    submitLabel: $('#submit-label'),
    submitError: $('#submit-error'),
    submitErrorText: $('#submit-error-text'),
    live: $('#live'),
    toast: $('#toast'),
  };

  function updateProgress() {
    const counts = chapterCounts();
    const answered = counts.reduce((a, b) => a + b, 0);
    const position = panel === 'review' ? answered : state.index + 1;
    els.count.innerHTML = `<b>${position}</b> / ${TOTAL}`;
    els.segs.forEach((el, c) => el.style.setProperty('--p', String(counts[c] / PER_CHAPTER[c])));
    els.progress.setAttribute('aria-valuenow', String(answered));
    els.progress.setAttribute('aria-valuetext', `${answered} of ${TOTAL} questions answered`);
    const h = (22 * answered) / TOTAL;
    els.miniFill.setAttribute('y', (33 - h).toFixed(2));
    els.miniFill.setAttribute('height', h.toFixed(2));
    els.fillLabel.textContent = answered === TOTAL ? 'Your bottle is full' : `${answered} of ${TOTAL} drops`;
    const current = panel === 'review' ? -1 : QUESTIONS[state.index].chapter;
    els.legend.innerHTML = CHAPTERS.map((ch, c) => {
      const done = counts[c] === PER_CHAPTER[c];
      const cls = [done ? 'is-done' : '', c === current ? 'is-current' : ''].join(' ').trim();
      const tail = done
        ? '<svg class="i" aria-hidden="true"><use href="#i-check"/></svg>'
        : `${counts[c]}/${PER_CHAPTER[c]}`;
      return `<li class="${cls}" style="--c:${ch.color}"><i></i><span>${esc(ch.name)}</span><span class="n">${tail}</span></li>`;
    }).join('');
  }

  function fillBottle(animate = true) {
    if (bottles.flow) bottles.flow.set(chapterCounts(), animate);
  }

  /* ---------------- questions ---------------- */
  let swapTimer = 0;
  let advanceTimer = 0;

  function questionHTML(i) {
    const q = QUESTIONS[i];
    const ch = CHAPTERS[q.chapter];
    const firstOfChapter = QUESTIONS.findIndex((x) => x.chapter === q.chapter) === i;
    const chosen = state.answers[q.id];
    const options = q.options.map((text, k) => {
      const letter = LETTERS[k];
      const on = chosen === letter;
      return `
        <label class="opt${on ? ' is-selected' : ''}" style="--i:${k}">
          <input type="radio" name="answer" value="${letter}"${on ? ' checked' : ''}>
          <span class="opt-key" aria-hidden="true">${letter}</span>
          <span class="opt-text">${esc(text)}</span>
          <svg class="opt-check" aria-hidden="true"><use href="#i-check"/></svg>
        </label>`;
    }).join('');
    return `
      <p class="chip"><i></i>${esc(ch.name)}<span class="chip-of">· Chapter ${q.chapter + 1} of ${CHAPTERS.length}</span></p>
      <fieldset class="q">
        <legend>
          <span class="q-num">Question ${i + 1} of ${TOTAL}</span>
          <span class="q-text">${esc(q.text)}</span>
        </legend>
        ${firstOfChapter ? `<p class="q-intro">${esc(ch.blurb)} Choose one answer.</p>` : ''}
        <div class="opts">${options}</div>
      </fieldset>`;
  }

  function renderQuestion(i, dir) {
    const stage = els.qStage;
    const q = QUESTIONS[i];
    const paint = () => {
      stage.innerHTML = questionHTML(i);
      stage.dataset.qid = q.id;
      stage.dataset.dir = dir;
      stage.style.setProperty('--cc', CHAPTERS[q.chapter].color);
      stage.classList.remove('is-leaving', 'is-entering');
      if (motionOK() && dir !== 'none') {
        void stage.offsetWidth; // restart the entrance animation
        stage.classList.add('is-entering');
      }
      const target = $('input:checked', stage) || $('input', stage);
      if (target && (document.activeElement === document.body || stage.contains(document.activeElement) || !document.activeElement || document.activeElement.closest('#q-form'))) {
        target.focus({ preventScroll: true });
      }
    };
    clearTimeout(swapTimer);
    if (!motionOK() || dir === 'none' || !stage.firstElementChild) {
      paint();
      return;
    }
    stage.dataset.dir = dir;
    stage.classList.remove('is-entering');
    stage.classList.add('is-leaving');
    swapTimer = setTimeout(paint, 170);
  }

  function goTo(i, dir = 'fwd') {
    clearTimeout(advanceTimer);
    state.index = Math.min(Math.max(i, 0), TOTAL - 1);
    save();
    hideNeedAnswer();
    els.prevBtn.hidden = editing;
    els.nextLabel.textContent = editing ? 'Back to review' : state.index === TOTAL - 1 ? 'Review answers' : 'Next';
    renderQuestion(state.index, dir);
    updateProgress();
    if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: motionOK() ? 'smooth' : 'auto' });
  }

  function choose(letter, advance) {
    const qid = els.qStage.dataset.qid;
    if (!qid || els.qStage.classList.contains('is-leaving')) return;
    const q = QUESTIONS.find((x) => x.id === qid);
    const isNew = !state.answers[qid];
    state.answers[qid] = letter;
    if (!state.startedAt) state.startedAt = Date.now();
    save();
    $$('.opt', els.qStage).forEach((label) => {
      const input = $('input', label);
      const on = input.value === letter;
      label.classList.toggle('is-selected', on);
      if (on) input.checked = true;
    });
    hideNeedAnswer();
    if (isNew) {
      updateProgress();
      drip(bottles.flow, CHAPTERS[q.chapter].color, () => fillBottle(true));
    }
    // Only a tap/click or a letter key moves on. (A radio fires "change" right after "click",
    // so a non-advancing call must leave an already scheduled advance alone.)
    if (advance) {
      clearTimeout(advanceTimer);
      advanceTimer = setTimeout(next, motionOK() ? 430 : 200);
    }
  }

  function next() {
    clearTimeout(advanceTimer);
    if (panel !== 'question') return;
    const q = QUESTIONS[state.index];
    if (!state.answers[q.id]) {
      showNeedAnswer();
      return;
    }
    if (editing) {
      editing = false;
      openReview();
      return;
    }
    if (state.index < TOTAL - 1) goTo(state.index + 1, 'fwd');
    else openReview();
  }

  function prev() {
    clearTimeout(advanceTimer);
    if (editing) {
      editing = false;
      openReview();
      return;
    }
    if (state.index > 0) goTo(state.index - 1, 'back');
    else leaveFlow(false);
  }

  function showNeedAnswer() {
    els.qError.hidden = false;
    const opts = $('.opts', els.qStage);
    if (opts && motionOK()) {
      opts.classList.remove('shake');
      void opts.offsetWidth;
      opts.classList.add('shake');
    }
  }
  function hideNeedAnswer() { els.qError.hidden = true; }

  /* ---------------- review ---------------- */
  function showQuestionPanel() {
    panel = 'question';
    els.panelReview.hidden = true;
    els.panelQuestion.hidden = false;
  }

  function openReview() {
    const missing = firstUnanswered();
    if (missing !== -1) {
      showQuestionPanel();
      goTo(missing, 'fwd');
      showNeedAnswer();
      return;
    }
    clearTimeout(advanceTimer);
    panel = 'review';
    editing = false;
    els.panelQuestion.hidden = true;
    els.panelReview.hidden = false;
    renderReview();
    updateProgress();
    fillBottle(true);
    hideSubmitError();
    window.scrollTo(0, 0);
    $('#review-title').focus({ preventScroll: true });
  }

  function renderReview() {
    els.reviewList.innerHTML = CHAPTERS.map((ch, c) => {
      const rows = QUESTIONS.map((q, i) => ({ q, i })).filter(({ q }) => q.chapter === c).map(({ q, i }) => {
        const k = LETTERS.indexOf(state.answers[q.id]);
        return `
          <li><button type="button" class="rv-item${k < 0 ? ' is-missing' : ''}" data-edit="${i}">
            <span class="rv-q"><b>Q${i + 1}</b>${esc(q.text)}</span>
            <span class="rv-a">${k >= 0 ? esc(q.options[k]) : 'Not answered yet'}</span>
            <span class="rv-edit"><svg class="i" aria-hidden="true"><use href="#i-pencil"/></svg>Change</span>
          </button></li>`;
      }).join('');
      return `<section class="rv-group" style="--c:${ch.color}"><h3><i aria-hidden="true"></i>${esc(ch.name)}</h3><ol class="rv-items">${rows}</ol></section>`;
    }).join('');
  }

  function editAnswer(i) {
    editing = true;
    showQuestionPanel();
    goTo(i, 'none');
  }

  /* ---------------- submitting ---------------- */
  let submitting = false;

  function setSubmitting(on) {
    els.submitBtn.disabled = on;
    els.submitBtn.classList.toggle('is-loading', on);
    els.submitBtn.setAttribute('aria-busy', on ? 'true' : 'false');
    if (on) els.submitLabel.textContent = 'Sending your answers…';
  }

  function hideSubmitError() {
    els.submitError.hidden = true;
    els.submitLabel.textContent = 'Submit my answers';
  }

  function showSubmitError(err) {
    let text;
    if (navigator.onLine === false) {
      text = 'You seem to be offline. Check your internet connection and try again — your answers are safe on this device.';
    } else if (err && err.kind === 'server') {
      text = `${err.message} Please try again.`;
    } else if (err && err.name === 'AbortError') {
      text = 'The connection timed out. Please try again — your answers are safe on this device.';
    } else {
      text = 'Something went wrong while sending. Please try again in a moment — your answers are safe on this device.';
    }
    els.submitErrorText.textContent = text;
    els.submitError.hidden = false;
    els.submitLabel.textContent = 'Try again';
    if (err) console.warn('[survey] submit failed:', err);
  }

  async function postOnce(payload) {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), 30000) : 0;
    try {
      // text/plain keeps this a "simple" cross-origin request, which Apps Script accepts without a CORS preflight.
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        credentials: 'omit',
        cache: 'no-store',
        signal: controller ? controller.signal : undefined,
      });
      const body = await res.text();
      try {
        return JSON.parse(body);
      } catch (e) {
        const err = new Error('The survey server sent an unexpected reply.');
        err.kind = 'server';
        throw err;
      }
    } finally {
      clearTimeout(timer);
    }
  }

  async function postWithRetry(payload) {
    let lastError;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await postOnce(payload);
      } catch (err) {
        lastError = err;
        const network = err && (err.name === 'TypeError' || err.name === 'AbortError');
        if (!network || attempt === 2 || navigator.onLine === false) break;
        await wait(1200 * (attempt + 1));
      }
    }
    throw lastError;
  }

  async function submit() {
    if (submitting) return;
    const missing = firstUnanswered();
    if (missing !== -1) {
      editing = false;
      showQuestionPanel();
      goTo(missing, 'none');
      showNeedAnswer();
      return;
    }
    submitting = true;
    els.submitError.hidden = true;
    setSubmitting(true);
    const payload = {
      id: state.id,
      answers: QUESTIONS.reduce((acc, q) => { acc[q.id] = state.answers[q.id]; return acc; }, {}),
      durationSec: state.startedAt ? Math.max(0, Math.round((Date.now() - state.startedAt) / 1000)) : null,
    };
    try {
      if (!CONNECTED) {
        await wait(900); // preview mode: nothing is sent anywhere
        finish(true);
        return;
      }
      const reply = await postWithRetry(payload);
      if (reply && reply.result === 'success') {
        finish(false);
      } else {
        const err = new Error((reply && reply.error) || 'The survey server could not save your answers.');
        err.kind = 'server';
        throw err;
      }
    } catch (err) {
      setSubmitting(false);
      showSubmitError(err);
    } finally {
      submitting = false;
    }
  }

  function finish(preview) {
    setSubmitting(false);
    state = blankState(Date.now());
    state.preview = preview;
    save();
    editing = false;
    panel = 'question';
    showThanks(preview, true);
  }

  /* ---------------- thank you ---------------- */
  function showThanks(preview, play) {
    setView('thanks');
    replaceHistory({ survey: 'thanks' }, '', '#thanks');
    $('#thanks-preview').hidden = !preview;
    if (bottles.thanks) bottles.thanks.set(PER_CHAPTER, false);
    const v = views.thanks;
    v.classList.remove('play');
    if (play && motionOK()) {
      void v.offsetWidth;
      v.classList.add('play');
    }
    $('#thanks-title').focus({ preventScroll: true });
  }

  async function share() {
    const url = pageUrl();
    const data = {
      title: 'Perfume Market Research Survey',
      text: 'Got 5 minutes? Help with a perfume market research project — a quick survey for ages 10–20.',
      url,
    };
    if (navigator.share) {
      try {
        await navigator.share(data);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied — paste it to your friends!');
    } catch (err) {
      toast(`Share this link: ${url}`, 8000);
    }
  }

  /* ---------------- home ---------------- */
  function updateHome() {
    const n = answeredCount();
    const notice = $('#home-notice');
    const text = $('#home-notice-text');
    const actions = $('#home-notice-actions');
    const heroActions = $('#home-actions');
    const labels = $$('[data-action="start"] [data-label]');
    heroActions.hidden = false;
    if (n > 0) {
      labels.forEach((el) => { el.textContent = 'Continue the survey'; });
      text.textContent = `Welcome back! You’ve answered ${n} of ${TOTAL} questions — your answers were saved on this device.`;
      actions.innerHTML = '<button class="btn btn-ghost" type="button" data-action="restart">Start over</button>';
      notice.hidden = false;
    } else if (state.submittedAt) {
      labels.forEach((el) => { el.textContent = 'Start a new response'; });
      heroActions.hidden = true;
      text.textContent = 'Thank you — a response from this device has already been received! If someone else here would like to take part, they can start a new response.';
      actions.innerHTML = `
        <button class="btn btn-primary" type="button" data-action="share"><svg class="i" aria-hidden="true"><use href="#i-share"/></svg><span>Share with friends</span></button>
        <button class="btn btn-ghost" type="button" data-action="start"><span data-label>Start a new response</span></button>`;
      notice.hidden = false;
    } else {
      labels.forEach((el) => { el.textContent = 'Start the survey'; });
      notice.hidden = true;
    }
  }

  function restart(btn) {
    if (btn.dataset.confirm !== '1') {
      btn.dataset.confirm = '1';
      btn.textContent = 'Tap again to clear your answers';
      clearTimeout(restart.timer);
      restart.timer = setTimeout(() => {
        if (!btn.isConnected) return;
        btn.dataset.confirm = '';
        btn.textContent = 'Start over';
      }, 4000);
      return;
    }
    clearTimeout(restart.timer);
    state = blankState(state.submittedAt);
    save();
    fillBottle(false);
    updateHome();
    toast('Answers cleared — start whenever you’re ready.');
  }

  /* ---------------- history (guarded: some sandboxed frames refuse it) ---------------- */
  function pushHistory(data, title, url) {
    try { history.pushState(data, title, url); } catch (e) { /* no history here: the buttons still work */ }
  }
  function replaceHistory(data, title, url) {
    try { history.replaceState(data, title, url); } catch (e) { /* ignore */ }
  }

  /* ---------------- entering / leaving the survey ---------------- */
  function start() {
    if (!state.startedAt) state.startedAt = Date.now();
    state.preview = false;
    save();
    const target = firstUnanswered();
    enterFlow(target === -1 ? 'review' : Math.max(target, 0));
  }

  function enterFlow(target) {
    setView('flow');
    if (location.hash === '#survey') replaceHistory({ survey: true }, '', '#survey');
    else pushHistory({ survey: true }, '', '#survey');
    editing = false;
    fillBottle(false);
    if (target === 'review') {
      openReview();
    } else {
      showQuestionPanel();
      goTo(target, 'none');
    }
  }

  function leaveFlow(withToast) {
    clearTimeout(advanceTimer);
    editing = false;
    setView('home');
    replaceHistory(null, '', pageUrl());
    updateHome();
    if (withToast && answeredCount() > 0) toast('Your answers are saved — come back any time.');
  }

  function goHome() {
    setView('home');
    replaceHistory(null, '', pageUrl());
    updateHome();
  }

  // The phone's back button steps back through the questions instead of leaving the page.
  window.addEventListener('popstate', () => {
    if (view === 'flow') {
      if (editing || panel === 'review') {
        pushHistory({ survey: true }, '', '#survey');
        if (editing) { editing = false; openReview(); }
        else { showQuestionPanel(); goTo(TOTAL - 1, 'back'); }
        return;
      }
      if (state.index > 0) {
        pushHistory({ survey: true }, '', '#survey');
        goTo(state.index - 1, 'back');
        return;
      }
      clearTimeout(advanceTimer);
      setView('home');
      updateHome();
      return;
    }
    if (view === 'thanks') {
      setView('home');
      updateHome();
    }
  });

  /* ---------------- events ---------------- */
  document.addEventListener('click', (e) => {
    const edit = e.target.closest('[data-edit]');
    if (edit) {
      editAnswer(Number(edit.dataset.edit));
      return;
    }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    switch (el.dataset.action) {
      case 'start': e.preventDefault(); start(); break;
      case 'prev': prev(); break;
      case 'exit': leaveFlow(true); break;
      case 'submit': submit(); break;
      case 'share': share(); break;
      case 'home': goHome(); break;
      case 'restart': restart(el); break;
      default: break;
    }
  });

  // Pointer taps pick an answer and move on; arrow keys only move the selection.
  els.qStage.addEventListener('click', (e) => {
    const input = e.target.closest('input[type="radio"]');
    if (input && e.detail > 0) choose(input.value, true);
  });
  els.qStage.addEventListener('change', (e) => {
    const input = e.target.closest('input[type="radio"]');
    if (input && input.checked) choose(input.value, false);
  });

  $('#q-form').addEventListener('submit', (e) => {
    e.preventDefault();
    next();
  });

  document.addEventListener('keydown', (e) => {
    if (view !== 'flow' || panel !== 'question' || e.altKey || e.ctrlKey || e.metaKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    let idx = ['a', 'b', 'c', 'd'].indexOf(key);
    if (idx === -1) idx = ['1', '2', '3', '4'].indexOf(key);
    if (idx !== -1) {
      const input = $$('input[type="radio"]', els.qStage)[idx];
      if (!input || els.qStage.classList.contains('is-leaving')) return;
      e.preventDefault();
      input.checked = true;
      input.focus({ preventScroll: true });
      choose(input.value, true);
      return;
    }
    if (e.key === 'Enter' && !(e.target.closest && e.target.closest('button, a'))) {
      e.preventDefault();
      next();
    }
  });

  const topbar = $('.topbar');
  const onScroll = () => { if (view === 'home') topbar.classList.toggle('is-scrolled', window.scrollY > 8); };
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------------- toast ---------------- */
  let toastTimer = 0;
  function toast(message, ms = 3400) {
    els.toast.textContent = message;
    els.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { els.toast.hidden = true; }, ms);
  }

  /* ---------------- start-up ---------------- */
  $('#preview-badge').hidden = CONNECTED;
  if (!CONNECTED) console.info('[survey] Preview mode: add your Apps Script URL to assets/js/config.js to save answers to Google Sheets.');

  if (location.hash === '#survey') {
    if (!state.startedAt) state.startedAt = Date.now();
    const target = firstUnanswered();
    enterFlow(target === -1 ? 'review' : (state.answers[QUESTIONS[state.index].id] || state.index <= target ? state.index : target));
  } else if (location.hash === '#thanks' && state.submittedAt && answeredCount() === 0) {
    showThanks(state.preview, false);
  } else {
    if (location.hash === '#thanks') replaceHistory(null, '', pageUrl());
    setView('home');
    updateHome();
    onScroll();
    if (location.hash && location.hash.length > 1) {
      const anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (anchor) anchor.scrollIntoView();
    }
  }
})();
