// Shared behaviour for every Paxneo page: language switch, mobile menu,
// sticky header state, table-of-contents highlight and the product explorer.
(function () {
  var doc = document.documentElement;
  doc.classList.add('js');

  /* ---------- language ----------
     Markup is written in one language (the <html lang> value) and carries the
     other in data-en or data-vi. We remember the original so both directions work. */
  var markupLang = (doc.getAttribute('lang') || 'vi').slice(0, 2);
  var nodes = [].slice.call(document.querySelectorAll('[data-en],[data-vi]'));
  nodes.forEach(function (el) {
    if (!el.hasAttribute('data-' + markupLang)) el.setAttribute('data-' + markupLang, el.innerHTML);
  });
  var attrNodes = [].slice.call(document.querySelectorAll('[data-en-attr],[data-vi-attr]'));
  var langImgs = [].slice.call(document.querySelectorAll('img[data-lang-src]'));

  function setLang(l) {
    doc.lang = l;
    nodes.forEach(function (el) {
      var v = el.getAttribute('data-' + l);
      if (v != null && el.innerHTML !== v) el.innerHTML = v;
    });
    // data-en-attr="placeholder:Your email|aria-label:Menu"
    attrNodes.forEach(function (el) {
      var spec = el.getAttribute('data-' + l + '-attr');
      if (!spec) return;
      spec.split('|').forEach(function (pair) {
        var i = pair.indexOf(':');
        if (i > 0) el.setAttribute(pair.slice(0, i), pair.slice(i + 1));
      });
    });
    langImgs.forEach(function (img) { img.src = img.getAttribute('data-lang-src').replace('{lang}', l); });
    [].forEach.call(document.querySelectorAll('.langsw button'), function (b) {
      var on = b.getAttribute('data-lang') === l;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    try { localStorage.setItem('paxneo_lang', l); } catch (e) {}
  }
  // Store the markup-language attribute values before the first switch.
  attrNodes.forEach(function (el) {
    var other = markupLang === 'vi' ? 'en' : 'vi';
    if (el.hasAttribute('data-' + markupLang + '-attr')) return;
    var spec = el.getAttribute('data-' + other + '-attr') || '';
    var keep = spec.split('|').map(function (pair) {
      var k = pair.slice(0, pair.indexOf(':'));
      return k ? k + ':' + (el.getAttribute(k) || '') : '';
    }).filter(Boolean).join('|');
    el.setAttribute('data-' + markupLang + '-attr', keep);
  });

  var saved = null;
  try { saved = localStorage.getItem('paxneo_lang'); } catch (e) {}
  var initial = saved || markupLang;
  [].forEach.call(document.querySelectorAll('.langsw button'), function (b) {
    b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
  });
  setLang(initial);

  /* ---------- header ---------- */
  var header = document.querySelector('.site-header');
  if (header) {
    var onScroll = function () { header.classList.toggle('is-scrolled', window.scrollY > 8); };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ---------- navbar dropdowns ---------- */
  var dropdowns = [].slice.call(document.querySelectorAll('.nav-dd'));
  if (dropdowns.length) {
    var closeAllDD = function (except) {
      dropdowns.forEach(function (dd) {
        if (dd === except) return;
        dd.classList.remove('is-open');
        var btn = dd.querySelector('.nav-dd__trigger');
        if (btn) btn.setAttribute('aria-expanded', 'false');
      });
    };
    dropdowns.forEach(function (dd) {
      var btn = dd.querySelector('.nav-dd__trigger');
      var closeTimer = null;
      if (!btn) return;
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        var willOpen = !dd.classList.contains('is-open');
        closeAllDD(dd);
        dd.classList.toggle('is-open', willOpen);
        btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
      });
      dd.addEventListener('mouseenter', function () {
        if (window.innerWidth <= 1023) return;
        if (closeTimer) clearTimeout(closeTimer);
        closeAllDD(dd);
        dd.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
      });
      dd.addEventListener('mouseleave', function () {
        if (window.innerWidth <= 1023) return;
        closeTimer = setTimeout(function () {
          dd.classList.remove('is-open');
          btn.setAttribute('aria-expanded', 'false');
        }, 140);
      });
    });
    document.addEventListener('click', function (e) {
      if (!e.target.closest('.nav-dd')) closeAllDD();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closeAllDD();
    });
  }

  /* ---------- mobile menu ---------- */
  var toggle = document.querySelector('.nav-toggle');
  var menu = document.getElementById('mobile-menu');
  if (toggle && menu) {
    var setMenu = function (open) {
      menu.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      document.body.style.overflow = open ? 'hidden' : '';
      if (header) header.classList.toggle('is-scrolled', open || window.scrollY > 8);
    };
    toggle.addEventListener('click', function () { setMenu(!menu.classList.contains('is-open')); });
    menu.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    window.addEventListener('resize', function () { if (window.innerWidth > 1023) setMenu(false); });
  }

  /* ---------- product explorer (one open item, matching stage) ---------- */
  [].forEach.call(document.querySelectorAll('[data-explorer]'), function (root) {
    var items = [].slice.call(root.querySelectorAll('.explorer-item'));
    var stages = [].slice.call(root.querySelectorAll('.explorer-stage .stage'));
    function open(i) {
      items.forEach(function (it, j) {
        it.classList.toggle('is-open', i === j);
        var b = it.querySelector('button');
        if (b) b.setAttribute('aria-expanded', i === j ? 'true' : 'false');
      });
      stages.forEach(function (s, j) { s.classList.toggle('is-on', i === j); });
    }
    items.forEach(function (it, i) {
      var b = it.querySelector('button');
      if (b) b.addEventListener('click', function () { open(i); });
    });
  });

  /* ---------- table of contents highlight ---------- */
  var tocLinks = [].slice.call(document.querySelectorAll('.toc a[href^="#"]'));
  if (tocLinks.length && 'IntersectionObserver' in window) {
    var byId = {};
    tocLinks.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var targets = Object.keys(byId).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    var current = null;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          if (current) current.classList.remove('is-active');
          current = byId[en.target.id];
          if (current) current.classList.add('is-active');
        }
      });
    }, { rootMargin: '-90px 0px -70% 0px' });
    targets.forEach(function (t) { io.observe(t); });
  }

  /* ---------- copy email (works when no mail app handles mailto:) ---------- */
  [].forEach.call(document.querySelectorAll('.copy-email'), function (b) {
    b.addEventListener('click', function () {
      var text = b.getAttribute('data-copy');
      var done = function () {
        b.innerHTML = doc.lang === 'vi' ? 'Đã sao chép ✓' : 'Copied ✓';
        setTimeout(function () { b.innerHTML = b.getAttribute('data-' + doc.lang); }, 1600);
      };
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(done, function () { window.prompt('Email', text); });
      } else {
        window.prompt('Email', text);
      }
    });
  });

  /* ---------- reveal on scroll ---------- */
  var reveals = [].slice.call(document.querySelectorAll('.reveal'));
  if (reveals.length && 'IntersectionObserver' in window) {
    var ro = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); ro.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -10% 0px' });
    reveals.forEach(function (el) { ro.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }
})();
