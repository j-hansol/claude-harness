/*
 * Prototype Player — Axure RP의 HTML Publish 결과물처럼 동작하는 프로토타입 뷰어.
 *  - 페이지 패널(사이트맵), 노트 패널(페이지 노트·위젯 노트·푸트노트), 콘솔(변수·패널 상태·인터랙션 기록)
 *  - 적응형 뷰, 배율(기본/너비/화면 맞춤), 핫스팟 표시, 이전/다음 페이지, #p=<페이지>&c=1 URL
 *  - 보기 전환: 와이어프레임(회색조) / 디자인(design.css 토큰), #...&f=wire|design. 내장 아이콘(wf-icon), 이미지 위젯(wf-img)
 *  - 인터랙션: 이벤트 → 케이스(조건) → 액션, [[식]] 표현식, 동적 패널 상태와 애니메이션, 마스터, 라이트박스
 * 서버 없이 index.html을 더블클릭해 연다(file://). 외부 라이브러리를 쓰지 않는다.
 * 이 파일은 수정하지 않는다. 화면은 features/*.js, 공통 영역은 masters.js에 정의한다.
 */
(function () {
  'use strict';

  const P = (window.Proto = {});
  const S = {
    config: {
      title: 'Prototype', home: null, vars: {}, roles: [], roleVar: 'role',
      pageWidth: 1280, align: 'center',
      views: [
        { id: 'base', name: '기본', width: 1280 },
        { id: 'tablet', name: '태블릿', width: 768 },
        { id: 'phone', name: '모바일', width: 375 }
      ]
    },
    pages: {}, order: [], features: {}, masters: {}, actions: {},
    vars: {}, panels: {}, params: {}, current: null, curFeature: null,
    errors: [], log: [], viewId: 'base', width: 1280, scale: 1, collapsed: {}
  };
  const IX = new WeakMap();
  const STOP = { stop: true };
  const LEGACY = '[data-goto],[data-back],[data-action],[data-set],[data-set-state],[data-open],[data-close],[data-toggle],[data-show],[data-hide]';
  const EVENTS = { click: 'onClick', dblclick: 'onDoubleClick', change: 'onChange', input: 'onInput', focusin: 'onFocus', focusout: 'onBlur', submit: 'onSubmit', mouseover: 'onMouseEnter', mouseout: 'onMouseLeave' };
  const EVENT_NAMES = { onLoad: '페이지 로드', onClick: '클릭', onDoubleClick: '더블클릭', onChange: '값 변경', onInput: '입력', onFocus: '포커스', onBlur: '포커스 해제', onSubmit: '제출', onMouseEnter: '마우스 진입', onMouseLeave: '마우스 이탈' };
  const ACTION_NAMES = { go: '링크 열기', back: '뒤로', setState: '패널 상태 설정', show: '표시', hide: '숨김', toggle: '표시 전환', setText: '텍스트 설정', setValue: '값 설정', setVar: '변수 설정', open: '라이트박스 열기', close: '닫기', wait: '대기', toast: '메시지', alert: '경고창', enable: '활성화', disable: '비활성화', focus: '포커스', scrollTo: '스크롤', error: '오류 표시', clearErrors: '오류 지우기', fire: '이벤트 발생', call: '스크립트 실행', refresh: '새로고침' };
  const STORE = 'proto:' + location.pathname;
  // 내장 아이콘: <i class="wf-icon" data-icon="search"></i>. 24×24 선 아이콘, currentColor로 그린다.
  const ICONS = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    cart: '<path d="M3 4h2l2 11h11l2-8H6.5"/><circle cx="9" cy="20" r="1.5"/><circle cx="17" cy="20" r="1.5"/>',
    star: '<path d="M12 3l2.8 5.8 6.2.9-4.5 4.4 1 6.2L12 17.4 6.5 20.3l1-6.2L3 9.7l6.2-.9z"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l2 2H4z"/><path d="M10 21h4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>',
    'arrow-left': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
    'arrow-right': '<path d="M5 12h14M13 6l6 6-6 6"/>',
    'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
    'arrow-down': '<path d="M12 5v14M6 13l6 6 6-6"/>',
    'chevron-down': '<path d="M6 9l6 6 6-6"/>',
    'chevron-right': '<path d="M9 6l6 6-6 6"/>',
    check: '<path d="M5 12l5 5L19 7"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18v.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    download: '<path d="M12 4v12M7 11l5 5 5-5M4 20h16"/>',
    filter: '<path d="M4 5h16l-6 8v6l-4-2v-4z"/>',
    sort: '<path d="M7 4v16M4 17l3 3 3-3M17 20V4M14 7l3-3 3 3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-6-6-9 9"/>',
    home: '<path d="M3 11l9-7 9 7v9H5v-9"/><path d="M10 20v-6h4v6"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
    logout: '<path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10"/>',
    more: '<circle cx="5" cy="12" r="1.2"/><circle cx="12" cy="12" r="1.2"/><circle cx="19" cy="12" r="1.2"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'
  };
  const FIDELITY = ['wire', 'design'];

  // ---------- 유틸 ----------
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));
  const canvas = () => $('#pp-canvas');
  const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const attr = (v) => String(v).replace(/["\\]/g, '\\$&');
  function store(k, v) { try { if (v === undefined) return JSON.parse(sessionStorage.getItem(STORE + k)); sessionStorage.setItem(STORE + k, JSON.stringify(v)); } catch (e) { return null; } }
  function pref(k, v) { try { if (v === undefined) return localStorage.getItem(STORE + k); localStorage.setItem(STORE + k, v); } catch (e) { return null; } }
  function fail(msg) { if (S.errors.indexOf(msg) < 0) S.errors.push(msg); if (window.console) console.error('[prototype] ' + msg); }
  function log(msg) { S.log.unshift(new Date().toTimeString().slice(0, 8) + '  ' + msg); S.log.length = Math.min(S.log.length, 200); }
  function typed(v) { return v === 'true' ? true : v === 'false' ? false : v !== '' && !isNaN(v) ? Number(v) : v; }
  function parsePairs(s) {
    const o = {};
    String(s || '').split(/[;&]/).forEach((kv) => {
      const i = kv.indexOf('='); if (i < 0) return;
      o[kv.slice(0, i).trim()] = typed(decodeURIComponent(kv.slice(i + 1).trim()));
    });
    return o;
  }

  // ---------- 정의 API ----------
  P.config = (c) => Object.assign(S.config, c);
  P.master = (name, def) => { S.masters[name] = typeof def === 'string' ? { html: def } : def; };
  P.action = (name, fn) => { S.actions[name] = fn; };
  P.feature = (id, title, fn) => {
    S.features[id] = { id, title };
    S.curFeature = id;
    try { fn(P); } catch (e) { fail(id + ' 정의 오류: ' + e.message); }
    S.curFeature = null;
  };
  P.page = (def) => {
    if (!def || !def.id || !def.title || def.html == null) return fail('page()에는 id, title, html이 필요합니다: ' + (def && def.id));
    if (S.pages[def.id]) fail('페이지 ID 중복: ' + def.id);
    def.feature = def.feature || S.curFeature || (def.id.match(/^F-\d+/) || [''])[0];
    S.pages[def.id] = def;
    if (S.order.indexOf(def.id) < 0) S.order.push(def.id);
  };
  P.load = (features) => {
    if (P.bundled) return start();
    const files = ['masters.js'].concat((features || []).map((f) => 'features/' + f + '.js'));
    (function next(i) {
      if (i >= files.length) return start();
      const s = document.createElement('script');
      s.src = files[i];
      s.onload = () => next(i + 1);
      s.onerror = () => { if (i > 0) fail('파일을 불러오지 못했습니다: ' + files[i]); next(i + 1); };
      document.body.appendChild(s);
    })(0);
  };
  window.addEventListener('error', (e) => fail((e.filename || '').split('/').pop() + ':' + e.lineno + ' ' + e.message));

  // ---------- 대상, 표현식 ----------
  function all(t) {
    if (!t) return [];
    if (typeof t !== 'string') return [t];
    const c = canvas();
    if (/^[#.[]/.test(t)) { try { return $$(t, c); } catch (e) { fail('선택자 오류: ' + t); return []; } }
    const a = attr(t);
    let r = $$('[data-note="' + a + '"],[data-name="' + a + '"],[data-panel="' + a + '"]', c);
    if (!r.length) { const byId = c.querySelector('[id="' + a + '"]'); if (byId) r = [byId]; }
    return r;
  }
  const one = (t) => all(t)[0];
  function scope(el) {
    return {
      vars: S.vars, params: S.params, view: S.viewId, el,
      value: (t) => { const e = one(t); return e ? (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value) : undefined; },
      text: (t) => { const e = one(t); return e ? e.textContent.trim() : ''; },
      state: (p) => S.panels[p],
      visible: (t) => { const e = one(t); return !!(e && !e.hidden && e.offsetParent !== null); },
      checked: (t) => { const e = one(t); return !!(e && e.checked); },
      len: (x) => String(x == null ? '' : x).length,
      trim: (x) => String(x == null ? '' : x).trim(),
      num: (x) => Number(x)
    };
  }
  function evaluate(expr, el) {
    try { return new Function('s', 'with (s) { return (' + expr + '); }')(scope(el)); }
    catch (e) { fail('표현식 오류 "' + expr + '": ' + e.message); return undefined; }
  }
  function interp(v, el) {
    if (typeof v !== 'string') return v;
    const m = v.match(/^\[\[([\s\S]+)\]\]$/);
    if (m) return evaluate(m[1], el);
    return v.replace(/\[\[([\s\S]+?)\]\]/g, (_, e) => { const r = evaluate(e, el); return r == null ? '' : r; });
  }

  // ---------- 애니메이션, 표시 ----------
  const KF = {
    fade: [{ opacity: 0 }, { opacity: 1 }],
    'slide-left': [{ transform: 'translateX(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    'slide-right': [{ transform: 'translateX(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    'slide-up': [{ transform: 'translateY(40px)', opacity: 0 }, { transform: 'none', opacity: 1 }],
    'slide-down': [{ transform: 'translateY(-40px)', opacity: 0 }, { transform: 'none', opacity: 1 }]
  };
  function anim(e, o, reverse) {
    const a = o && o.anim;
    if (!e || !a || !KF[a] || !e.animate) return Promise.resolve();
    const kf = KF[a].slice(); if (reverse) kf.reverse();
    return e.animate(kf, { duration: o.duration || 250, easing: 'ease' }).finished.catch(() => {});
  }
  const isModal = (e) => e.classList.contains('wf-modal');
  const isShown = (e) => (isModal(e) ? e.classList.contains('open') : !e.hidden);
  function showEl(e, o) { e.hidden = false; if (isModal(e)) e.classList.add('open'); return anim(isModal(e) ? $('.wf-dialog', e) || e : e, o, false); }
  function hideEl(e, o) { return anim(isModal(e) ? $('.wf-dialog', e) || e : e, o, true).then(() => { if (isModal(e)) e.classList.remove('open'); else e.hidden = true; }); }

  async function setPanel(name, st, o) {
    const ps = $$('[data-panel="' + attr(name) + '"]', canvas());
    if (!ps.length) { fail('동적 패널 없음: ' + name); return; }
    let target = st;
    for (const p of ps) {
      const states = $$(':scope > [data-state]', p);
      const ids = states.map((s) => s.dataset.state);
      if (st === 'next' || st === 'prev') {
        let i = ids.indexOf(S.panels[name]) + (st === 'next' ? 1 : -1);
        i = o && o.wrap === false ? Math.max(0, Math.min(ids.length - 1, i)) : (i + ids.length) % ids.length;
        target = ids[i];
      }
      if (ids.indexOf(target) < 0) { fail('패널 "' + name + '"에 상태 "' + target + '" 없음'); return; }
      const from = states.find((s) => !s.hidden), to = states[ids.indexOf(target)];
      if (from === to) continue;
      await Promise.all([from ? anim(from, o, true).then(() => { from.hidden = true; }) : null, (to.hidden = false, anim(to, o, false))]);
      states.forEach((s) => { s.hidden = s !== to; });
    }
    S.panels[name] = target;
    bind();
  }

  // ---------- 액션 ----------
  function fieldError(t, msg) {
    const e = one(t); if (!e) return;
    const f = e.closest('.wf-field') || e.parentNode;
    let err = $('.wf-err', f);
    if (!err) { err = document.createElement('div'); err.className = 'wf-err'; f.appendChild(err); }
    err.textContent = msg || ''; err.hidden = !msg;
  }
  function clearErrors() { $$('.wf-err', canvas()).forEach((e) => { e.textContent = ''; e.hidden = true; }); }
  function findFn(name) {
    const page = S.pages[S.current];
    if (page && page.actions && page.actions[name]) return page.actions[name];
    for (const m in S.masters) if (S.masters[m].actions && S.masters[m].actions[name]) return S.masters[m].actions[name];
    return S.actions[name];
  }
  function modalOf(id, el) { return id ? one(id.charAt(0) === '#' ? id : '#' + id) : (el && el.closest('.wf-modal')) || $('.wf-modal.open', canvas()); }
  const A = {
    go(x, id, params, target) {
      const p = {}; for (const k in params || {}) p[k] = interp(params[k], x.el);
      if (target === 'new') { window.open(location.href.split('#')[0] + '#' + hashFor(interp(id, x.el), p), '_blank'); return; }
      go(interp(id, x.el), p); return STOP;
    },
    back() { history.back(); return STOP; },
    setState: (x, panel, st, o) => setPanel(panel, interp(st, x.el), o),
    show: (x, t, o) => Promise.all(all(t).map((e) => showEl(e, o))),
    hide: (x, t, o) => Promise.all(all(t).map((e) => hideEl(e, o))),
    toggle: (x, t, o) => Promise.all(all(t).map((e) => (isShown(e) ? hideEl(e, o) : showEl(e, o)))),
    setText(x, t, v) { all(t).forEach((e) => { e.textContent = interp(v, x.el); }); },
    setValue(x, t, v) { const r = interp(v, x.el); all(t).forEach((e) => { if (e.type === 'checkbox' || e.type === 'radio') e.checked = !!r; else e.value = r == null ? '' : r; }); },
    setVar(x, k, v) { S.vars[k] = interp(v, x.el); store('vars', S.vars); syncRole(); bind(); },
    open(x, id, o) { const m = modalOf(id, null); if (!m) return fail('라이트박스 없음: ' + id); return showEl(m, o); },
    close(x, id, o) { const m = modalOf(id, x.el); if (m) return hideEl(m, o); },
    wait: (x, ms) => new Promise((r) => setTimeout(r, ms || 0)),
    toast(x, m) { toast(interp(m, x.el)); },
    alert(x, m) { window.alert(interp(m, x.el)); },
    enable(x, t) { all(t).forEach((e) => { e.disabled = false; }); },
    disable(x, t) { all(t).forEach((e) => { e.disabled = true; }); },
    focus(x, t) { const e = one(t); if (e) e.focus(); },
    scrollTo(x, t) { const e = one(t); if (e) e.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
    error(x, t, m) { fieldError(t, interp(m, x.el)); },
    clearErrors() { clearErrors(); },
    fire(x, t, ev) { const e = one(t); if (e) return fireIx(e, /^on/.test(ev) ? ev : 'on' + ev.charAt(0).toUpperCase() + ev.slice(1), null); },
    call(x, name, ...args) { const fn = findFn(name); if (!fn) return fail('스크립트 없음: ' + name); return fn(ctx(), x.el, ...args); },
    refresh() { render(S.current, true); return STOP; }
  };
  function describeAction(a) {
    const n = ACTION_NAMES[a[0]] || a[0];
    const parts = a.slice(1).filter((v) => v != null).map((v) => (typeof v === 'object' ? Object.keys(v).map((k) => k + '=' + v[k]).join(', ') : String(v)));
    return n + (parts.length ? ' ' + parts.join(' ') : '');
  }
  async function runActions(list, el) {
    for (const a of list || []) {
      const fn = A[a[0]];
      if (!fn) { fail('알 수 없는 액션: ' + a[0]); continue; }
      log('    → ' + describeAction(a));
      let r;
      try { r = await fn({ el }, ...a.slice(1)); } catch (e) { fail(a[0] + ' 실행 오류: ' + e.message); }
      if (r === STOP) return STOP;
    }
  }
  function normCases(h) {
    if (!h) return [];
    if (typeof h === 'function') return [{ fn: h }];
    if (!Array.isArray(h)) return [h];
    if (h.length && Array.isArray(h[0])) return [{ do: h }];
    return h;
  }
  async function fireIx(el, evName, ev) {
    const b = IX.get(el); if (!b) return false;
    const cases = normCases(b.def[evName]); if (!cases.length) return false;
    log(b.label + ' › ' + (EVENT_NAMES[evName] || evName));
    for (const c of cases) {
      if (c.if && !evaluate(c.if, el)) { log('  ✗ ' + (c.case || c.if)); continue; }
      log('  ✓ ' + (c.case || (c.if ? c.if : '케이스 1')));
      let r;
      if (c.fn) { try { r = await c.fn(ctx(), el, ev); } catch (e) { fail(b.label + ' 스크립트 오류: ' + e.message); } }
      else r = await runActions(c.do, el);
      if (r !== STOP) after();
      return true;
    }
    after();
    return true;
  }

  // ---------- 스크립트용 컨텍스트 (actions 함수, onLoad 함수에 전달) ----------
  function ctx() {
    return {
      page: S.pages[S.current], params: S.params, vars: S.vars, view: S.viewId,
      $: (s) => $(s, canvas()), $$: (s) => $$(s, canvas()), el: one,
      get: (k) => S.vars[k],
      set: (k, v) => { if (typeof k === 'object') Object.assign(S.vars, k); else S.vars[k] = v; store('vars', S.vars); syncRole(); bind(); },
      go: (id, params) => go(id, params), back: () => history.back(),
      state: (panel, st, o) => (st === undefined ? S.panels[panel] : setPanel(panel, st, o)),
      value: (t) => scope().value(t),
      show: (t, o) => A.show({}, t, o), hide: (t, o) => A.hide({}, t, o), toggle: (t, o) => A.toggle({}, t, o),
      open: (id, o) => A.open({}, id, o), close: (id, o) => A.close({}, id, o),
      run: (actions) => runActions(actions, null),
      toast, alert: (m) => window.alert(m), confirm: (m) => window.confirm(m),
      fieldError, clearErrors,
      refresh: () => bind(), render: () => render(S.current, true)
    };
  }

  // ---------- 렌더링 ----------
  const html = (def, c) => (typeof def.html === 'function' ? def.html(c) : def.html);
  function expandMasters(root, depth) {
    if (depth > 4) return;
    $$('[data-master]', root).forEach((el) => {
      if (el.dataset.ppDone) return;
      el.dataset.ppDone = '1';
      const m = S.masters[el.dataset.master];
      if (!m) { el.innerHTML = '<div class="pp-error">마스터 없음: ' + esc(el.dataset.master) + '</div>'; return; }
      el.innerHTML = html(m, ctx());
      expandMasters(el, depth + 1);
    });
  }
  function attachIx(root, def, label, isPage) {
    const ix = (def && def.interactions) || {};
    Object.keys(ix).forEach((k) => {
      if (k === 'page') return;
      let els = $$('[data-note="' + attr(k) + '"],[data-name="' + attr(k) + '"]', root);
      if (isPage) els = els.filter((e) => !e.closest('[data-master]'));
      if (!els.length) fail(label + ': 인터랙션 대상 위젯 없음 "' + k + '"');
      els.forEach((e) => { IX.set(e, { def: ix[k], label: label + ' ' + k }); e.setAttribute('data-pp-ix', ''); e.setAttribute('data-pp-hot', ''); });
    });
  }
  function bind() {
    const c = canvas();
    $$('[data-if]', c).forEach((e) => { e.hidden = !evaluate(e.dataset.if, e); });
    $$('[data-text]', c).forEach((e) => { const v = evaluate(e.dataset.text, e); e.textContent = v == null ? '' : v; });
    $$('[data-disabled]', c).forEach((e) => { e.disabled = !!evaluate(e.dataset.disabled, e); });
    layout();
  }
  function resolveView() {
    const views = S.config.views || [];
    const page = S.pages[S.current] || {};
    const want = pref('view') || 'auto';
    let v = views.find((x) => x.id === want);
    if (!v && views.length) {
      const avail = window.innerWidth; // Axure처럼 브라우저 폭으로 뷰를 고른다

      const sorted = views.slice().sort((a, b) => b.width - a.width);
      v = sorted.find((x) => x.width <= avail) || sorted[sorted.length - 1];
    }
    S.viewId = v ? v.id : 'base';
    S.width = (!v || v.id === (views[0] && views[0].id)) ? page.width || (v && v.width) || S.config.pageWidth : v.width;
  }
  function render(id, keep) {
    const page = S.pages[id], c = canvas();
    S.current = id;
    if (!keep) S.panels = {};
    if (!page) {
      c.innerHTML = '<div class="pp-error">페이지를 찾을 수 없습니다: ' + esc(id) + '</div>';
      renderSide(); renderTree(); return;
    }
    const role = S.vars[S.config.roleVar];
    if (page.roles && page.roles.length && page.roles.indexOf(role) < 0 && page.deny) {
      toast('권한 없음(' + role + ') → ' + page.deny);
      log('권한 없음(' + role + '): ' + id + ' → ' + page.deny);
      return go(page.deny, {}, true);
    }
    resolveView();
    c.dataset.view = S.viewId;
    try { c.innerHTML = html(page, ctx()); } catch (e) { c.innerHTML = '<div class="pp-error">' + esc(id + ' 렌더링 오류: ' + e.message) + '</div>'; }
    if (page.roles && page.roles.length && page.roles.indexOf(role) < 0) {
      c.insertAdjacentHTML('afterbegin', '<div class="wf-alert error">현재 역할 <b>' + esc(role) + '</b>은(는) 이 페이지에 접근할 수 없습니다. 허용 역할: ' + esc(page.roles.join(', ')) + '</div>');
    }
    expandMasters(c, 0);
    decorate(c);
    $$('[data-master]', c).forEach((root) => attachIx(root, S.masters[root.dataset.master], '마스터 ' + root.dataset.master, false));
    attachIx(c, page, id, true);
    $$(LEGACY, c).forEach((e) => e.setAttribute('data-pp-hot', ''));
    $$('[data-panel]', c).forEach((p) => {
      const name = p.dataset.panel, first = $(':scope > [data-state]', p);
      const st = S.panels[name] || p.dataset.default || (first && first.dataset.state);
      S.panels[name] = st;
      $$(':scope > [data-state]', p).forEach((s) => { s.hidden = s.dataset.state !== st; });
    });
    document.title = page.title + ' · ' + S.config.title;
    $('#pp-page-title').textContent = page.title;
    $('#pp-page-id').textContent = page.id + (page.path ? '  ' + page.path : '');
    $('#pp-stage').scrollTop = 0;
    bind();
    if (!keep) {
      log('페이지 로드: ' + id + ' ' + page.title);
      const pl = page.interactions && page.interactions.page;
      if (pl && pl.onLoad) { IX.set(c, { def: pl, label: id }); fireIx(c, 'onLoad', null); }
      if (typeof page.onLoad === 'function') { try { page.onLoad(ctx()); } catch (e) { fail(id + ' onLoad 오류: ' + e.message); } }
    }
    renderSide(); renderTree();
  }
  // 아이콘과 이미지 위젯을 채운다.
  function decorate(root) {
    $$('.wf-icon[data-icon]', root).forEach((e) => {
      const p = ICONS[e.dataset.icon];
      if (!p) { fail('아이콘 없음: ' + e.dataset.icon + ' (사용 가능: ' + Object.keys(ICONS).join(', ') + ')'); return; }
      e.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
    });
    $$('.wf-img[data-src]', root).forEach((e) => {
      if (e.classList.contains('has-src')) return;
      const img = document.createElement('img');
      img.src = e.dataset.src; img.alt = e.dataset.alt || '';
      img.onerror = () => { e.classList.remove('has-src'); img.remove(); fail('이미지를 열 수 없습니다: ' + e.dataset.src); };
      e.classList.add('has-src'); e.appendChild(img);
    });
  }
  function applyFidelity() {
    canvas().dataset.fidelity = S.fidelity;
    const sel = $('#pp-fidelity'); if (sel) sel.value = S.fidelity;
  }
  function after() { bind(); renderSide(); }
  function hashFor(id, params) {
    return 'p=' + encodeURIComponent(id) + Object.keys(params || {}).map((k) => '&' + k + '=' + encodeURIComponent(params[k])).join('');
  }
  function go(id, params, replace) {
    const h = '#' + hashFor(id, params);
    if (replace) { history.replaceState(null, '', h); route(); }
    else if (location.hash === h) route();
    else location.hash = h;
  }
  function route() {
    const h = location.hash.slice(1);
    let q = {};
    if (h && h.indexOf('p=') !== 0 && h.indexOf('&p=') < 0) { // 이전 형식 #F-001-S1?id=1
      const i = h.indexOf('?');
      q = parsePairs(i < 0 ? '' : h.slice(i + 1)); q.p = decodeURIComponent(i < 0 ? h : h.slice(0, i));
    } else q = parsePairs(h);
    const id = q.p;
    if (q.c === 1) { $('#pp-app').classList.add('no-pages', 'no-side'); }
    if (FIDELITY.indexOf(q.f) >= 0 && q.f !== S.fidelity) { S.fidelity = q.f; pref('fidelity', q.f); applyFidelity(); }
    delete q.p; delete q.c; delete q.g; delete q.f;
    S.params = q;
    render(id || S.config.home || S.order[0]);
  }

  // ---------- 배율, 푸트노트, 핫스팟 ----------
  function layout() {
    const c = canvas(), f = $('#pp-frame'), st = $('#pp-stage');
    if (!c || !st.clientWidth) return;
    c.style.width = S.width + 'px';
    const h = c.offsetHeight, sw = st.clientWidth - 32, sh = st.clientHeight - 32;
    const mode = pref('scale') || 'default';
    let s = mode === 'width' ? sw / S.width : mode === 'fit' ? Math.min(sw / S.width, sh / h) : 1;
    s = Math.max(0.1, s);
    S.scale = s;
    c.style.transform = s === 1 ? '' : 'scale(' + s + ')';
    f.style.width = S.width * s + 'px';
    f.style.height = h * s + 'px';
    f.style.margin = S.config.align === 'left' ? '0' : '0 auto';
    footnotes();
  }
  function noteItems() {
    const page = S.pages[S.current]; if (!page) return [];
    const items = [];
    const add = (def, src, root, isPage) => {
      const el = def.elements || {}, ix = def.interactions || {};
      const keys = Object.keys(el).concat(Object.keys(ix).filter((k) => k !== 'page' && !(k in el)));
      keys.forEach((k) => {
        const d = typeof el[k] === 'string' ? { notes: el[k] } : el[k] || {};
        items.push({ key: k, id: isPage ? page.id + '-' + k : src + ':' + k, name: d.name || k, notes: d.notes, ix: ix[k], root, isPage, src });
      });
    };
    add(page, page.id, canvas(), true);
    const seen = {};
    $$('[data-master]', canvas()).forEach((root) => {
      const n = root.dataset.master; if (seen[n] || !S.masters[n]) return; seen[n] = 1;
      add(S.masters[n], '마스터 ' + n, root, false);
    });
    return items;
  }
  function widgetOf(item) {
    let els = $$('[data-note="' + attr(item.key) + '"],[data-name="' + attr(item.key) + '"]', item.root);
    if (item.isPage) els = els.filter((e) => !e.closest('[data-master]'));
    return els[0];
  }
  function footnotes() {
    const c = canvas();
    $$('.pp-fn', c).forEach((n) => n.remove());
    if (pref('fn') === '0') return;
    const base = c.getBoundingClientRect();
    noteItems().forEach((it, i) => {
      if (!it.notes) return;
      const e = widgetOf(it);
      if (!e || !e.offsetParent) return;
      const r = e.getBoundingClientRect(), m = document.createElement('span');
      m.className = 'pp-fn'; m.textContent = i + 1;
      m.style.left = (r.left - base.left) / S.scale + 'px';
      m.style.top = (r.top - base.top) / S.scale + 'px';
      c.appendChild(m);
    });
  }
  function flashHotspots() {
    const c = canvas();
    c.classList.remove('pp-hot-flash'); void c.offsetWidth; c.classList.add('pp-hot-flash');
    clearTimeout(flashHotspots.t); flashHotspots.t = setTimeout(() => c.classList.remove('pp-hot-flash'), 700);
  }

  // ---------- 이벤트 ----------
  function legacy(ev) {
    const el = ev.target.closest(LEGACY);
    if (!el || !canvas().contains(el)) return false;
    const on = el.dataset.on || (el.tagName === 'FORM' ? 'submit' : el.matches('select,input[type=checkbox],input[type=radio]') ? 'change' : 'click');
    if (on !== ev.type) return false;
    if (ev.type === 'click' && el.tagName === 'A') ev.preventDefault();
    const d = el.dataset, list = [];
    if (d.set) { const o = parsePairs(d.set); Object.keys(o).forEach((k) => list.push(['setVar', k, o[k]])); }
    if (d.setState) d.setState.split(';').forEach((p) => { const kv = p.split(':'); if (kv[1]) list.push(['setState', kv[0].trim(), kv[1].trim()]); });
    if (d.show) list.push(['show', d.show]);
    if (d.hide) list.push(['hide', d.hide]);
    if (d.toggle) list.push(['toggle', d.toggle]);
    if (d.open) list.push(['open', d.open]);
    if (d.close !== undefined) list.push(['close', d.close || null]);
    if (d.action) list.push(['call', d.action, ev]);
    if (d.goto) list.push(['go', d.goto, parsePairs(d.params)]);
    else if (d.back !== undefined) list.push(['back']);
    log((d.note || el.tagName.toLowerCase()) + ' › ' + (EVENT_NAMES[EVENTS[ev.type]] || ev.type));
    (async () => {
      for (const a of list) {
        if (a[0] === 'call') {
          const fn = findFn(a[1]);
          if (!fn) { fail('스크립트 없음: ' + a[1]); toast('정의되지 않은 액션: ' + a[1]); return; }
          log('    → 스크립트 실행 ' + a[1]);
          let r; try { r = await fn(ctx(), el, ev); } catch (e) { fail(a[1] + ' 오류: ' + e.message); return; }
          if (r === false) return after();
          continue;
        }
        log('    → ' + describeAction(a));
        if ((await A[a[0]]({ el }, ...a.slice(1))) === STOP) return;
      }
      after();
    })();
    return true;
  }
  function onEvent(ev) {
    if (ev.type === 'submit') ev.preventDefault();
    const name = EVENTS[ev.type];
    let el = ev.target.closest('[data-pp-ix]'), handled = false;
    while (el && canvas().contains(el) && el !== canvas()) {
      const b = IX.get(el);
      if (b && b.def[name]) {
        if ((name === 'onMouseEnter' || name === 'onMouseLeave') && ev.relatedTarget && el.contains(ev.relatedTarget)) return;
        if (ev.type === 'click' && (el.tagName === 'A' || el.closest('a'))) ev.preventDefault();
        fireIx(el, name, ev); handled = true; break;
      }
      el = el.parentElement && el.parentElement.closest('[data-pp-ix]');
    }
    if (!handled && name !== 'onMouseEnter' && name !== 'onMouseLeave' && name !== 'onFocus' && name !== 'onBlur') handled = legacy(ev);
    if (!handled && ev.type === 'click' && !ev.target.closest('input,select,textarea,label,button,a,.pp-fn')) flashHotspots();
  }

  // ---------- 페이지 패널 ----------
  const ICON_FOLDER = '<svg viewBox="0 0 16 16" class="pp-ico"><path d="M1.5 3h5l1.5 1.5h6.5v9h-13z" fill="none" stroke="currentColor"/></svg>';
  const ICON_PAGE = '<svg viewBox="0 0 16 16" class="pp-ico"><path d="M3.5 1.5h6l3 3v10h-9z M9.5 1.5v3h3" fill="none" stroke="currentColor"/></svg>';
  function treeData() {
    const view = pref('tree') || 'menu', q = ($('#pp-search').value || '').toLowerCase();
    const root = { children: {}, pages: [] };
    S.order.forEach((id) => {
      const p = S.pages[id];
      if (q && (p.title + ' ' + p.id).toLowerCase().indexOf(q) < 0) return;
      const path = view === 'feature'
        ? [p.feature + ' ' + ((S.features[p.feature] || {}).title || '')]
        : p.menu === false || !p.menu ? ['(메뉴 외)'] : [].concat(p.menu);
      let n = root;
      path.forEach((seg) => { n = n.children[seg] = n.children[seg] || { children: {}, pages: [] }; });
      n.pages.push(p);
    });
    return { root, view };
  }
  function renderTree() {
    const { root, view } = treeData();
    const draw = (n, path) => {
      let h = '<ul>';
      Object.keys(n.children).forEach((k) => {
        const key = view + '/' + path + k, closed = S.collapsed[key];
        h += '<li><div class="pp-folder' + (closed ? ' closed' : '') + '" data-key="' + esc(key) + '"><span class="pp-caret"></span>' + ICON_FOLDER + esc(k) + '</div>' + draw(n.children[k], path + k + '/') + '</li>';
      });
      n.pages.forEach((p) => {
        h += '<li><a href="#' + esc(hashFor(p.id)) + '" class="' + (p.id === S.current ? 'on' : '') + '">' + ICON_PAGE + '<span>' + esc(p.title) + '</span><small>' + esc(p.id) + '</small></a></li>';
      });
      return h + '</ul>';
    };
    $('#pp-tree').innerHTML = S.order.length ? draw(root, '') : '<p class="pp-empty">정의된 페이지가 없습니다.</p>';
    $$('#pp-tree-tabs button').forEach((b) => b.classList.toggle('on', b.dataset.view === view));
  }

  // ---------- 노트 / 콘솔 패널 ----------
  function mdLite(t) {
    const out = []; let list = false;
    esc(t).split(/\n/).forEach((line) => {
      const l = line.trim()
        .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>')
        .replace(/\b(F-\d+-S\d+)\b/g, (m) => (S.pages[m] ? '<a href="#' + hashFor(m) + '">' + m + '</a>' : m));
      if (/^- /.test(l)) { if (!list) { out.push('<ul>'); list = true; } out.push('<li>' + l.slice(2) + '</li>'); return; }
      if (list) { out.push('</ul>'); list = false; }
      if (l) out.push('<p>' + l + '</p>');
    });
    if (list) out.push('</ul>');
    return out.join('');
  }
  function fields(notes) {
    if (!notes) return '';
    if (typeof notes === 'string') return '<div class="pp-field">' + mdLite(notes) + '</div>';
    return Object.keys(notes).map((k) => '<div class="pp-field"><div class="pp-field-name">' + esc(k) + '</div>' + mdLite(notes[k]) + '</div>').join('');
  }
  function describeIx(def) {
    return Object.keys(def || {}).map((ev) => {
      const cs = normCases(def[ev]);
      return '<div class="pp-ix-ev"><b>' + esc(EVENT_NAMES[ev] || ev) + '</b>' + cs.map((c) =>
        '<div class="pp-ix-case">' + (c.case || c.if ? '<span class="pp-ix-cond">' + esc(c.case || '') + (c.if ? ' <i>If ' + esc(c.if) + '</i>' : '') + '</span>' : '') +
        '<ul>' + (c.fn ? '<li>스크립트 실행</li>' : (c.do || []).map((a) => '<li>' + esc(describeAction(a)) + '</li>').join('')) + '</ul></div>').join('') + '</div>';
    }).join('');
  }
  function links(page) {
    let src = ''; try { src = html(page, ctx()); } catch (e) { return []; }
    const out = [], re = /data-goto="([^"]+)"/g; let m;
    while ((m = re.exec(src))) if (out.indexOf(m[1]) < 0) out.push(m[1]);
    JSON.stringify(page.interactions || {}, (k, v) => { if (Array.isArray(v) && v[0] === 'go' && typeof v[1] === 'string' && out.indexOf(v[1]) < 0) out.push(v[1]); return v; });
    return out;
  }
  function renderNotes() {
    const page = S.pages[S.current];
    if (!page) return '';
    const f = S.features[page.feature] || {};
    let h = '<div class="pp-sec"><div class="pp-sec-title">' + esc(page.title) + '</div><table class="pp-meta">' +
      '<tr><td>ID</td><td><code>' + esc(page.id) + '</code></td></tr>' +
      '<tr><td>기능</td><td>' + esc(page.feature + ' ' + (f.title || '')) + '</td></tr>' +
      (page.path ? '<tr><td>URL</td><td><code>' + esc(page.path) + '</code></td></tr>' : '') +
      (page.roles ? '<tr><td>권한</td><td>' + esc(page.roles.join(', ')) + '</td></tr>' : '') + '</table></div>';
    if (page.notes) h += '<div class="pp-sec"><div class="pp-sec-head">페이지 노트</div>' + fields(page.notes) + '</div>';
    if (page.interactions && page.interactions.page) h += '<div class="pp-sec"><div class="pp-sec-head">페이지 인터랙션</div>' + describeIx(page.interactions.page) + '</div>';
    const items = noteItems();
    if (items.length) {
      h += '<div class="pp-sec"><div class="pp-sec-head">위젯 노트<label class="pp-fn-toggle"><input type="checkbox" id="pp-fn-check"' + (pref('fn') === '0' ? '' : ' checked') + '> 푸트노트</label></div><ol class="pp-widgets">';
      items.forEach((it, i) => {
        h += '<li data-i="' + i + '"><div class="pp-w-head">' + (it.notes ? '<span class="pp-fnum">' + (i + 1) + '</span>' : '<span class="pp-fnum none"></span>') +
          '<strong>' + esc(it.name) + '</strong><span class="pp-id">' + esc(it.id) + '</span></div>' +
          fields(it.notes) + (it.ix ? '<div class="pp-ix">' + describeIx(it.ix) + '</div>' : '') + '</li>';
      });
      h += '</ol></div>';
    }
    return h;
  }
  function renderConsole() {
    const page = S.pages[S.current];
    let h = '<div class="pp-sec"><div class="pp-sec-head">변수</div><table class="pp-meta">';
    Object.keys(S.vars).forEach((k) => { h += '<tr><td>' + esc(k) + '</td><td><input data-pp-var="' + esc(k) + '" value="' + esc(S.vars[k]) + '"></td></tr>'; });
    h += '</table></div>';
    const panels = Object.keys(S.panels);
    if (panels.length) {
      h += '<div class="pp-sec"><div class="pp-sec-head">동적 패널</div><table class="pp-meta">';
      panels.forEach((name) => {
        const p = $('[data-panel="' + attr(name) + '"]', canvas());
        const states = p ? $$(':scope > [data-state]', p).map((s) => s.dataset.state) : [];
        h += '<tr><td>' + esc(name) + '</td><td><select data-pp-panel="' + esc(name) + '">' + states.map((s) => '<option' + (s === S.panels[name] ? ' selected' : '') + '>' + esc(s) + '</option>').join('') + '</select></td></tr>';
      });
      h += '</table></div>';
    }
    if (page) {
      const out = links(page), into = S.order.filter((id) => id !== page.id && links(S.pages[id]).indexOf(page.id) >= 0);
      if (out.length || into.length) {
        h += '<div class="pp-sec"><div class="pp-sec-head">페이지 전이</div><table class="pp-meta">';
        out.forEach((id) => { h += '<tr><td>→</td><td>' + (S.pages[id] ? '<a href="#' + esc(hashFor(id)) + '">' + esc(id + ' ' + S.pages[id].title) + '</a>' : '<span class="pp-bad">' + esc(id) + ' (없는 페이지)</span>') + '</td></tr>'; });
        into.forEach((id) => { h += '<tr><td>←</td><td><a href="#' + esc(hashFor(id)) + '">' + esc(id + ' ' + S.pages[id].title) + '</a></td></tr>'; });
        h += '</table></div>';
      }
    }
    if (S.errors.length) h += '<div class="pp-sec"><div class="pp-sec-head pp-bad">오류 ' + S.errors.length + '건</div><pre class="pp-log pp-bad">' + esc(S.errors.slice(-30).join('\n')) + '</pre></div>';
    h += '<div class="pp-sec"><div class="pp-sec-head">인터랙션 기록<button class="pp-mini" id="pp-log-clear">지우기</button></div><pre class="pp-log">' + esc(S.log.join('\n')) + '</pre></div>';
    return h;
  }
  function renderSide() {
    const tab = pref('tab') || 'notes';
    $$('#pp-side-tabs button').forEach((b) => {
      b.classList.toggle('on', b.dataset.tab === tab);
      if (b.dataset.tab === 'console') b.innerHTML = '콘솔' + (S.errors.length ? ' <span class="pp-badge">' + S.errors.length + '</span>' : '');
    });
    const body = $('#pp-side-body');
    const active = document.activeElement;
    if (active && body.contains(active) && active.matches('input')) return; // 변수 편집 중에는 다시 그리지 않는다
    body.innerHTML = tab === 'console' ? renderConsole() : renderNotes();
  }
  function syncRole() {
    const sel = $('#pp-role'), roles = S.config.roles || [];
    sel.hidden = !roles.length;
    sel.innerHTML = roles.map((r) => '<option value="' + esc(r) + '"' + (r === S.vars[S.config.roleVar] ? ' selected' : '') + '>역할: ' + esc(r) + '</option>').join('');
  }
  function toast(msg) {
    const t = $('#pp-toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200);
  }

  // ---------- 시작 ----------
  function resetVars() { S.vars = Object.assign({}, S.config.vars); }
  function start() {
    resetVars();
    Object.assign(S.vars, store('vars') || {});
    $('#pp-project').textContent = S.config.title;
    const app = $('#pp-app'), narrow = window.innerWidth < 900;
    if (pref('pages') === '0' || (narrow && pref('pages') !== '1')) app.classList.add('no-pages');
    if (pref('side') === '0' || (narrow && pref('side') !== '1')) app.classList.add('no-side');
    const syncButtons = () => {
      $('#pp-btn-side').classList.toggle('on', !app.classList.contains('no-side'));
      $('#pp-btn-pages').classList.toggle('on', !app.classList.contains('no-pages'));
      $('#pp-btn-hot').classList.toggle('on', canvas().classList.contains('pp-hot'));
    };
    canvas().classList.toggle('pp-hot', pref('hot') === '1');
    const views = S.config.views || [];
    $('#pp-view').hidden = !views.length;
    $('#pp-view').innerHTML = '<option value="auto">뷰: 자동</option>' + views.map((v) => '<option value="' + esc(v.id) + '">뷰: ' + esc(v.name) + ' (' + v.width + ')</option>').join('');
    $('#pp-view').value = pref('view') || 'auto';
    $('#pp-scale').value = pref('scale') || 'default';
    S.fidelity = [pref('fidelity'), S.config.fidelity].find((f) => FIDELITY.indexOf(f) >= 0) || 'wire';
    applyFidelity();
    if ($('#pp-fidelity')) $('#pp-fidelity').onchange = function () { S.fidelity = this.value; pref('fidelity', this.value); applyFidelity(); log('보기 변경: ' + (this.value === 'design' ? '디자인' : '와이어프레임')); setTimeout(layout, 0); };

    $('#pp-btn-pages').onclick = () => { app.classList.toggle('no-pages'); pref('pages', app.classList.contains('no-pages') ? '0' : '1'); syncButtons(); setTimeout(layout, 0); };
    $('#pp-btn-side').onclick = () => { app.classList.toggle('no-side'); pref('side', app.classList.contains('no-side') ? '0' : '1'); syncButtons(); setTimeout(layout, 0); };
    $('#pp-btn-hot').onclick = () => { canvas().classList.toggle('pp-hot'); pref('hot', canvas().classList.contains('pp-hot') ? '1' : '0'); syncButtons(); };
    $('#pp-btn-reset').onclick = () => { store('vars', null); resetVars(); S.log = []; syncRole(); render(S.current); toast('변수와 상태를 초기화했습니다'); };
    $('#pp-view').onchange = function () { pref('view', this.value); render(S.current, true); };
    $('#pp-scale').onchange = function () { pref('scale', this.value); layout(); };
    $('#pp-role').onchange = function () { S.vars[S.config.roleVar] = this.value; store('vars', S.vars); log('역할 변경: ' + this.value); render(S.current); };
    const step = (d) => { const i = S.order.indexOf(S.current) + d; if (i >= 0 && i < S.order.length) go(S.order[i]); };
    $('#pp-prev').onclick = () => step(-1);
    $('#pp-next').onclick = () => step(1);
    $('#pp-search').oninput = renderTree;
    $$('#pp-tree-tabs button').forEach((b) => { b.onclick = () => { pref('tree', b.dataset.view); renderTree(); }; });
    $('#pp-expand').onclick = () => { S.collapsed = {}; renderTree(); };
    $('#pp-collapse').onclick = () => { $$('#pp-tree .pp-folder').forEach((f) => { S.collapsed[f.dataset.key] = 1; }); renderTree(); };
    $('#pp-tree').onclick = (e) => { const f = e.target.closest('.pp-folder'); if (f) { S.collapsed[f.dataset.key] = !S.collapsed[f.dataset.key]; renderTree(); } };
    $$('#pp-side-tabs button').forEach((b) => { b.onclick = () => { pref('tab', b.dataset.tab); renderSide(); }; });
    const side = $('#pp-side-body');
    side.onclick = (e) => {
      if (e.target.id === 'pp-log-clear') { S.log = []; S.errors = []; renderSide(); return; }
      const li = e.target.closest('li[data-i]'); if (!li) return;
      const it = noteItems()[li.dataset.i], el = it && widgetOf(it); if (!el) return;
      el.scrollIntoView({ block: 'center', behavior: 'smooth' });
      el.classList.remove('pp-flash'); void el.offsetWidth; el.classList.add('pp-flash');
    };
    side.onchange = (e) => {
      if (e.target.id === 'pp-fn-check') { pref('fn', e.target.checked ? '1' : '0'); footnotes(); }
      if (e.target.dataset.ppPanel) { log('콘솔 › 패널 상태 ' + e.target.dataset.ppPanel + ' = ' + e.target.value); setPanel(e.target.dataset.ppPanel, e.target.value).then(renderSide); }
      if (e.target.dataset.ppVar) { S.vars[e.target.dataset.ppVar] = typed(e.target.value); store('vars', S.vars); log('콘솔 › 변수 ' + e.target.dataset.ppVar + ' = ' + e.target.value); syncRole(); e.target.blur(); bind(); renderSide(); }
    };
    Object.keys(EVENTS).forEach((t) => canvas().addEventListener(t, onEvent));
    window.addEventListener('hashchange', route);
    window.addEventListener('resize', () => { clearTimeout(start.r); start.r = setTimeout(() => { if ((pref('view') || 'auto') === 'auto') render(S.current, true); else layout(); }, 120); });
    if (window.ResizeObserver) new ResizeObserver(() => { clearTimeout(start.o); start.o = setTimeout(layout, 30); }).observe(canvas());
    syncRole(); syncButtons();
    route();
  }
})();
