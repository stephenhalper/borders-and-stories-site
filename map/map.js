/* Free countries-visited map. Same entity data and counting rules as the Borders & Stories app
   (src/utils/countryEntity.ts). Selections stay in localStorage; nothing about them is ever sent anywhere. */
(function () {
  'use strict';
  var track = window.bsTrack || function () {};
  var NS = 'http://www.w3.org/2000/svg';
  var KEY = 'bs_map_v1';
  var ATA = 'ATA';
  var CONTINENTS = ['Africa', 'Asia', 'Europe', 'North America', 'South America', 'Oceania'];
  var GROUP_SETTING = { disputed: 'disputed', territory: 'territory', specialRegion: 'special' };
  var $ = function (id) { return document.getElementById(id); };

  var data, byId = {}, paths = {};
  var state = { visited: [], settings: { territory: false, disputed: false, special: false } };
  try { var s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.visited) state = s; } catch (e) {}
  var visited = new Set(state.visited);
  function save() {
    state.visited = Array.from(visited);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }

  /* ---------- counting (mirrors the app) ---------- */
  function eff(id) {
    var c = byId[id];
    if (!c || !c.p || !c.g) return id;
    return state.settings[GROUP_SETTING[c.g]] ? id : c.p;
  }
  function entities() {
    var set = new Set();
    data.countries.forEach(function (c) { if (c.id !== ATA) set.add(eff(c.id)); });
    return set;
  }
  function stats() {
    var ents = entities(), count = 0, per = {};
    ents.forEach(function (id) {
      var k = byId[id].c; per[k] = per[k] || { v: 0, t: 0 }; per[k].t++;
      if (visited.has(id)) { per[k].v++; count++; }
    });
    var cont = Object.keys(per).filter(function (k) { return per[k].v > 0; }).length + (visited.has(ATA) ? 1 : 0);
    return { count: count, total: ents.size, pct: ents.size ? Math.round(count / ents.size * 100) : 0, cont: cont, per: per };
  }

  /* ---------- map ---------- */
  var svg = $('world'), zoom = 1;
  function buildMap() {
    svg.setAttribute('viewBox', '0 0 ' + data.w + ' ' + data.h);
    var frag = document.createDocumentFragment();
    data.countries.forEach(function (c) {
      var p = document.createElementNS(NS, 'path');
      p.setAttribute('d', c.d);
      p.setAttribute('data-id', c.id);
      paths[c.id] = p;
      frag.appendChild(p);
    });
    svg.appendChild(frag);
    $('map-loading').remove();
    svg.addEventListener('click', function (e) {
      var id = e.target.getAttribute && e.target.getAttribute('data-id');
      if (id) toggle(eff(id), 'map');
    });
    var tip = $('map-tip');
    svg.addEventListener('pointermove', function (e) {
      var id = e.target.getAttribute && e.target.getAttribute('data-id');
      if (!id || e.pointerType !== 'mouse') { tip.style.opacity = 0; return; }
      tip.textContent = byId[eff(id)].n;
      var r = svg.parentNode.parentNode.getBoundingClientRect();
      tip.style.left = (e.clientX - r.left + 12) + 'px'; tip.style.top = (e.clientY - r.top + 12) + 'px'; tip.style.opacity = 1;
    });
    svg.addEventListener('pointerleave', function () { tip.style.opacity = 0; });
  }
  function setZoom(z) {
    zoom = Math.max(1, Math.min(4, z));
    var sc = $('map-scroll'), cx = (sc.scrollLeft + sc.clientWidth / 2) / sc.scrollWidth, cy = (sc.scrollTop + sc.clientHeight / 2) / sc.scrollHeight;
    svg.style.width = (zoom * 100) + '%';
    sc.scrollLeft = cx * sc.scrollWidth - sc.clientWidth / 2; sc.scrollTop = cy * sc.scrollHeight - sc.clientHeight / 2;
    $('zoom-out').disabled = zoom <= 1; $('zoom-in').disabled = zoom >= 4;
  }
  $('zoom-in').addEventListener('click', function () { setZoom(zoom * 1.6); });
  $('zoom-out').addEventListener('click', function () { setZoom(zoom / 1.6); });

  /* ---------- selection ---------- */
  var startedMap = false, usedMap = false;
  function toggle(id, how) {
    var on = !visited.has(id);
    if (on) visited.add(id); else visited.delete(id);
    save();
    if (!startedMap) { startedMap = true; track('map-start', how); }
    render();
    var st = stats();
    if (!usedMap && st.count >= 3) { usedMap = true; window.bsMapUsed = true; track('map-used'); }
    toast((on ? 'Added ' : 'Removed ') + byId[id].n + '. ' + st.count + ' of ' + st.total + ' countries.');
  }
  var toastTimer;
  function toast(msg) {
    var t = $('toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('on'); }, 2200);
  }

  function render() {
    data.countries.forEach(function (c) { paths[c.id].classList.toggle('on', visited.has(eff(c.id))); });
    var st = stats();
    $('s-count').textContent = st.count; $('s-total').textContent = st.total;
    $('s-pct').textContent = st.pct + '%'; $('s-cont').textContent = st.cont;
    renderContinents(st); renderResults();
    $('card').hidden = st.count === 0 && !visited.has(ATA);
    if (!$('card').hidden) scheduleCard();
  }

  /* ---------- lists (accessible alternative to the map) ---------- */
  function rowHTML(id) {
    var on = visited.has(id);
    return '<li><button type="button" class="pick' + (on ? ' on' : '') + '" data-id="' + id + '" aria-pressed="' + on + '">' +
      '<span class="box" aria-hidden="true"></span>' + byId[id].n + '</button></li>';
  }
  var openConts = {};
  function renderContinents(st) {
    var ents = Array.from(entities());
    var html = CONTINENTS.map(function (k) {
      var per = st.per[k] || { v: 0, t: 0 };
      var ids = ents.filter(function (id) { return byId[id].c === k; }).sort(function (a, b) { return byId[a].n.localeCompare(byId[b].n); });
      return '<details data-k="' + k + '"' + (openConts[k] ? ' open' : '') + '><summary><span class="ck">' + k + '</span>' +
        '<span class="cv">' + per.v + '/' + per.t + '</span><span class="bar"><i style="width:' + (per.t ? per.v / per.t * 100 : 0) + '%"></i></span></summary>' +
        '<ul class="pick-list">' + ids.map(rowHTML).join('') + '</ul></details>';
    }).join('');
    html += '<details data-k="Antarctica"' + (openConts.Antarctica ? ' open' : '') + '><summary><span class="ck">Antarctica</span><span class="cv">' +
      (visited.has(ATA) ? 'Visited' : 'Not visited') + '</span><span class="bar"><i style="width:' + (visited.has(ATA) ? 100 : 0) + '%"></i></span></summary>' +
      '<ul class="pick-list">' + rowHTML(ATA) + '</ul><p class="fine">Antarctica counts as a continent, not a country.</p></details>';
    var box = $('continents'), y = window.scrollY;
    box.innerHTML = html;
    window.scrollTo(0, y);
  }
  $('continents').addEventListener('toggle', function (e) { if (e.target.dataset && e.target.dataset.k) openConts[e.target.dataset.k] = e.target.open; }, true);

  function norm(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  function renderResults() {
    var q = norm($('search').value.trim()), ul = $('results');
    if (!q) { ul.innerHTML = ''; return; }
    var ents = Array.from(entities()).concat([ATA]);
    var hits = ents.filter(function (id) { return norm(byId[id].n).indexOf(q) >= 0; })
      .sort(function (a, b) { return norm(byId[a].n).indexOf(q) - norm(byId[b].n).indexOf(q) || byId[a].n.localeCompare(byId[b].n); }).slice(0, 8);
    ul.innerHTML = hits.length ? hits.map(rowHTML).join('') : '<li class="none">No country matches "' + $('search').value.replace(/[<>&"]/g, '') + '".</li>';
  }
  $('search').addEventListener('input', renderResults);
  $('search').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); var b = $('results').querySelector('.pick'); if (b) b.click(); }
  });
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.pick');
    if (!b) return;
    var inResults = !!b.closest('#results'), id = b.getAttribute('data-id');
    toggle(id, inResults ? 'search' : 'list');
    var again = document.querySelector((inResults ? '#results' : '#continents') + ' .pick[data-id="' + id + '"]');
    if (again) again.focus();
  });

  /* ---------- options ---------- */
  ['territory', 'disputed', 'special'].forEach(function (k) {
    var el = $('opt-' + k); el.checked = !!state.settings[k];
    el.addEventListener('change', function () { state.settings[k] = el.checked; save(); track('map-option', k + (el.checked ? '-on' : '-off')); render(); });
  });
  $('clear').addEventListener('click', function () {
    if (!visited.size) return;
    if (!confirm('Clear all ' + visited.size + ' places from your map?')) return;
    visited.clear(); save(); render(); toast('Your map is clear.');
  });

  /* ---------- share card ---------- */
  var fmt = 'feed', cardBlob = null, cardTimer, cardMade = false;
  document.querySelectorAll('.seg button').forEach(function (b) {
    b.addEventListener('click', function () {
      fmt = b.getAttribute('data-fmt');
      document.querySelectorAll('.seg button').forEach(function (x) { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      drawCard();
    });
  });
  $('card-title').addEventListener('change', drawCard);
  function scheduleCard() { clearTimeout(cardTimer); cardTimer = setTimeout(drawCard, 250); }

  function caption() {
    var st = stats();
    return "I've explored " + st.count + ' countr' + (st.count === 1 ? 'y' : 'ies') + ' across ' + st.cont + ' continent' + (st.cont === 1 ? '' : 's') +
      '. How much of the world have you seen? Map your world at bordersandstories.com';
  }
  var SHARE_URL = 'https://bordersandstories.com/map.html?utm_source=share&utm_medium=card&utm_campaign=freemap';
  var iconImg = new Image(); iconImg.src = 'img/icon-96.webp';

  var cardSeq = 0;
  function drawCard() {
    var seq = ++cardSeq, cfmt = fmt;
    var st = stats(), W = 1080, H = cfmt === 'story' ? 1920 : 1350;
    var c = document.createElement('canvas'); c.width = W; c.height = H;
    var g = c.getContext('2d');
    var go = function () {
      g.fillStyle = '#1B1512'; g.fillRect(0, 0, W, H);
      var grd = g.createRadialGradient(W * 0.75, H * 0.12, 20, W * 0.75, H * 0.12, W * 0.9);
      grd.addColorStop(0, 'rgba(243,112,92,0.20)'); grd.addColorStop(1, 'rgba(243,112,92,0)');
      g.fillStyle = grd; g.fillRect(0, 0, W, H);
      var top = cfmt === 'story' ? 250 : 120;
      g.fillStyle = '#E8A857'; g.font = '800 30px Nunito, sans-serif'; g.textAlign = 'left';
      g.fillText('BORDERS & STORIES', 80, top);
      g.fillStyle = '#F5ECE3'; g.font = '800 92px "Baloo 2", sans-serif';
      wrap(g, $('card-title').value, 80, top + 105, W - 160, 96);
      // map
      var mw = W - 80, s = mw / data.w, mx = 40, my = (cfmt === 'story' ? 560 : 360);
      g.save(); g.translate(mx, my); g.scale(s, s);
      g.beginPath(); g.rect(0, 0, data.w, data.h); g.clip();
      g.lineWidth = 0.6; g.strokeStyle = '#1B1512';
      data.countries.forEach(function (cn) {
        var p = new Path2D(cn.d);
        g.fillStyle = visited.has(eff(cn.id)) ? '#F3705C' : '#3E322B';
        g.fill(p); g.stroke(p);
      });
      g.restore();
      // stats
      var sy = my + data.h * s + (cfmt === 'story' ? 150 : 90);
      var cols = [[st.count, st.count === 1 ? 'country' : 'countries'], [st.pct + '%', 'of the world'], [st.cont + '/7', 'continents']];
      if (cfmt === 'story') {
        cols.forEach(function (col, i) {
          var y = sy + 40 + i * 190;
          g.fillStyle = '#F3705C'; g.font = '800 150px "Baloo 2", sans-serif'; g.fillText(String(col[0]), 80, y);
          var nw = g.measureText(String(col[0])).width;
          g.fillStyle = '#B7A296'; g.font = '700 44px Nunito, sans-serif'; g.fillText(col[1], 80 + nw + 28, y - 18);
        });
      } else cols.forEach(function (col, i) {
        var x = 80 + i * ((W - 160) / 3);
        g.fillStyle = '#F3705C'; g.font = '800 104px "Baloo 2", sans-serif'; g.fillText(String(col[0]), x, sy);
        g.fillStyle = '#B7A296'; g.font = '700 34px Nunito, sans-serif'; g.fillText(col[1], x + 4, sy + 52);
      });
      // footer brand
      var fy = H - (cfmt === 'story' ? 200 : 90);
      g.fillStyle = '#3D2F27'; g.fillRect(80, fy - 70, W - 160, 2);
      if (iconImg.complete && iconImg.naturalWidth) { roundImg(g, iconImg, 80, fy - 42, 60, 14); }
      g.fillStyle = '#F5ECE3'; g.font = '800 38px "Baloo 2", sans-serif'; g.fillText('Borders & Stories', 156, fy);
      g.fillStyle = '#E8A857'; g.font = '700 30px Nunito, sans-serif'; g.textAlign = 'right'; g.fillText('bordersandstories.com', W - 80, fy);
      g.textAlign = 'left';
      c.toBlob(function (b) {
        if (seq !== cardSeq) return;
        cardBlob = b;
        var img = $('card-img'); if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
        img.dataset.url = URL.createObjectURL(b); img.src = img.dataset.url;
        img.alt = 'Travel card: ' + st.count + ' countries, ' + st.pct + '% of the world, ' + st.cont + ' of 7 continents';
        if (!cardMade) { cardMade = true; track('card-generated', cfmt); }
      }, 'image/png');
      $('caption-text').textContent = caption();
    };
    if (document.fonts && document.fonts.load) {
      Promise.all([document.fonts.load('800 92px "Baloo 2"'), document.fonts.load('700 34px Nunito'), document.fonts.load('800 30px Nunito')]).then(go, go);
    } else go();
  }
  function wrap(g, text, x, y, maxW, lh) {
    var words = text.split(' '), line = '';
    words.forEach(function (w) {
      var t = line ? line + ' ' + w : w;
      if (g.measureText(t).width > maxW && line) { g.fillText(line, x, y); y += lh; line = w; } else line = t;
    });
    g.fillText(line, x, y);
  }
  function roundImg(g, img, x, y, size, r) {
    g.save(); g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + size, y, x + size, y + size, r); g.arcTo(x + size, y + size, x, y + size, r);
    g.arcTo(x, y + size, x, y, r); g.arcTo(x, y, x + size, y, r); g.closePath(); g.clip(); g.drawImage(img, x, y, size, size); g.restore();
  }
  function cardFile() { return cardBlob ? new File([cardBlob], 'my-travel-map.png', { type: 'image/png' }) : null; }

  async function copyText(str, btn, label) {
    try { await navigator.clipboard.writeText(str); }
    catch (e) {
      var t = document.createElement('textarea'); t.value = str; t.setAttribute('readonly', ''); t.style.position = 'fixed'; t.style.opacity = '0';
      document.body.appendChild(t); t.select(); try { document.execCommand('copy'); } catch (e2) {} t.remove();
    }
    var old = btn.textContent; btn.textContent = label; setTimeout(function () { btn.textContent = old; }, 2000);
  }
  $('card-save').addEventListener('click', function () {
    if (!cardBlob) return;
    var a = document.createElement('a'); a.href = URL.createObjectURL(cardBlob); a.download = 'my-travel-map.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    track('card-download', fmt);
  });
  $('card-share').addEventListener('click', async function () {
    var f = cardFile(), text = caption();
    try {
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], text: text + ' ' + SHARE_URL }); track('card-share', 'image'); return; }
      if (navigator.share) { await navigator.share({ title: 'My travel map', text: text, url: SHARE_URL }); track('card-share', 'link'); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    copyText(text + ' ' + SHARE_URL, this, 'Caption and link copied'); track('card-share', 'copy');
  });
  $('card-caption').addEventListener('click', function () { copyText(caption(), this, 'Caption copied'); track('caption-copy'); });
  $('card-link').addEventListener('click', function () { copyText(SHARE_URL, this, 'Link copied'); track('link-copy'); });

  /* ---------- load ---------- */
  fetch('map/world.json').then(function (r) { return r.json(); }).then(function (j) {
    data = j; j.countries.forEach(function (c) { byId[c.id] = c; });
    visited.forEach(function (id) { if (!byId[id]) visited.delete(id); });
    buildMap(); setZoom(1); render();
  }).catch(function () { $('map-loading').textContent = 'The map could not load. Check your connection and refresh.'; });
})();
