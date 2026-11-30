/* ============================================================
   CONCRETE HOUR — application
   Hash router, views, lightbox, menu, enquiry form.
   No dependencies. Everything runs from index.html.
   ============================================================ */
(function () {
  'use strict';

  var D = window.CH_DATA;
  var R = window.CH_RENDER;
  var app = document.getElementById('main');
  var main = document.getElementById('main');
  var edgeEl = document.getElementById('edgeText');
  var lightbox = document.getElementById('lightbox');
  var menu = document.getElementById('menu');
  var menuBtn = document.getElementById('menuBtn');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- utilities ---------- */

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }

  /* ---------- index of plates ---------- */

  var PLATES = [];
  var PLATE_MAP = {};
  D.series.forEach(function (s) {
    s.plates.forEach(function (p) {
      p.series = s;
      PLATES.push(p);
      PLATE_MAP[p.id] = p;
    });
  });

  function seriesBySlug(slug) {
    for (var i = 0; i < D.series.length; i++) if (D.series[i].slug === slug) return D.series[i];
    return null;
  }

  /* ---------- canvas rendering ---------- */

  var drawIO = null;
  var drawQueue = [];
  var resizeTimer = null;

  function drawOne(canvas) {
    if (!canvas || !R) return;
    var k = canvas.getAttribute('data-k');
    var v = canvas.getAttribute('data-v') || '';
    var seed = parseInt(canvas.getAttribute('data-seed'), 10) || 1;
    try {
      R.draw(canvas, k, v, seed);
      canvas.setAttribute('data-drawn', '1');
    } catch (e) {
      /* a failed plate should never take the page down */
      canvas.style.background = '#c9c9c9';
    }
  }

  function initCanvases(root) {
    var canvases = $$('canvas[data-k]', root || app);
    if (drawIO) drawIO.disconnect();
    drawIO = null;

    if (!('IntersectionObserver' in window)) {
      canvases.forEach(drawOne);
      return;
    }
    drawIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        drawOne(en.target);
        drawIO.unobserve(en.target);
      });
    }, { rootMargin: '500px 0px', threshold: 0.01 });

    canvases.forEach(function (c) { drawIO.observe(c); });
    clearTimeout(drainTimer);
    drainTimer = setTimeout(drainQueue, 450);
  }

  function redrawAll() {
    $$('canvas[data-k]', app).forEach(function (c) {
      c.removeAttribute('data-drawn');
      drawOne(c);
    });
    if (lightbox && !lightbox.hidden) drawLightboxPlate();
  }

  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(redrawAll, 220);
  });

  /* guarantee: anything the observer misses gets drawn in the background */
  var drainTimer = null;
  function drainQueue() {
    var pending = $$('canvas[data-k]', app).filter(function (c) {
      return !c.hasAttribute('data-drawn');
    });
    if (!pending.length) return;
    pending.slice(0, 2).forEach(drawOne);
    drainTimer = setTimeout(drainQueue, 70);
  }

  /* draw ahead of fast scrolling so nothing is ever left blank */
  var scrollTick = null;
  function drawAhead() {
    scrollTick = null;
    var vh = window.innerHeight || 800;
    $$('canvas[data-k]', app).forEach(function (c) {
      if (c.hasAttribute('data-drawn')) return;
      var r = c.getBoundingClientRect();
      if (r.top < vh * 2 && r.bottom > -vh) drawOne(c);
    });
  }
  window.addEventListener('scroll', function () {
    if (scrollTick) return;
    scrollTick = requestAnimationFrame(drawAhead);
  }, { passive: true });

  /* ---------- reveal ---------- */

  var revealIO = null;
  function initReveals(root) {
    var els = $$('.reveal', root || app);
    if (revealIO) revealIO.disconnect();
    if (reduceMotion || !('IntersectionObserver' in window)) {
      els.forEach(function (el) { el.classList.add('in'); });
      return;
    }
    revealIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        revealIO.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    els.forEach(function (el) { revealIO.observe(el); });
    /* safety net: never leave content hidden */
    setTimeout(function () { els.forEach(function (el) { el.classList.add('in'); }); }, 1600);
  }

  /* ---------- plate markup ---------- */

  function frameHtml(p, extraClass, label) {
    var ar = p.ar.replace(/\s/g, '');
    return '<span class="frame ' + (extraClass || '') + '" style="aspect-ratio:' + ar + '">' +
      '<canvas data-k="' + p.k + '" data-v="' + p.v + '" data-seed="' + p.seed + '" role="img" aria-label="' +
      esc(label || (p.t + '. ' + p.m + '.')) + '"></canvas></span>';
  }

  function captionHtml(p) {
    return '<figcaption class="plate-cap">' +
      '<span class="cap-no">' + esc(p.no) + '</span>' +
      '<span class="cap-body">' +
      '<span class="cap-title">' + esc(p.t) + '</span>' +
      '<span class="cap-text">' + esc(p.cap) + '</span>' +
      '<span class="cap-meta mono">' + esc(p.m) + ' · ' + esc(p.s) + ' · ' + esc(p.e) + '</span>' +
      '</span></figcaption>';
  }

  /* ---------- views ---------- */

  function viewHome() {
    var s0 = D.series[0], s1 = D.series[1], s2 = D.series[2];
    var hero = PLATE_MAP['t06'];
    var trio = [PLATE_MAP['t02'], PLATE_MAP['s04'], PLATE_MAP['e04']];

    var seriesRows = D.series.map(function (s) {
      return '<li><a class="series-row" href="#/series/' + s.slug + '">' +
        '<span class="sr-no mono">' + s.no + '</span>' +
        '<span class="sr-title">' + esc(s.title) + '</span>' +
        '<span class="sr-meta mono">' + esc(s.place) + ' · ' + esc(s.years) + '</span>' +
        '<span class="sr-count mono">' + s.count + ' plates</span>' +
        '<span class="sr-thumb"><canvas data-k="' + s.plates[0].k + '" data-v="' + s.plates[0].v + '" data-seed="' + s.plates[0].seed + '" role="img" aria-label="' + esc(s.title) + ', first plate"></canvas></span>' +
        '</a></li>';
    }).join('');

    var trioHtml = trio.map(function (p, i) {
      return '<figure class="trio-item trio-' + (i + 1) + '">' +
        '<button class="frame-btn" data-lightbox="' + p.id + '" aria-label="View ' + esc(p.t) + '">' +
        frameHtml(p) + '</button>' +
        '<figcaption class="mono trio-cap"><span>' + esc(p.no) + '</span><span>' + esc(p.t) + '</span></figcaption>' +
        '</figure>';
    }).join('');

    return '' +
      '<section class="hero wrap">' +
      '<div class="hero-head mono reveal">' +
      '<span>Mara Ilves — photographs 2014–2026</span>' +
      '<span>Rotterdam, NL · 51.92° N, 4.48° E</span>' +
      '</div>' +
      '<div class="hero-body">' +
      '<div class="hero-copy reveal">' +
      '<h1 class="display"><span class="d-row">Concrete</span><span class="d-row"><span>Hour</span><span class="d-rule" aria-hidden="true"></span></span></h1>' +
      '<p class="lede">A long study of post-war housing, made in the twenty minutes after dawn when concrete and sky are the same tone.</p>' +
      '<div class="hero-cta">' +
      '<a class="btn" href="#/work">View the work</a>' +
      '<a class="link-arrow" href="#/enquire">Prints &amp; commissions</a>' +
      '</div>' +
      '</div>' +
      '<figure class="hero-plate reveal">' +
      '<a class="frame-btn" href="#/series/' + hero.series.slug + '" aria-label="' + esc(hero.t) + '">' +
      frameHtml(hero) + '</a>' +
      '<figcaption class="mono"><span>Plate ' + esc(hero.no) + '</span><span>' + esc(hero.t) + ', ' + hero.y + '</span></figcaption>' +
      '</figure>' +
      '</div>' +
      '</section>' +

      '<section class="section wrap" id="work">' +
      '<div class="section-head mono reveal"><span>01 — Work</span><span>Four series · 2018–2024</span></div>' +
      '<h2 class="h2 reveal">Selected series</h2>' +
      '<ol class="series-list reveal">' + seriesRows + '</ol>' +
      '</section>' +

      '<section class="section wrap">' +
      '<div class="section-head mono reveal"><span>02 — Plates</span><span>' + PLATES.length + ' photographs</span></div>' +
      '<h2 class="h2 reveal">Selected plates</h2>' +
      '<div class="plate-trio">' + trioHtml + '</div>' +
      '<p class="more-link reveal"><a class="link-arrow" href="#/plates">Index of all plates</a></p>' +
      '</section>' +

      '<section class="section wrap statement reveal">' +
      '<div class="section-head mono"><span>03 — Statement</span><span>On working slowly</span></div>' +
      '<blockquote class="pull">' + esc(D.statement[1]) + '</blockquote>' +
      '<p class="statement-link"><a class="link-arrow" href="#/about">About Mara Ilves</a></p>' +
      '</section>' +

      '<section class="cta">' +
      '<div class="wrap cta-inner reveal">' +
      '<div class="cta-copy">' +
      '<p class="mono">04 — Enquire</p>' +
      '<h2 class="cta-title">Prints, commissions<br>and licensing</h2>' +
      '</div>' +
      '<div class="cta-side">' +
      '<p>Silver and platinum prints are made to order in the Rotterdam studio. Commissions are accepted for architectural and documentary work from February 2027.</p>' +
      '<a class="btn btn-light" href="#/enquire">Start an enquiry</a>' +
      '</div>' +
      '</div>' +
      '</section>';
  }

  function viewWork() {
    var rows = D.series.map(function (s) {
      return '<li class="work-row reveal">' +
        '<a href="#/series/' + s.slug + '">' +
        '<span class="work-num mono">' + s.no + '</span>' +
        '<span class="work-text">' +
        '<span class="work-title">' + esc(s.title) + '</span>' +
        '<span class="work-stand">' + esc(s.standfirst) + '</span>' +
        '<span class="mono work-meta">' + esc(s.place) + ' · ' + esc(s.years) + ' · ' + s.count + ' plates</span>' +
        '</span>' +
        '<span class="work-thumb">' + frameHtml(s.plates[0]) + '</span>' +
        '</a></li>';
    }).join('');

    return '' +
      '<header class="page-head wrap">' +
      '<p class="mono reveal">Work — 2018–2024</p>' +
      '<h1 class="page-title reveal">Four series</h1>' +
      '<p class="page-lede reveal">Housing estates, stairwells and the small formal accidents of a city. Each series is a single body of work, printed by hand and shown here plate by plate.</p>' +
      '</header>' +
      '<ol class="work-index wrap">' + rows + '</ol>' +
      '<div class="wrap"><p class="more-link"><a class="link-arrow" href="#/plates">Or browse the index of plates</a></p></div>';
  }

  function viewSeries(slug) {
    var s = seriesBySlug(slug);
    if (!s) return view404();

    var idx = D.series.indexOf(s);
    var next = D.series[(idx + 1) % D.series.length];
    var prev = D.series[(idx - 1 + D.series.length) % D.series.length];

    var indexHtml = s.plates.map(function (p) {
      return '<li><button type="button" class="pi-link" data-scroll="p-' + p.id + '" aria-label="Scroll to plate ' + p.no + '">' +
        '<span class="mono">' + p.no + '</span><span>' + esc(p.t) + '</span></button></li>';
    }).join('');

    var platesHtml = s.plates.map(function (p, i) {
      var sizeClass = i % 3 === 1 ? 'w-70' : (i % 3 === 2 ? 'w-58' : 'w-100');
      return '<figure class="plate ' + sizeClass + ' reveal" id="p-' + p.id + '">' +
        '<button class="frame-btn" data-lightbox="' + p.id + '" aria-label="View plate ' + p.no + ', ' + esc(p.t) + '">' +
        frameHtml(p) + '</button>' +
        captionHtml(p) + '</figure>';
    }).join('');

    return '' +
      '<article class="series-page wrap">' +
      '<header class="series-head">' +
      '<div class="mono series-crumb reveal"><a href="#/work">Work</a><span aria-hidden="true">/</span><span>Series ' + s.no + ' of ' + pad(D.series.length) + '</span></div>' +
      '<h1 class="page-title reveal">' + esc(s.title) + '</h1>' +
      '<p class="standfirst reveal">' + esc(s.standfirst) + '</p>' +
      '<div class="essay reveal">' + s.essay.map(function (para) { return '<p>' + esc(para) + '</p>'; }).join('') + '</div>' +
      '<p class="mono series-meta reveal">' + s.count + ' plates · ' + esc(s.place) + ' · ' + esc(s.years) + '</p>' +
      '</header>' +
      '<div class="series-body">' +
      '<nav class="plate-index" aria-label="Plates in this series"><ol>' + indexHtml + '</ol></nav>' +
      '<div class="plates-flow">' + platesHtml + '</div>' +
      '</div>' +
      '<nav class="series-nav" aria-label="Series navigation">' +
      '<a class="sn-prev" href="#/series/' + prev.slug + '"><span class="mono">← Previous</span><span class="sn-title">' + esc(prev.title) + '</span></a>' +
      '<a class="sn-next" href="#/series/' + next.slug + '"><span class="mono">Next →</span><span class="sn-title">' + esc(next.title) + '</span></a>' +
      '</nav>' +
      '</article>';
  }

  function viewPlates() {
    var chips = '<button type="button" class="chip" data-filter="all" aria-pressed="true">All <span class="chip-n">' + PLATES.length + '</span></button>';
    chips += D.series.map(function (s) {
      return '<button type="button" class="chip" data-filter="' + s.slug + '" aria-pressed="false">' + esc(s.title) + ' <span class="chip-n">' + s.count + '</span></button>';
    }).join('');

    var cells = PLATES.map(function (p) {
      return '<button type="button" class="cell" data-lightbox="' + p.id + '" data-series="' + p.series.slug + '" style="--ar:' + p.ar.replace(/\s/g, '') + '" aria-label="' + esc(p.t) + ', plate ' + p.no + ' of ' + p.series.title + '">' +
        '<span class="cell-frame"><canvas data-k="' + p.k + '" data-v="' + p.v + '" data-seed="' + p.seed + '" role="img" aria-label="' + esc(p.t) + '"></canvas></span>' +
        '<span class="cell-cap mono"><span>' + esc(p.no) + '</span><span>' + esc(p.t) + '</span></span>' +
        '</button>';
    }).join('');

    return '' +
      '<header class="page-head wrap">' +
      '<p class="mono reveal">Index of plates</p>' +
      '<h1 class="page-title reveal">Plates</h1>' +
      '<p class="page-lede reveal">' + PLATES.length + ' photographs from four series. Open any plate to read its caption and move through the sequence with the arrow keys.</p>' +
      '</header>' +
      '<div class="wrap">' +
      '<div class="filters reveal" role="group" aria-label="Filter plates by series">' + chips + '</div>' +
      '<div class="sheet reveal" id="sheet">' + cells + '</div>' +
      '<p class="mono sheet-count" id="sheetCount" role="status">Showing ' + PLATES.length + ' plates</p>' +
      '</div>';
  }

  function viewAbout() {
    var A = D.about;
    var windowPlate = { k: 'window', seed: 7103, ar: '4 / 5', no: '—', t: 'Studio window, Badhuisstraat', cap: '', m: '', s: '', e: '' };

    var ex = A.exhibitions.map(function (r) {
      return '<li><span class="mono cv-year">' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span><span class="cv-where">' + esc(r[2]) + '</span></li>';
    }).join('');
    var pub = A.publications.map(function (r) {
      return '<li><span class="mono cv-year">' + esc(r[0]) + '</span><span>' + esc(r[1]) + '</span><span class="cv-where">' + esc(r[2]) + '</span></li>';
    }).join('');
    var col = A.collections.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('');

    return '' +
      '<header class="page-head wrap">' +
      '<p class="mono reveal">About</p>' +
      '<h1 class="page-title reveal">Mara Ilves</h1>' +
      '<p class="page-lede reveal">Photographer, born 1984 in Tallinn. Working in black and white, on large-format film, from a studio above a former bathhouse in Rotterdam.</p>' +
      '</header>' +
      '<div class="wrap about-grid">' +
      '<div class="about-copy">' +
      A.bio.map(function (p) { return '<p class="reveal">' + esc(p) + '</p>'; }).join('') +
      '<h2 class="h3 reveal">Process</h2>' +
      A.process.map(function (p) { return '<p class="reveal">' + esc(p) + '</p>'; }).join('') +
      '</div>' +
      '<figure class="about-plate reveal">' +
      '<span class="frame" style="aspect-ratio:4/5"><canvas data-k="window" data-v="studio" data-seed="7103" role="img" aria-label="A bright studio window cast on a plaster wall"></canvas></span>' +
      '<figcaption class="mono"><span>Studio</span><span>Badhuisstraat 19, Rotterdam</span></figcaption>' +
      '</figure>' +
      '</div>' +
      '<section class="wrap cv reveal">' +
      '<div class="section-head mono"><span>Curriculum</span><span>Selected</span></div>' +
      '<div class="cv-grid">' +
      '<div><h2 class="h3">Exhibitions</h2><ul class="cv-list">' + ex + '</ul></div>' +
      '<div><h2 class="h3">Publications</h2><ul class="cv-list">' + pub + '</ul>' +
      '<h2 class="h3 cv-gap">Collections</h2><ul class="cv-list cv-plain">' + col + '</ul></div>' +
      '</div>' +
      '</section>' +
      '<section class="wrap about-contact reveal">' +
      '<p class="mono">Studio</p>' +
      '<div class="about-contact-body">' +
      '<address>' + D.site.address.map(function (l) { return esc(l); }).join('<br>') + '</address>' +
      '<p><a class="link-arrow" href="mailto:' + esc(D.site.email) + '">' + esc(D.site.email) + '</a></p>' +
      '<p class="mono">' + esc(D.site.phone) + '</p>' +
      '</div>' +
      '</section>';
  }

  function viewEnquire() {
    var rows = D.prints.map(function (p) {
      return '<tr><th scope="row">' + esc(p.t) + '</th><td class="mono">' + esc(p.s) + '</td><td class="mono">' + esc(p.e) + '</td><td class="mono ta-r">' + esc(p.p) + '</td></tr>';
    }).join('');

    return '' +
      '<header class="page-head wrap">' +
      '<p class="mono reveal">Enquire</p>' +
      '<h1 class="page-title reveal">Prints &amp; commissions</h1>' +
      '<p class="page-lede reveal">Every print is made by hand in Rotterdam and shipped framed or unframed. For acquisitions, commissions and licensing, write a few lines below — I reply within three working days.</p>' +
      '</header>' +
      '<div class="wrap enquire-grid">' +
      '<form class="enq-form reveal" id="enqForm" novalidate>' +
      '<div class="field"><label for="f-name">Name</label><input id="f-name" name="name" type="text" autocomplete="name" required aria-describedby="e-name">' +
      '<p class="err mono" id="e-name" hidden>Please tell me your name.</p></div>' +
      '<div class="field"><label for="f-email">Email</label><input id="f-email" name="email" type="email" autocomplete="email" required aria-describedby="e-email">' +
      '<p class="err mono" id="e-email" hidden>A valid email address is needed so I can reply.</p></div>' +
      '<div class="field"><label for="f-interest">I am interested in</label><select id="f-interest" name="interest">' +
      '<option>Acquiring a print</option><option>A commission</option><option>Licensing an image</option><option>A studio visit</option><option>Something else</option>' +
      '</select></div>' +
      '<div class="field"><label for="f-msg">Message</label><textarea id="f-msg" name="message" rows="6" required aria-describedby="e-msg" placeholder="Which plate, which wall, which deadline?"></textarea>' +
      '<p class="err mono" id="e-msg" hidden>Add a sentence or two about the enquiry.</p></div>' +
      '<div class="form-actions">' +
      '<button class="btn" type="submit">Compose enquiry</button>' +
      '<p class="mono form-note">Opens your email client. Nothing is sent from this page.</p>' +
      '</div>' +
      '</form>' +
      '<aside class="prints-col reveal">' +
      '<h2 class="h3">Available prints</h2>' +
      '<table class="print-table"><caption class="mono">Selected editions, 2026</caption>' +
      '<thead><tr><th scope="col">Plate</th><th scope="col">Size</th><th scope="col">Ed.</th><th scope="col" class="ta-r">Price</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<p class="prints-note">Prices include framing in ash and museum glass, and insured shipping within the EU. Unframed prints are available at 20% less. VAT included.</p>' +
      '<h2 class="h3 cv-gap">Studio</h2>' +
      '<address>' + D.site.address.map(function (l) { return esc(l); }).join('<br>') + '</address>' +
      '<p class="mono prints-note">' + esc(D.site.email) + '<br>' + esc(D.site.phone) + '</p>' +
      '</aside>' +
      '</div>' +
      '<div class="wrap"><div class="form-status" id="formStatus" hidden role="status" tabindex="-1">' +
      '<p class="mono">Your email client should now be open. If it is not, copy the message below and send it to ' + esc(D.site.email) + '.</p>' +
      '<textarea id="statusText" readonly rows="10"></textarea>' +
      '<div class="status-actions"><button type="button" class="btn btn-ghost" id="copyBtn">Copy message</button>' +
      '<button type="button" class="btn btn-ghost" id="statusClose">Close</button></div>' +
      '</div></div>';
  }

  function view404() {
    return '<header class="page-head wrap"><p class="mono">404</p>' +
      '<h1 class="page-title">Nothing here</h1>' +
      '<p class="page-lede">That page is not part of the archive.</p>' +
      '<p><a class="link-arrow" href="#/">Return to the index</a></p></header>';
  }

  /* ---------- router ---------- */

  var routes = [
    { re: /^\/?$/, make: viewHome, title: 'Concrete Hour — Photographs by Mara Ilves', edge: '01 — Index', nav: 'home' },
    { re: /^\/work\/?$/, make: viewWork, title: 'Work — Concrete Hour', edge: '02 — Work', nav: 'work' },
    { re: /^\/plates\/?$/, make: viewPlates, title: 'Plates — Concrete Hour', edge: '03 — Plates', nav: 'plates' },
    { re: /^\/series\/([a-z0-9-]+)\/?$/, make: viewSeries, title: null, edge: '02 — Work', nav: 'work' },
    { re: /^\/about\/?$/, make: viewAbout, title: 'About — Concrete Hour', edge: '04 — About', nav: 'about' },
    { re: /^\/enquire\/?$/, make: viewEnquire, title: 'Enquire — Concrete Hour', edge: '05 — Enquire', nav: 'enquire' }
  ];

  function currentPath() {
    var h = (location.hash || '').replace(/^#/, '');
    if (!h) return '/';
    return h.charAt(0) === '/' ? h : '/' + h;
  }

  function setTitle(t) { document.title = t; }

  function updateNav(path) {
    $$('.site-nav a').forEach(function (a) {
      var key = a.getAttribute('data-nav');
      var active = (key === 'work' && (path.indexOf('/work') === 0 || path.indexOf('/series') === 0)) ||
        (key === 'plates' && path.indexOf('/plates') === 0) ||
        (key === 'about' && path.indexOf('/about') === 0) ||
        (key === 'enquire' && path.indexOf('/enquire') === 0);
      if (active) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
    $$('.menu a').forEach(function (a) {
      var href = a.getAttribute('href') || '';
      if (href === '#' + path) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function render() {
    var path = currentPath();
    var view = null, title = 'Concrete Hour', edge = '', nav = '';

    for (var i = 0; i < routes.length; i++) {
      var m = path.match(routes[i].re);
      if (m) {
        view = m[1] ? routes[i].make(m[1]) : routes[i].make();
        title = routes[i].title;
        edge = routes[i].edge;
        nav = routes[i].nav;
        if (m[1]) {
          var s = seriesBySlug(m[1]);
          title = s ? (s.title + ' — Concrete Hour') : 'Not found — Concrete Hour';
          edge = 'Series ' + (s ? s.no : '—');
        }
        break;
      }
    }
    if (!view) { view = view404(); title = 'Not found — Concrete Hour'; edge = '404'; }

    app.innerHTML = view;
    setTitle(title || 'Concrete Hour');
    if (edgeEl) edgeEl.textContent = edge;
    updateNav(path);

    initCanvases(app);
    initReveals(app);
    bindSeriesIndex();
    closeMenu();

    window.scrollTo(0, 0);
    try { main.focus({ preventScroll: true }); } catch (e) { main.focus(); }
  }

  window.addEventListener('hashchange', function () {
    if (lightbox && !lightbox.hidden) closeLightbox();
    render();
  });

  /* ---------- series plate index ---------- */

  var seriesIO = null;
  function bindSeriesIndex() {
    var links = $$('.pi-link', app);
    if (!links.length) {
      if (seriesIO) { seriesIO.disconnect(); seriesIO = null; }
      return;
    }
    if (seriesIO) seriesIO.disconnect();
    seriesIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var id = en.target.id;
        links.forEach(function (l) {
          if (l.getAttribute('data-scroll') === id) l.setAttribute('aria-current', 'true');
          else l.removeAttribute('aria-current');
        });
      });
    }, { rootMargin: '-40% 0px -50% 0px', threshold: 0 });
    $$('.plate', app).forEach(function (p) { seriesIO.observe(p); });
  }

  /* ---------- lightbox ---------- */

  var lbList = [];
  var lbIndex = 0;
  var lbReturn = null;

  function drawLightboxPlate() {
    var p = PLATE_MAP[lbList[lbIndex]];
    if (!p) return;
    var stage = $('#lbStage');
    var canvas = $('#lbCanvas');
    var rect = stage.getBoundingClientRect();
    var arW = parseFloat(p.ar.split('/')[0]);
    var arH = parseFloat(p.ar.split('/')[1]);
    var ratio = arW / arH;
    var w = rect.width, h = w / ratio;
    if (h > rect.height) { h = rect.height; w = h * ratio; }
    w = Math.max(60, w); h = Math.max(60, h);
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
    R.draw(canvas, p.k, p.v, p.seed, { width: w, height: h, grain: 0.12 });
  }

  function syncLightbox() {
    var p = PLATE_MAP[lbList[lbIndex]];
    if (!p) return;
    $('#lbNo').textContent = 'Plate ' + p.no + ' — ' + p.series.title;
    $('#lbTitle').textContent = p.t;
    $('#lbMeta').textContent = p.m + ' · ' + p.s + ' · ' + p.e;
    $('#lbCap').textContent = p.cap;
    $('#lbCount').textContent = pad(lbIndex + 1) + ' / ' + pad(lbList.length);
    var cv = $('#lbCanvas');
    cv.setAttribute('aria-label', 'Plate ' + p.no + ', ' + p.t + '. ' + p.cap);
    drawLightboxPlate();
  }

  function openLightbox(id) {
    var triggers = $$('[data-lightbox]', app).filter(function (el) {
      return el.offsetParent !== null;
    });
    var list = [];
    triggers.forEach(function (el) {
      var v = el.getAttribute('data-lightbox');
      if (list.indexOf(v) === -1) list.push(v);
    });
    if (!list.length) return;
    lbList = list;
    var at = list.indexOf(id);
    lbIndex = at < 0 ? 0 : at;
    lbReturn = document.activeElement;

    lightbox.hidden = false;
    document.body.style.overflow = 'hidden';
    syncLightbox();
    $('#lbClose').focus();
  }

  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.style.overflow = '';
    if (lbReturn && lbReturn.focus) lbReturn.focus();
  }

  function stepLightbox(dir) {
    if (!lbList.length) return;
    lbIndex = (lbIndex + dir + lbList.length) % lbList.length;
    syncLightbox();
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-lightbox]');
    if (t) {
      e.preventDefault();
      openLightbox(t.getAttribute('data-lightbox'));
      return;
    }
    var s = e.target.closest('[data-scroll]');
    if (s) {
      e.preventDefault();
      var target = document.getElementById(s.getAttribute('data-scroll'));
      if (target) {
        target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
        target.setAttribute('tabindex', '-1');
        target.focus({ preventScroll: true });
      }
    }
  });

  $('#lbClose').addEventListener('click', closeLightbox);
  $('#lbPrev').addEventListener('click', function () { stepLightbox(-1); });
  $('#lbNext').addEventListener('click', function () { stepLightbox(1); });
  lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox || e.target.id === 'lbStage') closeLightbox();
  });

  /* ---------- keyboard ---------- */

  document.addEventListener('keydown', function (e) {
    if (!lightbox.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeLightbox(); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); return; }
      if (e.key === 'Tab') trap(e, lightbox);
      return;
    }
    if (!menu.hidden) {
      if (e.key === 'Escape') { e.preventDefault(); closeMenu(); menuBtn.focus(); return; }
      if (e.key === 'Tab') trap(e, menu);
    }
  });

  function trap(e, container) {
    var f = $$('a[href], button:not([disabled]), textarea, input, select, [tabindex]:not([tabindex="-1"])', container)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!f.length) return;
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  window.addEventListener('resize', function () {
    if (lightbox && !lightbox.hidden) drawLightboxPlate();
  });

  /* ---------- menu ---------- */

  function openMenu() {
    menu.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
    var first = $('a', menu);
    if (first) first.focus();
  }
  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  menuBtn.addEventListener('click', function () {
    if (menu.hidden) openMenu(); else closeMenu();
  });
  document.getElementById('menuClose').addEventListener('click', function () {
    closeMenu();
    menuBtn.focus();
  });
  menu.addEventListener('click', function (e) {
    if (e.target === menu) closeMenu();
    var a = e.target.closest('a');
    if (a) closeMenu();
  });

  /* ---------- filters ---------- */

  function applyFilter(slug) {
    var cells = $$('.cell', app);
    var shown = 0;
    cells.forEach(function (c) {
      var on = slug === 'all' || c.getAttribute('data-series') === slug;
      c.hidden = !on;
      if (on) shown++;
    });
    var status = $('#sheetCount');
    if (status) {
      var s = seriesBySlug(slug);
      status.textContent = 'Showing ' + shown + (shown === 1 ? ' plate' : ' plates') + (s ? ' — ' + s.title : '');
    }
    /* redraw anything newly visible */
    requestAnimationFrame(function () {
      $$('.cell:not([hidden]) canvas[data-k]', app).forEach(function (cv) {
        if (!cv.hasAttribute('data-drawn')) drawOne(cv);
      });
    });
  }

  document.addEventListener('click', function (e) {
    var chip = e.target.closest('.chip');
    if (!chip) return;
    $$('.chip', app).forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
    applyFilter(chip.getAttribute('data-filter'));
  });

  /* ---------- enquiry form ---------- */

  function fieldError(input, errEl, on) {
    errEl.hidden = !on;
    input.setAttribute('aria-invalid', on ? 'true' : 'false');
    input.closest('.field').classList.toggle('has-err', on);
  }

  document.addEventListener('submit', function (e) {
    var form = e.target.closest('#enqForm');
    if (!form) return;
    e.preventDefault();

    var name = $('#f-name'), email = $('#f-email'), msg = $('#f-msg');
    var ok = true;

    var nameOk = name.value.trim().length > 1;
    fieldError(name, $('#e-name'), !nameOk); if (!nameOk) ok = false;

    var emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim());
    fieldError(email, $('#e-email'), !emailOk); if (!emailOk) ok = false;

    var msgOk = msg.value.trim().length > 5;
    fieldError(msg, $('#e-msg'), !msgOk); if (!msgOk) ok = false;

    if (!ok) {
      var firstBad = $('.has-err input, .has-err textarea', form);
      if (firstBad) firstBad.focus();
      return;
    }

    var interest = $('#f-interest').value;
    var body = 'Name: ' + name.value.trim() +
      '\nEmail: ' + email.value.trim() +
      '\nInterest: ' + interest +
      '\n\n' + msg.value.trim() +
      '\n\n— sent from concretehour.work';
    var subject = 'Enquiry: ' + interest.toLowerCase();

    var mailto = 'mailto:' + D.site.email + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    window.location.href = mailto;

    var status = $('#formStatus');
    $('#statusText').value = 'To: ' + D.site.email + '\nSubject: ' + subject + '\n\n' + body;
    status.hidden = false;
    status.focus();
  });

  document.addEventListener('input', function (e) {
    var input = e.target;
    if (!input.closest || !input.closest('#enqForm')) return;
    var err = input.closest('.field').querySelector('.err');
    if (err && !err.hidden) fieldError(input, err, false);
  });

  document.addEventListener('click', function (e) {
    if (e.target.closest('#copyBtn')) {
      var ta = $('#statusText');
      var done = function () {
        var b = $('#copyBtn');
        b.textContent = 'Copied';
        setTimeout(function () { b.textContent = 'Copy message'; }, 2200);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(ta.value).then(done, function () { ta.select(); document.execCommand('copy'); done(); });
      } else {
        ta.select();
        try { document.execCommand('copy'); } catch (err) {}
        done();
      }
    }
    if (e.target.closest('#statusClose')) {
      $('#formStatus').hidden = true;
      var f = $('#f-msg');
      if (f) f.focus();
    }
  });

  /* ---------- skip link (must not collide with the hash router) ---------- */

  var skip = document.querySelector('.skip');
  if (skip) {
    skip.addEventListener('click', function (e) {
      e.preventDefault();
      main.focus();
      main.scrollIntoView({ block: 'start' });
    });
  }

  /* ---------- boot ---------- */

  if (!location.hash) {
    try { history.replaceState(null, '', '#/'); } catch (err) { location.hash = '#/'; }
  }
  render();
})();
