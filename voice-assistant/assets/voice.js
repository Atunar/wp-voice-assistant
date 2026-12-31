/* Voice Assistant (Gemini Live): browser side.
 * Gets a single-use token from WordPress, talks to Gemini Live over a WebSocket,
 * streams the mic (16 kHz PCM) and plays the model's voice (24 kHz PCM). */
(function () {
  'use strict';
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  var C = window.ATV;
  if (!C || document.getElementById('atv-root')) return;

  var WS = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token=';

  /* ---------- DOM ---------- */
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  var root = el('div'); root.id = 'atv-root';
  root.innerHTML =
    '<div class="atv-tease" hidden><button type="button" class="atv-tease-x" aria-label="Dismiss">&times;</button>' +
      '<b>Got a project in mind?</b><span>Ask out loud. My AI assistant answers right away.</span></div>' +
    '<button type="button" class="atv-launch" aria-haspopup="dialog" aria-expanded="false">' +
      '<span class="atv-av" aria-hidden="true"><img alt="" src=""><i class="atv-live"></i></span>' +
      '<span class="atv-launch-t"></span>' +
      '<svg class="atv-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2z"/></svg></button>' +
    '<section class="atv-panel" role="dialog" aria-label="Voice assistant" hidden>' +
      '<header class="atv-head"><div><strong>' + esc(C.brand || '') + '</strong><small>AI voice assistant</small></div>' +
        '<button type="button" class="atv-x" aria-label="Close">&times;</button></header>' +
      '<div class="atv-stage">' +
        '<div class="atv-orb" aria-hidden="true"><span class="atv-ring r1"></span><span class="atv-ring r2"></span><span class="atv-core"></span></div>' +
        '<p class="atv-status" aria-live="polite"></p>' +
        '<p class="atv-timer" aria-hidden="true"></p>' +
      '</div>' +
      '<div class="atv-intro">' +
        '<p>Ask about our services, how it works, or what you need. I answer out loud, and I can pass your details to ' + esc(C.owner || 'our team') + '.</p>' +
        '<button type="button" class="atv-start"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v6a3 3 0 0 0 3 3zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.92V21h2v-2.08A7 7 0 0 0 19 12h-2z"/></svg>Start talking</button>' +
        '<small>Uses your microphone. Speech is processed by Google Gemini.</small>' +
      '</div>' +
      '<div class="atv-log" aria-live="polite"></div>' +
      '<form class="atv-type" hidden autocomplete="on">' +
        '<label class="atv-type-l" for="atv-type-in">Type your email or WhatsApp</label>' +
        '<div class="atv-type-row"><input id="atv-type-in" type="text" inputmode="email" autocomplete="email" autocapitalize="off" spellcheck="false" maxlength="120" placeholder="name@example.com or +44…">' +
        '<button type="submit" class="atv-type-go">Send</button></div></form>' +
      '<footer class="atv-ctrl" hidden>' +
        '<button type="button" class="atv-kb" aria-label="Type your contact details" title="Type instead"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 5H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2zm-9 3h2v2h-2V8zm0 3h2v2h-2v-2zM8 8h2v2H8V8zm0 3h2v2H8v-2zm-1 2H5v-2h2v2zm0-3H5V8h2v2zm9 7H8v-2h8v2zm0-4h-2v-2h2v2zm0-3h-2V8h2v2zm3 3h-2v-2h2v2zm0-3h-2V8h2v2z"/></svg></button>' +
        '<button type="button" class="atv-mute" aria-pressed="false">Mute</button>' +
        '<button type="button" class="atv-end">End</button>' +
      '</footer>' +
    '</section>';
  document.body.appendChild(root);

  var q = function (s) { return root.querySelector(s); };
  var launch = q('.atv-launch'), panel = q('.atv-panel'), statusEl = q('.atv-status'), timerEl = q('.atv-timer');
  var intro = q('.atv-intro'), log = q('.atv-log'), ctrl = q('.atv-ctrl'), orb = q('.atv-orb');
  var muteBtn = q('.atv-mute'), kbBtn = q('.atv-kb');
  /* Several buttons hide themselves when pressed (launcher, Start talking, Talk again, Send).
     If focus was on one of them, or anywhere in the widget that just disappeared, move it to
     `to` so keyboard and screen reader users stay in the panel. Focus on another visible
     element of the page is left alone. */
  function keepFocus(to) {
    var a = document.activeElement;
    var lost = !a || a === document.body || (root.contains(a) && (!a.isConnected || !a.getClientRects().length));
    if (lost && to) { try { to.focus({ preventScroll: true }); } catch (e) {} }
  }
  var typeForm = q('.atv-type'), typeIn = q('#atv-type-in'), typed = null;
  function showType(kind) {
    typeForm.hidden = false;
    typeIn.setAttribute('inputmode', kind === 'whatsapp' ? 'tel' : 'email');
    typeIn.placeholder = kind === 'whatsapp' ? '+44 7…' : kind === 'email' ? 'name@example.com' : 'name@example.com or +44…';
    setTimeout(function () { try { typeIn.focus({ preventScroll: true }); } catch (e) {} }, 50);
  }
  q('.atv-kb').addEventListener('click', function () { typeForm.hidden ? showType('either') : (typeForm.hidden = true); });
  typeForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = typeIn.value.trim();
    if (!v) return;
    var isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), isPhone = /^\+?[\d\s().-]{7,}$/.test(v);
    if (!isEmail && !isPhone) { typeIn.setCustomValidity('Please enter a valid email or phone number'); typeIn.reportValidity(); return; }
    typeIn.setCustomValidity('');
    typed = typed || {};
    if (isEmail) typed.email = v.toLowerCase(); else typed.phone = v;
    var keepBot = curBot; var b = bubble('user'); b.textContent = (isEmail ? '\u2709\ufe0f ' : '\ud83d\udcf1 ') + v; curUser = null; curBot = keepBot;
    log.scrollTop = log.scrollHeight;
    send({ realtimeInput: { text: '[The visitor TYPED their ' + (isEmail ? 'email address' : 'WhatsApp/phone number') + ': ' + v + ' . It is exact. Do not spell it back; thank them briefly and continue.]' } });
    typeIn.value = ''; typeForm.hidden = true;
    keepFocus(kbBtn);
  });
  q('.atv-launch-t').textContent = C.label || 'Talk to my AI assistant';
  var av = q('.atv-av img');
  if (C.avatar) { av.src = C.avatar; av.onerror = function () { root.classList.add('atv-noav'); }; } else root.classList.add('atv-noav');
  var tease = q('.atv-tease');
  function hideTease() { tease.hidden = true; try { sessionStorage.setItem('atvTease', '1'); } catch (e) {} }
  q('.atv-tease-x').addEventListener('click', function (e) { e.stopPropagation(); hideTease(); });
  tease.addEventListener('click', function () { hideTease(); openPanel(); });
  var seen = false; try { seen = sessionStorage.getItem('atvTease') === '1'; } catch (e) {}
  if (!seen) setTimeout(function () { if (panel.hidden) { tease.hidden = false; setTimeout(function () { if (!tease.hidden) hideTease(); }, 12000); } }, 5000);

  /* ---------- state ---------- */
  var ws = null, capCtx = null, capNode = null, stream = null, playCtx = null, playNode = null;
  var ready = false, muted = false, live = false, wrapSent = false;
  var userLevel = 0, botLevel = 0, botPlaying = false, shown = 0;
  var tStart = 0, maxSeconds = 360, timer = null, raf = null;
  var lines = [], curUser = null, curBot = null, leadSaved = false, leadRef = null;

  function setStatus(s, mode) {
    statusEl.textContent = s;
    root.setAttribute('data-mode', mode || '');
  }

  function openPanel() {
    if (!tease.hidden) hideTease();
    panel.hidden = false;
    launch.setAttribute('aria-expanded', 'true');
    root.classList.add('atv-open');
    if (!live) { setStatus('Ready when you are', 'idle'); intro.hidden = false; }
    keepFocus(live ? muteBtn : q('.atv-start'));
  }
  function closePanel() {
    stop('closed');
    panel.hidden = true;
    launch.setAttribute('aria-expanded', 'false');
    root.classList.remove('atv-open');
    launch.focus();
  }
  launch.addEventListener('click', function () { panel.hidden ? openPanel() : closePanel(); });
  q('.atv-x').addEventListener('click', closePanel);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !panel.hidden) closePanel(); });
  q('.atv-start').addEventListener('click', start);
  q('.atv-end').addEventListener('click', function () { stop('ended'); });
  muteBtn.addEventListener('click', function () {
    muted = !muted;
    muteBtn.setAttribute('aria-pressed', String(muted));
    muteBtn.textContent = muted ? 'Unmute' : 'Mute';
    if (live) setStatus(muted ? 'Microphone muted' : 'Listening\u2026', muted ? 'muted' : 'listening');
  });

  /* ---------- transcript ---------- */
  function bubble(who) {
    var b = el('div', 'atv-msg ' + (who === 'user' ? 'atv-u' : 'atv-b'));
    log.appendChild(b);
    lines.push({ who: who, el: b });
    return b;
  }
  function addText(who, t) {
    if (!t) return;
    var cur = who === 'user' ? curUser : curBot;
    if (!cur) {
      cur = bubble(who);
      if (who === 'user') { curUser = cur; curBot = null; } else { curBot = cur; curUser = null; }
    }
    cur.textContent += t;
    log.scrollTop = log.scrollHeight;
  }
  function transcriptText() {
    var out = [];
    lines.forEach(function (l) {
      var t = l.el.textContent.replace(/\s+/g, ' ').trim();
      if (!t) return;
      var last = out[out.length - 1];
      if (last && last.who === l.who) last.t += ' ' + t; else out.push({ who: l.who, t: t });
    });
    return out.map(function (x) { return (x.who === 'user' ? 'Visitor: ' : 'Assistant: ') + x.t; }).join('\n');
  }
  function linkCard(page) {
    var L = (C.links || {})[page];
    if (!L || !L[1]) return false;
    var a = el('a', 'atv-link', L[0] + ' \u2192');
    a.href = L[1];
    a.target = '_blank';
    a.rel = 'noopener';
    log.appendChild(a);
    log.scrollTop = log.scrollHeight;
    return true;
  }

  /* ---------- audio helpers ---------- */
  function toB64(f32) {
    var i16 = new Int16Array(f32.length);
    for (var i = 0; i < f32.length; i++) {
      var s = Math.max(-1, Math.min(1, f32[i]));
      i16[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
    }
    var u8 = new Uint8Array(i16.buffer), bin = '';
    for (var j = 0; j < u8.length; j += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(j, j + 0x8000));
    return btoa(bin);
  }
  function play(b64) {
    var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    var i16 = new Int16Array(u8.buffer, 0, n >> 1), f = new Float32Array(i16.length);
    for (var k = 0; k < i16.length; k++) f[k] = i16[k] / 32768;
    if (playNode) playNode.port.postMessage(f);
  }
  function send(o) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(o)); }

  /* ---------- session ---------- */
  async function start() {
    if (live) return;
    if (!window.WebSocket || !navigator.mediaDevices || !window.AudioWorkletNode) {
      setStatus('This browser can\u2019t do voice. Please try Chrome, Safari or Edge.', 'error');
      return;
    }
    live = true; ready = false; wrapSent = false; leadSaved = false; leadRef = null; muted = false; typed = null; typeForm.hidden = true;
    muteBtn.textContent = 'Mute'; muteBtn.setAttribute('aria-pressed', 'false');
    log.innerHTML = ''; lines = []; curUser = curBot = null;
    intro.hidden = true; ctrl.hidden = false;
    keepFocus(muteBtn);
    setStatus('Connecting\u2026', 'connecting');
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      playCtx = new AC({ sampleRate: 24000 });
      await playCtx.resume();
      await playCtx.audioWorklet.addModule(C.worklets + 'playback.worklet.js');
      playNode = new AudioWorkletNode(playCtx, 'atv-playback');
      playNode.connect(playCtx.destination);
      playNode.port.onmessage = function (e) { botLevel = e.data.level; botPlaying = e.data.playing; };

      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
      });
      capCtx = new AC();
      await capCtx.resume();
      await capCtx.audioWorklet.addModule(C.worklets + 'capture.worklet.js');
      capNode = new AudioWorkletNode(capCtx, 'atv-capture');
      capCtx.createMediaStreamSource(stream).connect(capNode);
      var sink = capCtx.createGain(); sink.gain.value = 0; capNode.connect(sink); sink.connect(capCtx.destination);
      capNode.port.onmessage = function (e) {
        userLevel = muted ? 0 : e.data.level;
        if (ready && !muted) send({ realtimeInput: { audio: { data: toB64(e.data.pcm), mimeType: 'audio/pcm;rate=16000' } } });
      };

      var headers = { 'Content-Type': 'application/json' };
      if (C.nonce) headers['X-WP-Nonce'] = C.nonce;
      var r = await fetch(C.session, { method: 'POST', credentials: 'same-origin', headers: headers, body: '{}' });
      var j = await r.json().catch(function () { return {}; });
      if (!r.ok || !j.token) throw new Error(j.message || 'Could not start the conversation.');
      maxSeconds = j.maxSeconds || 360;

      ws = new WebSocket(WS + encodeURIComponent(j.token));
      ws.onopen = function () { send({ setup: j.setup }); };
      ws.onmessage = onMessage;
      ws.onerror = function () { if (live) fail('Connection problem. Please try again.'); };
      ws.onclose = function (e) {
        if (live) fail(ready ? 'The conversation ended.' : 'Could not connect (' + (e.reason || e.code) + ').');
      };
    } catch (err) {
      var m = err && err.name === 'NotAllowedError'
        ? 'Microphone access was blocked. Allow it in your browser and try again.'
        : (err && err.message) || 'Something went wrong.';
      fail(m);
    }
  }

  async function onMessage(ev) {
    var raw = ev.data;
    if (raw instanceof Blob) raw = await raw.text();
    else if (raw instanceof ArrayBuffer) raw = new TextDecoder().decode(raw);
    var d;
    try { d = JSON.parse(raw); } catch (e) { return; }

    if (d.setupComplete) {
      ready = true;
      setStatus('Listening\u2026', 'listening');
      tStart = Date.now();
      timer = setInterval(tick, 1000);
      send({ realtimeInput: { text: '[The visitor just opened the voice assistant on the page "' + document.title + '". Greet them in one short sentence and ask how you can help.]' } });
      return;
    }
    if (d.toolCall) { handleTools(d.toolCall.functionCalls || []); return; }
    if (d.goAway) { setTimeout(function () { stop('ended'); }, 1500); return; }

    var sc = d.serverContent;
    if (!sc) return;
    var parts = sc.modelTurn && sc.modelTurn.parts;
    if (parts) parts.forEach(function (p) { if (p.inlineData && p.inlineData.data) play(p.inlineData.data); });
    if (sc.inputTranscription && sc.inputTranscription.text) addText('user', sc.inputTranscription.text);
    if (sc.outputTranscription && sc.outputTranscription.text) addText('bot', sc.outputTranscription.text);
    if (sc.interrupted && playNode) playNode.port.postMessage('interrupt');
    if (sc.turnComplete) { curBot = null; curUser = null; }
  }

  async function handleTools(calls) {
    var responses = [];
    for (var i = 0; i < calls.length; i++) {
      var fc = calls[i], args = fc.args || {}, result;
      if (fc.name === 'show_contact_box') {
        showType(args.kind || 'either');
        result = 'The box is showing. Tell the visitor they can type it there.';
      } else if (fc.name === 'show_link') {
        result = linkCard(args.page) ? 'The button is now showing on screen.' : 'Unknown page.';
      } else if (fc.name === 'save_enquiry') {
        result = await saveLead(args);
      } else {
        result = 'Unknown tool.';
      }
      responses.push({ id: fc.id, name: fc.name, response: { result: result } });
    }
    send({ toolResponse: { functionResponses: responses } });
  }

  async function saveLead(args) {
    if (typed) { if (typed.email) args.email = typed.email; if (typed.phone) args.phone = typed.phone; }
    try {
      var headers = { 'Content-Type': 'application/json' };
      if (C.nonce) headers['X-WP-Nonce'] = C.nonce;
      var r = await fetch(C.lead, {
        method: 'POST', credentials: 'same-origin', headers: headers,
        body: JSON.stringify({ lead: args, transcript: transcriptText(), page: location.href })
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      var lj = await r.json().catch(function () { return {}; });
      if (lj.id && lj.secret) leadRef = { id: lj.id, secret: lj.secret };
      leadSaved = true;
      var n = el('div', 'atv-note', '\u2713 Details sent to ' + (C.owner || 'our team'));
      log.appendChild(n); log.scrollTop = log.scrollHeight;
      return 'Saved. ' + (C.owner || 'The team') + ' has been notified and will get back to the visitor.';
    } catch (e) {
      return 'Saving failed. Ask the visitor to send the details on WhatsApp or through the contact page instead.';
    }
  }

  function tick() {
    var s = Math.floor((Date.now() - tStart) / 1000), left = maxSeconds - s;
    timerEl.textContent = Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
    if (left <= 25 && !wrapSent) {
      wrapSent = true;
      send({ realtimeInput: { text: '[Time is almost up. In one or two sentences, thank the visitor, mention they can book a call or use the contact page, and say goodbye.]' } });
    }
    if (left <= 0) stop('ended');
  }

  function animate() {
    var lvl = Math.max(userLevel * 3.2, botLevel * 4);
    shown += (Math.min(lvl, 1) - shown) * 0.25;
    orb.style.setProperty('--lvl', shown.toFixed(3));
    if (live && ready) {
      var speaking = botPlaying && botLevel > 0.004;
      var mode = muted ? 'muted' : speaking ? 'speaking' : 'listening';
      if (root.getAttribute('data-mode') !== mode) setStatus(mode === 'speaking' ? 'Speaking\u2026' : mode === 'muted' ? 'Microphone muted' : 'Listening\u2026', mode);
    }
    raf = requestAnimationFrame(animate);
  }
  raf = requestAnimationFrame(animate);

  function finalizeLead() {
    if (!leadRef || !C.leadUpd) return;
    var body = JSON.stringify({ id: leadRef.id, secret: leadRef.secret, transcript: transcriptText() });
    leadRef = null;
    try {
      fetch(C.leadUpd, { method: 'POST', credentials: 'same-origin', keepalive: true, headers: { 'Content-Type': 'application/json' }, body: body });
    } catch (e) {}
  }

  function teardown() {
    finalizeLead();
    ready = false;
    if (timer) { clearInterval(timer); timer = null; }
    try { if (ws && ws.readyState <= 1) ws.close(1000); } catch (e) {}
    ws = null;
    if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
    stream = null;
    [capCtx, playCtx].forEach(function (c) { try { c && c.close(); } catch (e) {} });
    capCtx = playCtx = null; capNode = playNode = null;
    userLevel = botLevel = 0; botPlaying = false;
  }

  function fail(msg) {
    var wasLive = live;
    live = false;
    teardown();
    if (!wasLive && msg === 'The conversation ended.') return;
    setStatus(msg, 'error');
    showEnd();
  }

  function stop(reason) {
    if (!live) return;
    live = false;
    teardown();
    setStatus(reason === 'closed' ? '' : 'Conversation ended', 'idle');
    showEnd();
  }

  function showEnd() {
    ctrl.hidden = true; typeForm.hidden = true;
    timerEl.textContent = '';
    var box = el('div', 'atv-after');
    if (!leadSaved) {
      box.appendChild(el('p', null, 'Want to take it further?'));
      linkCardInto(box, 'book_call');
      linkCardInto(box, 'whatsapp');
    }
    var again = el('button', 'atv-again', 'Talk again');
    again.type = 'button';
    again.addEventListener('click', function () { box.remove(); start(); });
    box.appendChild(again);
    log.appendChild(box);
    log.scrollTop = log.scrollHeight;
    keepFocus(again);
  }
  function linkCardInto(box, page) {
    var L = (C.links || {})[page];
    if (!L || !L[1]) return;
    var a = el('a', 'atv-link', L[0] + ' \u2192');
    a.href = L[1]; a.target = '_blank'; a.rel = 'noopener';
    box.appendChild(a);
  }

  window.addEventListener('pagehide', function () { if (live) { live = false; teardown(); } });
})();
