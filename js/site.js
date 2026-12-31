import { animate, createTimeline, stagger } from '../vendor/anime.min.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text) n.textContent = text; return n; };

/* ---------- Voice level: 0 when quiet, up to 1 while the call is talking ---------- */
let talking = false, level = 0;
function voiceLevel(t) {
  const syllable = Math.abs(Math.sin(t * .011) * Math.sin(t * .0043 + 1)) * .75 + Math.abs(Math.sin(t * .027)) * .25;
  level += ((talking ? .25 + syllable * .75 : 0) - level) * .18;
  return level;
}

/* ---------- The name in the hero is a waveform ---------- */
$$('[data-letters]').forEach(w => { const s = w.textContent; w.textContent = ''; for (const c of s) w.append(el('i', '', c)); });
const letters = $$('.word i');
const base = parseFloat(getComputedStyle(letters[0]).getPropertyValue('--tall')) || 1;
let mouse = null, centres = [];
const measure = () => { centres = letters.map(l => l.offsetLeft + l.offsetWidth / 2); };
let heroOn = true;
new IntersectionObserver(([e]) => { heroOn = e.isIntersecting; }).observe($('.hero'));
$('h1').addEventListener('pointermove', e => { mouse = e.clientX - $('.hero').getBoundingClientRect().left; });
$('h1').addEventListener('pointerleave', () => { mouse = null; });
const now = letters.map(() => still ? 1 : 0);
function drawLetters(t) {
  letters.forEach((l, i) => {
    const idle = 1 + Math.sin(t * .0016 + i * .75) * .045;
    const near = mouse === null ? 0 : Math.max(0, 1 - Math.abs(centres[i] - mouse) / 190) * .3;
    const loud = level * Math.sin(t * .013 + i * 1.9) * .3;
    now[i] += (Math.min(1.24, idle - near + loud) - now[i]) * .16;
    l.style.transform = `scaleY(${(now[i] * base).toFixed(3)})`;
  });
}

/* ---------- Voice agent story ---------- */
const wave = $('#wave');
const bars = Array.from({ length: 44 }, () => wave.appendChild(el('i')));
const stage = $('#stage'), steps = $$('.steps li');
let step = 0, stageOn = false;
new IntersectionObserver(([e]) => { stageOn = e.isIntersecting; }).observe(stage);
const scenes = [
  null,
  () => animate('.odds div', { opacity: [0, 1], x: [-30, 0], delay: stagger(70), duration: 420, ease: 'out(3)' }),
  () => createTimeline().add('.docs li', { opacity: [0, 1], y: [30, 0], delay: stagger(130), duration: 440, ease: 'out(3)' })
    .add('.s-find .reply', { opacity: [0, 1], y: [20, 0], duration: 460, ease: 'out(3)' }),
  () => animate('.s-act > *', { opacity: [0, 1], y: [18, 0], delay: stagger(190), duration: 380, ease: 'out(3)' }),
  () => animate('.plot i', { scale: [0, 1], delay: stagger(12), duration: 420, ease: 'outBack(2)' }),
];
let running;
function goTo(n) {
  steps.forEach((s, i) => s.classList.toggle('now', i === n));
  if (n === step) return;
  step = n; stage.dataset.step = n;
  if (still) return;
  running?.revert?.(); running = scenes[n]?.();
}
steps[0].classList.add('now');
function findStep() {
  const line = innerWidth > 820 ? innerHeight * .5 : innerHeight * .72;
  let n = 0; steps.forEach((s, i) => { if (s.getBoundingClientRect().top < line) n = i; });
  goTo(n);
}
function drawBars(t) {
  bars.forEach((b, i) => {
    const mid = 1 - Math.abs(i / 43 - .5) * 1.5;
    const v = still ? .2 + Math.abs(Math.sin(i * 1.7)) * .7 : Math.abs(Math.sin(t * .0021 + i * .55) * Math.sin(t * .0034 + i * .21));
    b.style.transform = `scaleY(${(.05 + v * mid * .95).toFixed(3)})`;
  });
}

/* ---------- Next-word demo: softmax over made-up scores ---------- */
const WORDS = [['room', 3.2], ['table', 2.1], ['cab', 1.3], ['ticket', .7], ['camel', -1.2]];
const rows = WORDS.map(([w]) => {
  const d = el('div'), i = el('i'), b = el('b'); d.append(el('span', '', w), i, b); $('#odds').append(d);
  return { d, i, b };
});
let chance = [];
function drawOdds() {
  const t = +$('#temp').value, e = WORDS.map(([, score]) => Math.exp(score / t)), sum = e.reduce((a, b) => a + b);
  chance = e.map(v => v / sum);
  $('#tempOut').textContent = t.toFixed(1);
  rows.forEach((r, n) => { r.i.style.transform = `scaleX(${Math.max(.004, chance[n])})`; r.b.textContent = `${chance[n] < .01 ? '<1' : Math.round(chance[n] * 100)}%`; });
}
$('#temp').addEventListener('input', drawOdds);
$('#pick').addEventListener('click', () => {
  let r = Math.random(), n = chance.findIndex(p => (r -= p) < 0); if (n < 0) n = 0;
  rows.forEach((row, i) => row.d.classList.toggle('hit', i === n));
  $('#picked').textContent = WORDS[n][0];
  if (!still) animate('#picked', { y: [-22, 0], opacity: [0, 1], duration: 380, ease: 'outBack(2)' });
});
drawOdds();

/* ---------- Threshold demo: made-up calls, real precision and recall ---------- */
let seed = 11;
const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const calls = Array.from({ length: 60 }, (_, i) => {
  const good = i % 3 !== 0, mid = good ? .68 : .34;
  const sure = Math.min(.985, Math.max(.02, mid + (rand() + rand() + rand() - 1.5) * .36));
  const dot = el('i', good ? '' : 'bad'); dot.style.left = `${sure * 100}%`; dot.style.top = `${18 + rand() * 74}%`;
  $('#plot').append(dot);
  return { good, sure, dot };
});
function drawBar() {
  const cut = $('#bar').value / 100, line = $('#plot .line');
  line.style.left = `${cut * 100}%`; line.classList.toggle('flip', cut > .8);
  let tp = 0, fp = 0, fn = 0;
  for (const c of calls) {
    const booked = c.sure >= cut; c.dot.classList.toggle('off', !booked);
    if (booked) c.good ? tp++ : fp++; else if (c.good) fn++;
  }
  $('#barOut').textContent = `${$('#bar').value}%`;
  $('#fp').textContent = fp; $('#fn').textContent = fn;
  $('#pr').textContent = `${tp + fp ? Math.round(tp / (tp + fp) * 100) + '%' : 'n/a'} / ${Math.round(tp / (tp + fn) * 100)}%`;
}
$('#bar').addEventListener('input', drawBar); drawBar();

/* ---------- Analytics case: every split adds up to the same 1,000 and 820 bookings ---------- */
const CASE = {
  all: { rows: [['All bookings', 1000, 820]], say: 'One number going down can’t tell you why. Split it and see who changed.' },
  city: { rows: [['Bengaluru', 400, 328], ['Delhi', 350, 286], ['Jaipur', 250, 206]], say: 'Every city fell by about the same amount, so the city isn’t the reason. Try another split.' },
  guest: { rows: [['New guests', 600, 491], ['Returning guests', 400, 329]], say: 'New and returning guests fell together. Not this one either.' },
  device: { rows: [['Android app', 500, 320, true], ['Website', 300, 301], ['iPhone app', 200, 199]], say: 'There it is. Android fell by over a third and nothing else moved.', dig: ['Open the Android funnel', 'funnel'] },
  funnel: {
    percent: true,
    rows: [['Search to hotel page', 4000 / 10000, 4010 / 10050], ['Hotel page to payment', 800 / 4000, 805 / 4010], ['Payment to booked', 500 / 800, 320 / 805, true]],
    say: 'Solved. Just as many people reach payment, but far fewer finish. That is a broken step, not weak demand. Next I’d check the latest Android release and work out the bookings lost.',
    dig: ['Start again', 'all'],
  },
};
function openCase(view) {
  const { rows: data, say: text, dig, percent } = CASE[view], top = percent ? 1 : Math.max(...data.flatMap(r => [r[1], r[2]]));
  const show = v => percent ? `${Math.round(v * 100)}%` : v.toLocaleString('en-IN');
  $('#rows').replaceChildren(...data.map(([name, was, is, culprit]) => {
    const row = el('div', culprit ? 'row culprit' : 'row'), pair = el('div', 'pair');
    for (const [cls, v, week] of [['old', was, 'Last week'], ['new', is, 'This week']]) {
      const line = el('span', cls), track = el('span'), bar = el('i'); track.style.display = 'block';
      bar.style.width = `${v / top * 100}%`; track.append(bar); line.append(track, show(v)); line.title = `${name}, ${week.toLowerCase()}: ${show(v)}`; pair.append(line);
    }
    const change = percent ? Math.round(is * 100) - Math.round(was * 100) : Math.round((is / was - 1) * 100);
    const diff = el('span', 'diff', change === 0 ? (percent ? '0 pts' : '0%') : `${change > 0 ? '+' : '−'}${Math.abs(change)}${percent ? ' pts' : '%'}`);
    row.append(el('span', 'name', name), pair, diff); return row;
  }));
  $('#caseTitle').textContent = view === 'funnel' ? 'Android app: where do people stop?' : 'Bookings fell 18% this week. Find out why.';
  $('#verdict').textContent = text;
  $$('.split button').forEach(b => b.setAttribute('aria-pressed', b.dataset.view === view || (view === 'funnel' && b.dataset.view === 'device')));
  const b = $('#dig'); b.hidden = !dig; if (dig) { b.textContent = dig[0]; b.dataset.view = dig[1]; }
  if (!still) animate('.row i', { scaleX: [0, 1], delay: stagger(45), duration: 520, ease: 'out(3)' });
}
$$('.split button, #dig').forEach(b => b.addEventListener('click', () => openCase(b.dataset.view)));
openCase('all');

/* ---------- Receipt prints as you reach it ---------- */
const receipt = $('#receipt');
let printed = 0;
function drawReceipt() {
  if (still || printed === 1) return;
  const slot = receipt.parentElement, full = receipt.scrollHeight;
  slot.style.minHeight = `${full + 9}px`;
  printed = Math.max(printed, Math.min(1, Math.max(.04, (innerHeight * .9 - slot.getBoundingClientRect().top) / (innerHeight * .75))));
  if (innerHeight + scrollY >= document.documentElement.scrollHeight - 4) printed = 1;
  receipt.style.height = printed === 1 ? '' : `${Math.round(full * printed)}px`;
}

/* ---------- Call timer ---------- */
const began = Date.now(), clocks = $$('[data-clock]');
const time = () => { const s = Math.floor((Date.now() - began) / 1000); return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
setInterval(() => clocks.forEach(c => { c.textContent = time(); }), 1000);

/* ---------- One loop for everything that moves ---------- */
addEventListener('scroll', () => { findStep(); drawReceipt(); }, { passive: true });
addEventListener('resize', () => { measure(); findStep(); drawReceipt(); });
document.fonts.ready.then(measure); measure(); findStep(); drawReceipt();
if (still) { drawBars(0); letters.forEach(l => { l.style.transform = `scaleY(${base})`; }); }
else requestAnimationFrame(function loop(t) {
  voiceLevel(t); phone?.level(level);
  if (heroOn) drawLetters(t);
  if (stageOn) drawBars(t);
  requestAnimationFrame(loop);
});

/* ---------- The phone ---------- */
let phone = null, inCall = false;
import('./phone.js').then(async ({ createPhone }) => {
  await document.fonts.load('800 80px Anek').catch(() => {});
  phone = createPhone($('#phone'), { onPick: pickUp, onKey: choose, still });
  phone.ready();
  if (inCall) { phone.lift(true); phone.show('HELLO'); }
  window.phoneShot = phone.shot;
  // Ring now and then until somebody answers
  const ring = () => {
    if (inCall || still || document.hidden || !heroOn) return;
    phone.ring(1); setTimeout(() => phone.ring(0), 420);
    setTimeout(() => { if (!inCall) phone.ring(1); }, 620); setTimeout(() => phone.ring(0), 1040);
  };
  setTimeout(ring, 1200); setInterval(ring, 5200);
}).catch(() => { /* No WebGL: the still picture stays and the call works as normal. */ });

/* ---------- The call: a fixed script read by the browser's own voice ---------- */
const HELLO = 'Hello! This is Raghav’s website speaking. I’m a scripted demo, not the Treebo agent, so I only know six answers. Pick a number.';
const MENU = {
  1: ['What do you do?', 'I work on product at Treebo, a hotel company in Bengaluru. I build AI products for hotel bookings, and I started in analytics.'],
  2: ['How does an LLM work?', 'It reads your words as tokens, scores every possible next token, and picks one. Then it does that again, until the answer is done. Everything clever on top is about giving it the right context.'],
  3: ['Do you know any ML?', 'Yes. I interned in data science, where I built models for property prices and shopping behaviour. I also trained a deep learning model that spots disease in chickens. Really.'],
  4: ['How do you test an AI?', 'Decide which mistakes hurt most, collect examples of them, and run every new version against that set. Scroll down to try the trade-off yourself.'],
  5: ['Any side projects?', 'Two. A website for my mother’s beauty salon, and a Windows app that explains in plain English why your laptop is slow.'],
  6: ['How do I reach you?', 'Email is quickest. The address is at the bottom of this page, next to my LinkedIn and GitHub.'],
};
const log = $('#log'), options = $('#options'), synth = window.speechSynthesis;
let sound = true, turn = 0, audio;

function tone(...freqs) {
  if (!sound) return;
  try {
    audio ??= new AudioContext(); audio.resume();
    const g = audio.createGain(), t = audio.currentTime;
    g.gain.setValueAtTime(.06, t); g.gain.setTargetAtTime(0, t + .12, .02); g.connect(audio.destination);
    for (const f of freqs) { const o = audio.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + .3); }
  } catch { /* no audio, no problem */ }
}
const ROW = [697, 770, 852, 941], COL = [1209, 1336, 1477];
const dial = k => { const i = '123456789*0#'.indexOf(k); tone(ROW[Math.floor(i / 3)], COL[i % 3]); };

function voice() {
  const all = synth?.getVoices() ?? [];
  return all.find(v => /en[-_]IN/i.test(v.lang)) ?? all.find(v => /en[-_]GB/i.test(v.lang)) ?? all.find(v => /^en/i.test(v.lang));
}
synth?.getVoices();

function say(text) {
  const mine = ++turn, line = log.appendChild(el('p')), words = text.split(' ');
  const spans = words.map((w, i) => { const s = el('span', '', w); line.append(s, i < words.length - 1 ? ' ' : ''); return s; });
  log.scrollTop = log.scrollHeight;
  synth?.cancel();
  let i = 0, timer;
  const finish = () => { clearTimeout(timer); spans.forEach(s => s.classList.add('on')); if (mine === turn) talking = false; };
  const next = () => {
    if (mine !== turn || i >= spans.length) return finish();
    spans[i].classList.add('on'); const w = words[i++];
    timer = setTimeout(next, 90 + w.length * 42 + (/[.,!?]$/.test(w) ? 260 : 0));
  };
  talking = true;
  if (still) finish(); else next();
  if (sound && synth) {
    const u = new SpeechSynthesisUtterance(text), v = voice();
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = 'en-IN';
    synth.speak(u);
  }
}

function pickUp() {
  if (inCall) return;
  inCall = true;
  tone(350, 440);
  phone?.ring(0); phone?.lift(true); phone?.show('HELLO');
  $('#intro').hidden = true; $('#call').hidden = false; log.textContent = '';
  options.replaceChildren(...Object.entries(MENU).map(([k, [q]]) => option(k, q)));
  if (!still) animate('#call', { opacity: [0, 1], y: [40, 0], duration: 450, ease: 'out(3)' });
  options.firstChild.focus({ preventScroll: true });
  const r = $('#call').getBoundingClientRect();
  if (r.bottom > innerHeight) $('#call').scrollIntoView({ block: 'end', behavior: still ? 'auto' : 'smooth' });
  say(HELLO);
}
function option(k, text) {
  const b = el('button'); b.type = 'button'; b.append(el('b', '', k), text);
  b.addEventListener('click', () => choose(k)); return b;
}
function choose(k) {
  if (!inCall) return;
  dial(k); phone?.press(k);
  if (k === '0') return hangUp();
  if (!MENU[k]) return;
  phone?.show(k);
  log.append(el('p', 'you', MENU[k][0]));
  say(MENU[k][1]);
}
function hangUp() {
  inCall = false; turn++; talking = false; synth?.cancel();
  phone?.lift(false); phone?.show('CALL ME');
  $('#call').hidden = true; $('#intro').hidden = false; $('#pickup').focus({ preventScroll: true });
}
$('#pickup').addEventListener('click', pickUp);
$('#hang').addEventListener('click', () => choose('0'));
$('#sound').addEventListener('click', e => {
  sound = !sound; if (!sound) synth?.cancel();
  e.currentTarget.textContent = sound ? 'Sound on' : 'Sound off'; e.currentTarget.setAttribute('aria-pressed', sound);
});
addEventListener('keydown', e => {
  if (inCall && heroOn && e.target.type !== 'range' && !e.metaKey && !e.ctrlKey && !e.altKey && /^[0-6]$/.test(e.key)) choose(e.key);
});
addEventListener('pagehide', () => synth?.cancel());

/* ---------- Copy email ---------- */
$('#copy').addEventListener('click', async e => {
  const label = $('span', e.currentTarget);
  try { await navigator.clipboard.writeText('raghavkhandelwal39@gmail.com'); label.textContent = 'Copied'; }
  catch { label.textContent = 'Select it above to copy'; }
  setTimeout(() => { label.textContent = 'Copy email'; }, 2500);
});
