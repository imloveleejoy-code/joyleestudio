/* MCPLIX Studio — shared UI (drawer, chips, reveal, scroll progress, fallback watchdog) */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;

  // Force-2D switch for tests / low-power devices: ?render=2d
  try {
    window.__JOYLEE_FORCE_FALLBACK = /[?&]render=2d\b/.test(window.location.search);
  } catch (e) { window.__JOYLEE_FORCE_FALLBACK = false; }

  /* ---------- header progress hairline ---------- */
  var bar = doc.querySelector('[data-progress]');
  function onScroll() {
    if (!bar) return;
    var h = doc.documentElement.scrollHeight - window.innerHeight;
    var p = h > 0 ? Math.min(1, Math.max(0, window.scrollY / h)) : 0;
    bar.style.transform = 'scaleX(' + p.toFixed(4) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  onScroll();

  /* ---------- scroll reveal ---------- */
  var reveals = [].slice.call(doc.querySelectorAll('[data-reveal]'));
  if ('IntersectionObserver' in window && reveals.length) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    reveals.forEach(function (el) { io.observe(el); });
  } else {
    reveals.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- artifact drawer ---------- */
  var drawer = doc.getElementById('drawer');
  var drawerBody = doc.getElementById('drawer-body');
  var drawerEyebrow = doc.getElementById('drawer-eyebrow');
  var drawerClose = doc.getElementById('drawer-close');
  var drawerScrim = doc.getElementById('drawer-scrim');
  var drawerPanel = drawer ? drawer.querySelector('.drawer-panel') : null;
  var lastFocus = null;
  var chips = [].slice.call(doc.querySelectorAll('[data-chip]'));
  var cards = [].slice.call(doc.querySelectorAll('.artifact-card[data-artifact]'));

  function cardById(id) {
    for (var i = 0; i < cards.length; i++) if (cards[i].getAttribute('data-artifact') === id) return cards[i];
    return null;
  }

  function setPressed(id) {
    chips.forEach(function (c) {
      var on = c.getAttribute('data-chip') === id;
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    cards.forEach(function (c) {
      c.classList.toggle('is-selected', c.getAttribute('data-artifact') === id);
    });
  }

  function isOpen() { return !!(drawer && drawer.classList.contains('is-open')); }

  function openArtifact(id) {
    if (!drawer || !drawerBody) return;
    var card = cardById(id);
    if (!card) return;
    if (!isOpen()) lastFocus = doc.activeElement;
    var idx = card.getAttribute('data-index') || '';
    var shortName = card.getAttribute('data-short') || '';
    var titleEl = card.querySelector('h3');
    var subEl = card.querySelector('.ac-sub');
    var detailEl = card.querySelector('.artifact-detail');
    drawerEyebrow.textContent = 'Artifact ' + idx + ' / ' + String(cards.length).padStart(2, '0') + (shortName ? ' — ' + shortName : '');
    var html = '';
    html += '<h2 class="d-title" id="drawer-title">' + (titleEl ? titleEl.innerHTML : '') + '</h2>';
    if (subEl) html += '<div class="d-sub">' + subEl.innerHTML + '</div>';
    html += detailEl ? detailEl.innerHTML : '';
    html += '<div class="d-foot">MCPLIX · independent studio · 2026</div>';
    drawerBody.innerHTML = html;

    // style the cloned links as drawer action buttons
    var linksWrap = drawerBody.querySelector('.ac-links');
    if (linksWrap) {
      linksWrap.classList.add('d-actions');
      [].forEach.call(linksWrap.querySelectorAll('a'), function (a) {
        var primary = a.hasAttribute('data-primary');
        a.classList.add('btn', 'btn--sm', primary ? 'btn--lilac' : 'btn--ghost');
      });
    }

    drawer.classList.add('is-open');
    drawer.setAttribute('aria-hidden', 'false');
    doc.body.classList.add('drawer-open');
    setPressed(id);
    if (window.JoyleeScene && typeof window.JoyleeScene.select === 'function') window.JoyleeScene.select(id);
    if (drawerClose) setTimeout(function () { drawerClose.focus(); }, 60);
  }

  function closeDrawer() {
    if (!isOpen()) return;
    drawer.classList.remove('is-open');
    drawer.setAttribute('aria-hidden', 'true');
    doc.body.classList.remove('drawer-open');
    setPressed(null);
    if (window.JoyleeScene && typeof window.JoyleeScene.select === 'function') window.JoyleeScene.select(null);
    if (lastFocus && typeof lastFocus.focus === 'function') lastFocus.focus();
    lastFocus = null;
  }

  // delegate clicks: inspect buttons, chips, drawer scrim/close
  doc.addEventListener('click', function (ev) {
    var t = ev.target;
    var inspect = t.closest ? t.closest('[data-inspect]') : null;
    if (inspect) { ev.preventDefault(); openArtifact(inspect.getAttribute('data-inspect')); return; }
    var chip = t.closest ? t.closest('[data-chip]') : null;
    if (chip) { ev.preventDefault(); openArtifact(chip.getAttribute('data-chip')); return; }
    if (t === drawerScrim || (t.closest && t.closest('#drawer-close'))) { ev.preventDefault(); closeDrawer(); return; }
    if (isOpen() && t.closest && t.closest('#drawer-body a')) { setTimeout(closeDrawer, 40); }
  });

  doc.addEventListener('keydown', function (ev) {
    if (!isOpen()) return;
    if (ev.key === 'Escape') { ev.preventDefault(); closeDrawer(); return; }
    if (ev.key === 'Tab' && drawerPanel) {
      var f = [].slice.call(drawerPanel.querySelectorAll('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])'));
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (ev.shiftKey && doc.activeElement === first) { ev.preventDefault(); last.focus(); }
      else if (!ev.shiftKey && doc.activeElement === last) { ev.preventDefault(); first.focus(); }
    }
  });

  /* ---------- compatibility banner: wordmark -> inline standard MCP config ---------- */
  var compatClients = [].slice.call(doc.querySelectorAll('[data-compat-client]'));
  var compatPanel = doc.getElementById('compat-panel');
  var compatClientLabel = doc.getElementById('compat-panel-client');
  var compatCloseBtn = doc.getElementById('compat-close');
  var compatCopyBtn = doc.getElementById('compat-copy');
  var compatCode = doc.getElementById('compat-code');
  var compatActive = null;
  var compatActiveBtn = null;

  function closeCompat() {
    compatActive = null;
    compatActiveBtn = null;
    if (compatPanel) compatPanel.hidden = true;
    compatClients.forEach(function (b) {
      b.setAttribute('aria-expanded', 'false');
      b.classList.remove('is-active');
    });
  }

  function openCompat(btn) {
    if (!compatPanel) return;
    compatActive = btn.getAttribute('data-compat-client');
    compatActiveBtn = btn;
    compatClients.forEach(function (b) {
      var on = b === btn;
      b.setAttribute('aria-expanded', on ? 'true' : 'false');
      b.classList.toggle('is-active', on);
    });
    if (compatClientLabel) compatClientLabel.textContent = btn.textContent.trim();
    compatPanel.hidden = false;
  }

  if (compatClients.length && compatPanel) {
    compatClients.forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (compatActive === btn.getAttribute('data-compat-client')) closeCompat();
        else openCompat(btn);
      });
    });
    if (compatCloseBtn) compatCloseBtn.addEventListener('click', closeCompat);
    if (compatCopyBtn && compatCode) {
      compatCopyBtn.addEventListener('click', function () {
        var text = compatCode.textContent;
        function done(ok) {
          if (!ok) return;
          compatCopyBtn.textContent = 'Copied ✓';
          compatCopyBtn.classList.add('is-copied');
          setTimeout(function () {
            compatCopyBtn.textContent = 'Copy config';
            compatCopyBtn.classList.remove('is-copied');
          }, 1700);
        }
        function fallbackCopy() {
          var ta = doc.createElement('textarea');
          ta.value = text;
          ta.setAttribute('readonly', '');
          ta.style.position = 'fixed';
          ta.style.top = '-1000px';
          ta.style.opacity = '0';
          doc.body.appendChild(ta);
          ta.select();
          var ok = false;
          try { ok = doc.execCommand('copy'); } catch (e) { ok = false; }
          doc.body.removeChild(ta);
          done(ok);
        }
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(function () { done(true); }, fallbackCopy);
        } else {
          fallbackCopy();
        }
      });
    }
    doc.addEventListener('keydown', function (ev) {
      if (ev.key === 'Escape' && compatActive) {
        ev.preventDefault();
        closeCompat();
        if (compatActiveBtn) compatActiveBtn.focus();
      }
    });
  }

  /* ---------- shared public API ---------- */
  window.JoyleeUI = { openArtifact: openArtifact, closeDrawer: closeDrawer };

  /* ---------- 2D fallback watchdog (only if the WebGL boot never happened) ---------- */
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (!window.__studioBooted && window.JoyleeFallback && !window.__JoyleeFallbackStarted) {
        window.JoyleeFallback.start();
      }
    }, 4200);
  });
})();
