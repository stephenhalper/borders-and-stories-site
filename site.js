/* Borders & Stories website: attribution, privacy-friendly analytics, store links, sticky CTA. No dependencies. */
(function () {
  'use strict';

  /* ---------- Settings ----------
     GOATCOUNTER_CODE: the site code from goatcounter.com (free, cookie-free). Empty = nothing is sent anywhere.
     APPLE_PROVIDER_TOKEN: the "pt" number from App Store Connect > App Analytics > Campaigns. With it, App Store
     campaign links (ct=) show up in App Store Connect; without it Apple ignores the campaign tag. */
  var GOATCOUNTER_CODE = 'bordersandstories';
  var APPLE_PROVIDER_TOKEN = '';
  var IOS_URL = 'https://apps.apple.com/app/id6828390858';
  var PLAY_URL = 'https://play.google.com/store/apps/details?id=com.bordersandstories.app';

  window.bsEvents = [];
  if (GOATCOUNTER_CODE && !/[?&]notrack/.test(location.search)) {
    var gc = document.createElement('script');
    gc.async = true;
    gc.src = 'https://gc.zgo.at/count.js';
    gc.setAttribute('data-goatcounter', 'https://' + GOATCOUNTER_CODE + '.goatcounter.com/count');
    document.head.appendChild(gc);
  }

  /* ---------- Attribution: ?from=instagram, utm_* (first touch, kept for the visit) ---------- */
  function clean(v, n) { return (v || '').toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, n || 40); }
  var attr = (function () {
    var KEY = 'bs_attr', saved = null;
    try { saved = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {}
    var p = new URLSearchParams(location.search);
    var src = p.get('utm_source') || p.get('from') || p.get('ref');
    if (!saved || src) {
      var refHost = '';
      try { refHost = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, '') : ''; } catch (e) {}
      if (refHost === location.hostname.replace(/^www\./, '')) refHost = '';
      saved = {
        source: clean(src || refHost) || 'direct',
        medium: clean(p.get('utm_medium')) || (src ? 'social' : (refHost ? 'referral' : 'none')),
        campaign: clean(p.get('utm_campaign')),
        content: clean(p.get('utm_content')),
        isNew: true
      };
      try { sessionStorage.setItem(KEY, JSON.stringify(Object.assign({}, saved, { isNew: false }))); } catch (e) {}
    }
    return saved;
  })();
  window.bsAttr = attr;

  /* Events are "<event>/<source>[/<detail>]". Never send travel selections, names or emails. */
  function track(name, detail) {
    var path = name + '/' + attr.source + (detail ? '/' + clean(detail) : '');
    window.bsEvents.push(path);
    function send() { window.goatcounter.count({ path: path, title: name, event: true }); }
    if (window.goatcounter && window.goatcounter.count) send();
    else if (GOATCOUNTER_CODE) (window._bsQueue = window._bsQueue || []).push(send);
  }
  setInterval(function () {
    if (window._bsQueue && window._bsQueue.length && window.goatcounter && window.goatcounter.count) {
      var q = window._bsQueue; window._bsQueue = []; q.forEach(function (f) { f(); });
    }
  }, 1000);
  window.bsTrack = track;
  if (attr.isNew) track('land', attr.content);

  /* ---------- Store links: campaign tags + outbound click tracking ---------- */
  function storeURL(store, placement) {
    var camp = attr.campaign || 'website';
    if (store === 'ios') {
      var ct = ('web-' + attr.source + '-' + placement).slice(0, 40);
      return IOS_URL + '?mt=8&ct=' + encodeURIComponent(ct) + (APPLE_PROVIDER_TOKEN ? '&pt=' + APPLE_PROVIDER_TOKEN : '');
    }
    var ref = 'utm_source=' + attr.source + '&utm_medium=' + (attr.medium || 'website') +
      '&utm_campaign=' + camp + '&utm_content=' + placement;
    return PLAY_URL + '&referrer=' + encodeURIComponent(ref);
  }
  function decorate(root) {
    (root || document).querySelectorAll('a[data-store]').forEach(function (a) {
      a.href = storeURL(a.getAttribute('data-store'), a.getAttribute('data-place') || 'page');
    });
  }
  decorate();
  window.bsDecorate = decorate;
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-store]');
    if (!a) return;
    var place = a.getAttribute('data-place') || 'page';
    if (window.bsMapUsed) place += '-aftermap';
    track(a.getAttribute('data-store') === 'ios' ? 'click-appstore' : 'click-googleplay', place);
  }, true);

  /* ---------- Sticky mobile CTA (points at the visitor's own store when we can tell) ---------- */
  var sticky = document.getElementById('sticky');
  if (sticky) {
    var ua = navigator.userAgent || '';
    var a = sticky.querySelector('a');
    if (/iPhone|iPad|iPod/i.test(ua)) { a.setAttribute('data-store', 'ios'); a.setAttribute('data-place', 'sticky'); }
    else if (/Android/i.test(ua)) { a.setAttribute('data-store', 'android'); a.setAttribute('data-place', 'sticky'); }
    decorate(sticky);
    var hero = document.querySelector('[data-hero-cta]');
    var end = document.getElementById('download');
    if (hero && 'IntersectionObserver' in window) {
      var heroGone = false, endSeen = false;
      var upd = function () { sticky.hidden = !heroGone || endSeen; };
      new IntersectionObserver(function (en) { heroGone = !en[0].isIntersecting && en[0].boundingClientRect.top < 0; upd(); }).observe(hero);
      if (end) new IntersectionObserver(function (en) { endSeen = en[0].isIntersecting; upd(); }).observe(end);
    }
  }

  /* ---------- Section engagement ---------- */
  if ('IntersectionObserver' in window) {
    document.querySelectorAll('[data-track-view]').forEach(function (el) {
      var io = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { track('view', el.getAttribute('data-track-view')); io.disconnect(); }
      }, { threshold: 0.4 });
      io.observe(el);
    });
  }
})();
