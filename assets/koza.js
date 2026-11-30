/* ============================================================
   ПОЧТА КОЗЫ · общее ядро: конфиг, шаблоны, хранилище,
   синхронизация с Google Sheets, звук, снег, утилиты
   ============================================================ */
(function (global) {
  'use strict';

  var SLOTS = 37;
  var LS_CFG = 'koza.config.v1', LS_WORDS = 'koza.words.v1', LS_CACHE = 'koza.cache.v1',
      LS_ME = 'koza.guest.v1', LS_QUEUE = 'koza.queue.v1', LS_SEED = 'koza.seeded.v1', LS_SND = 'koza.sound.v1';

  /* ---------------- утилиты ---------------- */
  function load(k, def) { try { var v = localStorage.getItem(k); return v === null ? def : JSON.parse(v); } catch (e) { return def; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function uid() { return 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function debounce(fn, ms) { var t; return function () { var a = arguments, c = this; clearTimeout(t); t = setTimeout(function () { fn.apply(c, a); }, ms); }; }
  function indexOf(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return i; return -1; }
  function plural(n, a, b, c) { var m = n % 100, k = n % 10; return m > 10 && m < 20 ? c : k === 1 ? a : k > 1 && k < 5 ? b : c; }
  function ago(ts) {
    if (!ts) return '—';
    var s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 5) return 'только что';
    if (s < 60) return s + ' с назад';
    var m = Math.round(s / 60); if (m < 60) return m + ' мин назад';
    var h = Math.round(m / 60); if (h < 24) return h + ' ч назад';
    return new Date(ts).toLocaleDateString('ru-RU');
  }
  function copy(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(text)['catch'](fallback); }
    else fallback();
    function fallback() {
      var ta = document.createElement('textarea'); ta.value = text;
      ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
  }
  function download(name, text, mime) {
    var blob = new Blob([text], { type: (mime || 'text/plain') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob), a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    document.body.removeChild(a); setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }
  function toast(msg, kind, action) {
    var host = document.getElementById('toasts'); if (!host) return;
    var t = document.createElement('div'); t.className = 'toast ' + (kind || '');
    var s = document.createElement('span'); s.textContent = msg; t.appendChild(s);
    if (action) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = action.label;
      b.addEventListener('click', function () { action.fn(); kill(); }); t.appendChild(b);
    }
    host.appendChild(t);
    var life = setTimeout(kill, action ? 8000 : 3600);
    function kill() { clearTimeout(life); if (t.parentNode) { t.style.opacity = '0'; t.style.transform = 'translateY(8px)'; setTimeout(function () { if (t.parentNode) t.parentNode.removeChild(t); }, 220); } }
  }
  function confetti(host) {
    if (!host || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    var cols = ['#FF2D46', '#FF9E2C', '#FFD166', '#46D8FF', '#2BE08A', '#FF4FD8'];
    for (var i = 0; i < 34; i++) {
      (function (i) {
        var p = document.createElement('i');
        p.style.left = (Math.random() * 100) + 'vw';
        p.style.background = cols[i % cols.length];
        p.style.animationDuration = (1.1 + Math.random() * 1.1) + 's';
        p.style.animationDelay = (Math.random() * .25) + 's';
        p.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)';
        host.appendChild(p);
        setTimeout(function () { if (p.parentNode) p.parentNode.removeChild(p); }, 2600);
      })(i);
    }
  }

  /* ---------------- конфиг ---------------- */
  var config = Object.assign({ endpoint: '', adminToken: '', poll: 3000, lock: false, passcode: 'koza2027' }, load(LS_CFG, {}));
  function setConfig(patch) { config = Object.assign({}, config, patch); save(LS_CFG, config); return config; }

  /* ---------------- шаблоны (37 мест: 1–24 письмо, 25–37 ответ) ---------------- */
  var TEMPLATES = [
    {
      id: 'home', name: 'Домашний', tag: 'дом, кот, холодец',
      letter: { title: 'Письмо Козе', blocks: [
        { t: 'salute', s: 'Дорогая Коза!' },
        { t: 'p', s: 'Пишет тебе наш {{1}} стол. Мы собрались, чтобы проводить {{2}} декабрь и устроить {{3}} вечер.' },
        { t: 'p', s: 'Спасибо этому году за {{4}} сон, за {{5}} чай и за {{6}} отпуск.' },
        { t: 'p', s: 'А теперь наши просьбы. Мы люди простые, нам много не надо:' },
        { t: 'ul', items: [
          'чтобы у каждого из нас был {{7}} дом;',
          'чтобы в холодильнике всегда лежал {{8}} холодец;',
          'чтобы будильник был {{9}};',
          'чтобы кот был {{10}};',
          'чтобы телефон показывал только {{11}} прогноз;',
          'чтобы за окном шёл {{12}} снег;',
          'чтобы нас ждал {{13}} чемодан;',
          'чтобы каждый тост был {{14}};',
          'чтобы плед был {{15}};',
          'чтобы чайник был {{16}};',
          'чтобы интернет был {{17}};',
          'чтобы лифт был {{18}};',
          'чтобы понедельник был {{19}};',
          'чтобы мандарин был {{20}};',
          'чтобы серпантин был {{21}};',
          'чтобы февраль был {{22}};',
          'чтобы в доме всегда был {{23}} свет.'
        ] },
        { t: 'p', s: 'Ме-е-ечта у нас одна: чтобы этот вечер мы вспомнили как {{24}} праздник.' },
        { t: 'p', s: 'Обещаем не унывать и лезть вверх, даже если склон крутой. Ты же коза — ты доходишь туда, куда другие не доходят.' },
        { t: 'sign', s: 'Твой народ. Ме-е-е.' }
      ] },
      answer: { title: 'Ответ Козы', blocks: [
        { t: 'p', s: 'Ме-е-е. Письмо получила. Список прочитала, слезу пустила.' },
        { t: 'p', s: 'Выдаю вам 2027 год по месяцам. Расписываться не надо, просто забирайте:' },
        { t: 'p', s: 'январь — {{25}}, февраль — {{26}}, март — {{27}}, апрель — {{28}}, май — {{29}}, июнь — {{30}}, июль — {{31}}, август — {{32}}, сентябрь — {{33}}, октябрь — {{34}}, ноябрь — {{35}}, декабрь — {{36}}.' },
        { t: 'p', s: 'И весь {{37}} год — ваш.' },
        { t: 'sign', s: 'Ме-е-е. Коза.' }
      ] }
    },
    {
      id: 'road', name: 'Дорожный', tag: 'отпуск, море, поезд',
      letter: { title: 'Письмо Козе', blocks: [
        { t: 'salute', s: 'Дорогая Коза!' },
        { t: 'p', s: 'Пишет тебе наш {{1}} стол. Мы весь год мечтали про {{2}} отпуск и про {{3}} океан.' },
        { t: 'p', s: 'Просим на 2027-й, по пунктам:' },
        { t: 'ul', items: [
          'чтобы на столе лежал {{4}} билет;',
          'чтобы {{5}} чемодан собрался сам;',
          'чтобы {{6}} паспорт не терялся;',
          'чтобы {{7}} самолёт взлетел вовремя;',
          'чтобы {{8}} поезд шёл без опозданий;',
          'чтобы {{9}} отель оказался лучше, чем на фото;',
          'чтобы {{10}} пляж был пустым;',
          'чтобы {{11}} песок был тёплым;',
          'чтобы {{12}} закат длился дольше;',
          'чтобы {{13}} ветер был попутным;',
          'чтобы {{14}} навигатор не врал;',
          'чтобы {{15}} рюкзак влез под сиденье;',
          'чтобы {{16}} костёр разгорелся с одной спички;',
          'чтобы {{17}} гамак выдержал;',
          'чтобы {{18}} шезлонг достался нам;',
          'чтобы {{19}} багаж прилетел вместе с нами;',
          'чтобы {{20}} вокзал пах пирожками;',
          'чтобы {{21}} компас показывал на море;',
          'чтобы {{22}} рассвет мы встретили не в пробке;',
          'чтобы {{23}} август был длиннее.'
        ] },
        { t: 'p', s: 'И чтобы этот {{24}} вечер мы запомнили надолго.' },
        { t: 'p', s: 'Обещаем не унывать и лезть вверх, как ты умеешь. Ты же коза.' },
        { t: 'sign', s: 'Твой народ. Ме-е-е.' }
      ] },
      answer: { title: 'Ответ Козы', blocks: [
        { t: 'p', s: 'Ме-е-е. Собираю вам чемодан на 2027-й. Кладу:' },
        { t: 'p', s: '{{25}} билет, {{26}} паспорт, {{27}} зонтик, {{28}} крем, {{29}} фонарик, {{30}} плед, {{31}} компас, {{32}} бутерброд, {{33}} мандарин, {{34}} дождевик, {{35}} свитер, {{36}} шарф.' },
        { t: 'p', s: 'И на дно — {{37}} кипятильник.' },
        { t: 'sign', s: 'Больше не влезет. Ме-е-е. Коза.' }
      ] }
    },
    {
      id: 'table', name: 'Застольный', tag: 'шашлык, мангал, оливье',
      letter: { title: 'Письмо Козе', blocks: [
        { t: 'salute', s: 'Дорогая Коза!' },
        { t: 'p', s: 'Пишет тебе наш {{1}} стол. Мы весь вечер ждали {{2}} шашлык и {{3}} жульен.' },
        { t: 'p', s: 'Просим на 2027-й:' },
        { t: 'ul', items: [
          'чтобы {{4}} холодец дрожал как надо;',
          'чтобы {{5}} оливье не закончился;',
          'чтобы {{6}} мандарин чистился сам;',
          'чтобы {{7}} бутерброд не падал маслом вниз;',
          'чтобы {{8}} пирог поднялся;',
          'чтобы {{9}} чай не остывал;',
          'чтобы {{10}} кофе был крепким;',
          'чтобы {{11}} компот не кончался;',
          'чтобы {{12}} пряник был мягким;',
          'чтобы {{13}} зефир не лип к рукам;',
          'чтобы {{14}} мармелад блестел;',
          'чтобы {{15}} шоколад не таял в кармане;',
          'чтобы {{16}} сыр тянулся;',
          'чтобы {{17}} борщ был горячим;',
          'чтобы {{18}} плов удался;',
          'чтобы {{19}} квас был холодным;',
          'чтобы {{20}} мангал разжёгся с одной спички;',
          'чтобы {{21}} дым шёл в другую сторону;',
          'чтобы {{22}} соус подошёл ко всему;',
          'чтобы {{23}} чайник не пустел.'
        ] },
        { t: 'p', s: 'И чтобы этот {{24}} ужин мы вспоминали с улыбкой.' },
        { t: 'p', s: 'Обещаем не унывать и лезть вверх, даже если склон крутой. Ты же коза.' },
        { t: 'sign', s: 'Твой народ. Ме-е-е.' }
      ] },
      answer: { title: 'Ответ Козы', blocks: [
        { t: 'p', s: 'Ме-е-е. Утверждаю вам меню на 2027-й. Коза так решила:' },
        { t: 'p', s: '{{25}} завтрак, {{26}} обед, {{27}} полдник, {{28}} перекус, {{29}} десерт, {{30}} гарнир, {{31}} салат, {{32}} суп, {{33}} кисель, {{34}} лимонад, {{35}} морс, {{36}} сок.' },
        { t: 'p', s: 'И {{37}} лёд — по вкусу.' },
        { t: 'sign', s: 'Приятного года. Ме-е-е. Коза.' }
      ] }
    }
  ];

  var HINTS = ['пушистый', 'мстительный', 'гламурный', 'бетонный', 'влюблённый', 'дерзкий',
    'философский', 'наглый', 'сонный', 'бархатный', 'торжественный', 'ехидный', 'космический', 'упрямый'];

  /* ---------------- рендер шаблонов ---------------- */
  function slotHTML(n, words, opts) {
    var w = null;
    for (var i = 0; i < words.length; i++) if (words[i].n === n) { w = words[i]; break; }
    if (w) return '<mark class="w" data-slot="' + n + '" data-id="' + esc(w.id) + '" tabindex="0" role="button" title="Место №' + n + '">' +
      esc(w.word) + '<sup>' + n + '</sup></mark>';
    return '<span class="blank" data-slot="' + n + '" title="Место №' + n + ' свободно"><i>' + n + '</i> ‗‗‗‗</span>';
  }
  function inline(s, words, opts) {
    return esc(s).replace(/\{\{(\d+)\}\}/g, function (_, n) { return slotHTML(+n, words, opts); });
  }
  function renderBlocks(part, words, opts) {
    opts = opts || {};
    var h = opts.section ? '<section class="sec">' : '';
    h += '<div class="ltitle">' + esc(part.title) + '</div>';
    part.blocks.forEach(function (b) {
      if (b.t === 'ul') {
        h += '<ul>' + b.items.map(function (i) { return '<li>' + inline(i, words, opts) + '</li>'; }).join('') + '</ul>';
      } else {
        var cls = b.t === 'salute' ? 'lp salute' : b.t === 'sign' ? 'lp sign' : 'lp';
        h += '<p class="' + cls + '">' + inline(b.s, words, opts) + '</p>';
      }
    });
    return h + (opts.section ? '</section>' : '');
  }
  function plainPart(part, words) {
    function line(s) {
      return s.replace(/\{\{(\d+)\}\}/g, function (_, n) {
        for (var i = 0; i < words.length; i++) if (words[i].n === +n) return words[i].word.toUpperCase();
        return '______(№' + n + ')';
      });
    }
    var out = part.title.toUpperCase() + '\n\n';
    part.blocks.forEach(function (b) {
      if (b.t === 'ul') { b.items.forEach(function (i) { out += '— ' + line(i) + '\n'; }); out += '\n'; }
      else out += line(b.s) + '\n\n';
    });
    return out;
  }
  function plainText(tpl, words, which) {
    var t = '';
    if (which !== 'answer') t += plainPart(tpl.letter, words);
    if (which !== 'letter') t += (t ? '\n————————————\n\n' : '') + plainPart(tpl.answer, words);
    return t;
  }

  /* ---------------- валидация слова ---------------- */
  var BAD = /(ху[йеёияью]|пизд|еб[аоуиылн]|заеб|бля|сук[аи]|мудак|мудил|гандон|залуп|дроч|пид[оа]р|пидар|говн|жоп|ссан|мраз)/i;
  var REVIEW = /(уволен|увольн|сокращ|лишн|ненужн|бывш|прощальн|последн|покойн|умер|больн|нищ|бедн)/i;
  function needsReview(w) { return REVIEW.test(String(w || '').toLowerCase()); }
  function validateWord(raw) {
    var v = String(raw || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!v) return { ok: false, value: '', error: '' };
    if (/\s/.test(v)) return { ok: false, value: v, error: 'Только одно слово, без пробелов.' };
    if (!/^[а-яё-]+$/i.test(v)) return { ok: false, value: v, error: 'Кириллицей, пожалуйста: «пушистый».' };
    if (v.length < 3) return { ok: false, value: v, error: 'Слишком коротко — минимум 3 буквы.' };
    if (v.length > 22) return { ok: false, value: v, error: 'Не длиннее 22 букв.' };
    if (BAD.test(v)) return { ok: false, value: v, error: 'Коза такое не понесёт. Попробуй другое слово.' };
    var hint = /(ый|ий|ой|ыи|ии)$/.test(v) ? '' : 'Коза любит форму «какой?»: -ый, -ий, -ой. Но отправить можно.';
    return { ok: true, value: v, error: '', hint: hint };
  }

  /* ---------------- звук ---------------- */
  var Audio = {
    ctx: null, master: null, enabled: load(LS_SND, true) !== false,
    ensure: function () {
      if (!this.ctx) {
        var AC = global.AudioContext || global.webkitAudioContext; if (!AC) return;
        try { this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.gain.value = this.enabled ? .5 : 0; this.master.connect(this.ctx.destination); } catch (e) { return; }
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    },
    setEnabled: function (on) {
      this.enabled = on; save(LS_SND, on);
      if (this.master) this.master.gain.value = on ? .5 : 0;
      if (on) this.ensure();
    },
    note: function (f, at, dur, type, vol) {
      var c = this.ctx, o = c.createOscillator(), g = c.createGain();
      o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(vol || .3, at + .012);
      g.gain.exponentialRampToValueAtTime(.0001, at + dur);
      o.connect(g); g.connect(this.master); o.start(at); o.stop(at + dur + .03);
    },
    play: function (name) {
      if (!this.enabled) return; this.ensure(); if (!this.ctx) return;
      var t = this.ctx.currentTime + .01;
      if (name === 'click') this.note(760, t, .07, 'triangle', .16);
      else if (name === 'submit') { this.note(660, t, .16, 'triangle', .26); this.note(990, t + .09, .26, 'sine', .22); }
      else if (name === 'arrive') { this.note(1320, t, .38, 'sine', .2); this.note(1760, t + .04, .3, 'sine', .12); }
      else if (name === 'complete') { [523, 659, 784, 1047, 1319].forEach(function (f, i) { Audio.note(f, t + i * .1, .55, 'triangle', .22); }); }
      else if (name === 'error') { this.note(200, t, .18, 'sawtooth', .16); }
    }
  };

  /* ---------------- единый rAF-тикер ---------------- */
  var Ticker = {
    subs: [], raf: 0, last: 0, running: false,
    add: function (fn) { this.subs.push(fn); this.start(); },
    start: function () {
      if (this.running) return; this.running = true; this.last = performance.now();
      var self = this;
      function step(now) {
        if (!self.running) return;
        var dt = Math.min(64, now - self.last); self.last = now;
        if (!document.hidden) for (var i = 0; i < self.subs.length; i++) { try { self.subs[i](dt); } catch (e) {} }
        self.raf = requestAnimationFrame(step);
      }
      this.raf = requestAnimationFrame(step);
    },
    stop: function () { this.running = false; cancelAnimationFrame(this.raf); }
  };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) Ticker.last = performance.now(); });

  /* ---------------- снег ---------------- */
  var Snow = {
    cv: null, ctx: null, parts: [], density: 70, w: 0, h: 0, dpr: 1,
    init: function (cv) {
      if (!cv) return; this.cv = cv; this.ctx = cv.getContext('2d');
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) this.density = 0;
      this.resize(); var self = this;
      global.addEventListener('resize', debounce(function () { self.resize(); }, 160));
      Ticker.add(function (dt) { self.frame(dt); });
    },
    resize: function () {
      if (!this.cv) return;
      this.dpr = Math.min(2, global.devicePixelRatio || 1);
      this.w = global.innerWidth; this.h = global.innerHeight;
      this.cv.width = Math.floor(this.w * this.dpr); this.cv.height = Math.floor(this.h * this.dpr);
      this.cv.style.width = this.w + 'px'; this.cv.style.height = this.h + 'px';
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.sync();
    },
    setDensity: function (n) { this.density = clamp(+n || 0, 0, 160); this.sync(); },
    sync: function () {
      var cols = ['255,244,230', '70,216,255', '255,158,44', '255,79,216'];
      while (this.parts.length < this.density) {
        this.parts.push({ x: Math.random() * this.w, y: Math.random() * this.h,
          r: .8 + Math.random() * 2.6, vy: 8 + Math.random() * 26, ph: Math.random() * 6.28,
          sw: .3 + Math.random() * .9, a: .18 + Math.random() * .5, c: cols[Math.floor(Math.random() * cols.length)] });
      }
      if (this.parts.length > this.density) this.parts.length = this.density;
    },
    frame: function (dt) {
      if (!this.ctx || !this.density) { if (this.ctx) this.ctx.clearRect(0, 0, this.w, this.h); return; }
      var c = this.ctx, s = dt / 1000; c.clearRect(0, 0, this.w, this.h);
      for (var i = 0; i < this.parts.length; i++) {
        var p = this.parts[i];
        p.y += p.vy * s; p.ph += s * p.sw; p.x += Math.sin(p.ph) * 12 * s;
        if (p.y > this.h + 6) { p.y = -6; p.x = Math.random() * this.w; }
        if (p.x < -8) p.x = this.w + 6; else if (p.x > this.w + 8) p.x = -6;
        c.beginPath(); c.fillStyle = 'rgba(' + p.c + ',' + p.a + ')';
        c.arc(p.x, p.y, p.r, 0, 6.2832); c.fill();
      }
    }
  };

  /* ---------------- хранилище ---------------- */
  var SEED_WORDS = ['пушистый', 'мстительный', 'гламурный', 'бетонный', 'влюблённый', 'дерзкий',
    'философский', 'наглый', 'сонный', 'бархатный', 'торжественный', 'ехидный', 'космический', 'упрямый'];
  var SEED_NAMES = ['Аня', 'Сергей', 'Марина', 'Дима', 'Оля', 'Паша', 'Катя', 'Игорь', 'Лена', 'Тимур', 'Настя', 'Вова', 'Юля', 'Артём'];

  function seed() {
    if (load(LS_SEED, false)) return load(LS_WORDS, []);
    var now = Date.now(), arr = SEED_WORDS.map(function (w, i) {
      return { id: uid(), n: i + 1, word: w, name: SEED_NAMES[i], ts: now - (SEED_WORDS.length - i) * 92000, token: 'seed-' + i, flag: 0 };
    });
    save(LS_SEED, true); save(LS_WORDS, arr); return arr;
  }
  function renumber(arr) { arr.forEach(function (w, i) { w.n = i + 1; }); return arr; }

  var Store = {
    wor
