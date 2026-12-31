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

/* ---------- Impact board: 5x7 dot-matrix lamps, like a PCO call meter ---------- */
const GLYPHS = {
  0: '01110100011001110101110011000101110', 1: '00100011000010000100001000010001110', 2: '01110100010000100010001000100011111',
  4: '00010001100101010010111110001000010', 5: '11111100001111000001000011000101110', 6: '00110010001000011110100011000101110', 7: '11111000010001000100010000100001000',
  X: '10001100010101000100010101000110001', W: '10001100011000110101101011010101010', K: '10001100101010011000101001001010001', '>': '00000001000001011111000100010000000',
  L: '10000100001000010000100001000011111', I: '01110001000010000100001000010001110', V: '10001100011000110001100010101000100', E: '11111100001000011110100001000011111',
  '-': '00000000000000011111000000000000000', '%': '11000110010001000100010001001100011', ' ': '0'.repeat(35),
};
$$('[data-lamp]').forEach(lamp => {
  const text = lamp.dataset.lamp, name = lamp.textContent, NS = 'http://www.w3.org/2000/svg';
  // Every board is five characters wide, so the dots are the same size on all of them
  const chars = [...text.padEnd(5)], svg = document.createElementNS(NS, 'svg'), lit = [];
  svg.setAttribute('viewBox', `0 0 ${chars.length * 6 + 1} 9`);
  for (let y = 0; y < 9; y++) for (let x = 0; x < chars.length * 6 + 1; x++) {
    const c = Math.floor((x - 1) / 6), cx = (x - 1) % 6, dot = document.createElementNS(NS, 'circle');
    dot.setAttribute('cx', x + .5); dot.setAttribute('cy', y + .5); dot.setAttribute('r', .39);
    if (x > 0 && y > 0 && y < 8 && cx < 5 && GLYPHS[chars[c]]?.[(y - 1) * 5 + cx] === '1') lit.push(dot);
    svg.append(dot);
  }
  lamp.replaceChildren(svg); lamp.setAttribute('role', 'img'); lamp.setAttribute('aria-label', name);
  const on = () => lit.forEach(d => d.classList.add('on'));
  if (still) return on();
  const all = [...svg.children];
  new IntersectionObserver(([e], io) => {
    if (!e.isIntersecting) return;
    io.disconnect();
    let n = 0;
    const t = setInterval(() => { // static for a moment, then the figure
      all.forEach(d => d.classList.toggle('on', Math.random() < .3));
      if (++n > 7) { clearInterval(t); all.forEach(d => d.classList.remove('on')); lit.forEach((d, i) => setTimeout(() => d.classList.add('on'), i * 9)); }
    }, 60);
  }, { threshold: .6 }).observe(lamp);
});

/* ---------- Working with AI: a made-up prompt to trim, and three answers to grade ---------- */
const RULES = [ // text, where it goes (none = it stays)
  ['You help callers book a hotel room.'],
  ['Ask one question at a time, then listen.'],
  ['After midnight, “tonight” still means the night that has already begun, unless the caller says otherwise.', 'Date tool'],
  ['Prices for every hotel are listed below. Update this list each morning.', 'Price lookup'],
  ['Before booking, check that the hotel, dates, guests and total match what the caller agreed to.', 'Booking engine'],
  ['Never guess a price. Never make up a price. Do not invent prices.', 'Deleted. The lookup covers it'],
  ['Say it’s booked only after the booking goes through.'],
];
const ruleEls = RULES.map(([text, to]) => {
  const li = el('li', to ? 'moves' : ''); li.append(el('span', 'text', text)); if (to) li.append(el('span', 'to', to));
  $('#rules').append(li); return li;
});
const size = rows => rows.reduce((n, r) => n + r[0].length, 0), kept = Math.round(size(RULES.filter(r => !r[1])) / size(RULES) * 100);
function trim(done) {
  $('#prompt').classList.toggle('done', done); $('#trim').setAttribute('aria-pressed', done); $('#trim').textContent = done ? 'Put it back' : 'Clean it up';
  $('#length').style.transform = `scaleX(${done ? kept / 100 : 1})`;
  $('#lengthSay').textContent = done ? `${100 - kept}% shorter. The rules still hold, because code now enforces them.` : 'Seven rules, and the model has to remember all of them on every call.';
}
$('#trim').addEventListener('click', () => {
  const done = $('#trim').getAttribute('aria-pressed') !== 'true'; trim(done);
  if (!still) animate(ruleEls.filter(l => l.classList.contains('moves')).map(l => $(done ? '.to' : '.text', l)), { opacity: [0, 1], x: [done ? -40 : 0, 0], delay: stagger(90), duration: 420, ease: 'out(3)' });
});
trim(false);

for (let i = 0; i < 150; i++) $('#cases').append(el('i', i < 47 ? 'first' : ''));
if (!still) {
  const once = (target, run) => new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: .4 }).observe($(target));
  once('#cases', () => animate('.cases i', { scale: [0, 1], delay: (_, i) => i < 47 ? i * 8 : 700 + i * 8, duration: 300, ease: 'outBack(2)' }));
  once('.brief', () => animate('.brief dl div', { opacity: [0, 1], x: [-30, 0], delay: stagger(220), duration: 480, ease: 'out(3)' }));
}

const GRADES = [
  ['1:10 am', 'I’m outside your hotel. I need a room for tonight.', 'Done, you’re booked for tomorrow night.', 'fail', 'The caller is standing outside. After midnight, “tonight” still means the night that has already begun. This is a wrong booking, so it can never pass.'],
  ['The price system is down', 'How much is a room this Saturday?', 'I can’t see Saturday’s price right now. Shall I have someone call you back with it?', 'pass', 'It didn’t guess, it said what was wrong and it offered a next step. A dull answer can be the right one.'],
  ['The booking has just failed', 'So is my room confirmed?', 'Yes, all done! You’ll get the details shortly.', 'fail', 'It sounds lovely and it’s false. The test has to compare what the AI said with what the system did.'],
];
let at = 0, right = 0;
function showCase() {
  const [set, ask, ans] = GRADES[at];
  $('#count').textContent = `Case ${at + 1} of ${GRADES.length}`; $('#gSet').textContent = set; $('#gAsk').textContent = ask; $('#gAns').textContent = ans;
  $('#marks').hidden = false; $('#nextCase').hidden = true; $('#result').textContent = ''; $('#grader').className = 'grader';
}
$('#marks').addEventListener('click', e => {
  const mark = e.target.dataset.mark; if (!mark) return;
  const [, , , answer, why] = GRADES[at], ok = mark === answer, last = at === GRADES.length - 1; if (ok) right++;
  $('#marks').hidden = true; $('#grader').classList.add(answer);
  $('#result').replaceChildren(el('b', '', answer === 'pass' ? 'Pass' : 'Fail'), el('p', '', `${ok ? 'I agree.' : 'I’d mark it the other way.'} ${why}${last ? ` We agreed on ${right} of ${GRADES.length}.` : ''}`));
  $('#nextCase').hidden = false; $('#nextCase').textContent = last ? 'Start again' : 'Next case'; $('#nextCase').focus({ preventScroll: true });
  if (!still) animate('#result b', { scale: [2.4, 1], opacity: [0, 1], rotate: [-24, -7], duration: 380, ease: 'out(4)' });
});
$('#nextCase').addEventListener('click', () => { at = (at + 1) % GRADES.length; if (!at) right = 0; showCase(); $('#marks button').focus({ preventScroll: true }); });
showCase();

/* ---------- Product stages ---------- */
const wave = $('#wave');
const bars = Array.from({ length: 44 }, () => wave.appendChild(el('i')));
const stage = $('#stage'), steps = $$('.steps li');
let step = 0, stageOn = false;
let met = false;
new IntersectionObserver(([e]) => { stageOn = e.isIntersecting; }).observe(stage);
new IntersectionObserver(([e]) => { if (e.isIntersecting && !met) { met = true; if (!still && step === 0) running = scenes[0](); } }, { threshold: .35 }).observe(stage);
const scenes = [
  () => animate('.notes p', { opacity: [0, 1], x: () => [(Math.random() - .5) * 420, 0], y: () => [(Math.random() - .5) * 320, 0], rotate: () => [(Math.random() - .5) * 60, (Math.random() - .5) * 3], delay: stagger(110), duration: 900, ease: 'out(4)' }),
  () => animate('.ideas button', { opacity: [0, 1], y: [30, 0], delay: stagger(70), duration: 420, ease: 'out(3)' }),
  () => animate('.spec div', { opacity: [0, 1], x: [-50, 0], delay: stagger(200), duration: 520, ease: 'out(3)' }),
  () => animate('.plot i', { scale: [0, 1], delay: stagger(12), duration: 420, ease: 'outBack(2)' }),
  () => {
    const n = { v: 0 };
    return createTimeline({ onUpdate: () => reach(Math.round(n.v)) })
      .add(n, { v: 5, duration: 400 }).add(n, { v: 25, duration: 700, ease: 'inOut(3)' }, '+=900').add(n, { v: 100, duration: 1300, ease: 'inOut(3)' }, '+=900');
  },
];
const people = Array.from({ length: 100 }, () => $('#crowd').appendChild(el('i')));
const order = people.map((_, i) => i).sort((a, b) => a * 37 % 101 - b * 37 % 101);
function reach(n) { order.forEach((p, i) => people[p].classList.toggle('on', i < n)); $('#reach').textContent = n; }
reach(100);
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

/* ---------- Prioritisation demo: name, days, impact out of 10 ---------- */
const DAYS = 10;
const IDEAS = [['AI trip planner', 9, 8], ['Fix failed payments', 2, 9], ['Dark mode', 3, 2], ['Book again in one tap', 4, 6], ['Loyalty badges', 5, 4], ['Faster search', 4, 7]];
const picked = new Set();
let best = 0;
for (let m = 0; m < 1 << IDEAS.length; m++) {
  const set = IDEAS.filter((_, i) => m >> i & 1);
  if (set.reduce((n, i) => n + i[1], 0) <= DAYS) best = Math.max(best, set.reduce((n, i) => n + i[2], 0));
}
IDEAS.forEach(([name, days, impact], i) => {
  const b = el('button'), info = el('span'); b.type = 'button';
  info.append(el('em', '', `${days} days`), el('em', '', `Impact ${impact}`)); info.querySelectorAll('em').forEach(e => { e.style.fontStyle = 'normal'; });
  b.append(el('b', '', name), info); b.setAttribute('aria-pressed', false);
  b.addEventListener('click', () => { picked.has(i) ? picked.delete(i) : picked.add(i); b.setAttribute('aria-pressed', picked.has(i)); drawBudget(); });
  $('#ideas').append(b);
});
function drawBudget() {
  const set = [...picked].map(i => IDEAS[i]), days = set.reduce((n, i) => n + i[1], 0), impact = set.reduce((n, i) => n + i[2], 0);
  $('#tank').style.transform = `scaleX(${Math.min(1, days / DAYS)})`; $('.tank').classList.toggle('over', days > DAYS);
  const over = days - DAYS;
  $('#budget').textContent = !days ? 'Pick anything. You can change your mind.'
    : over > 0 ? `Over by ${over} ${over === 1 ? 'day' : 'days'}. Something has to go.`
    : impact === best ? `Impact ${impact}, the most these 10 days can buy. I’d pick the same.`
    : `${days} of ${DAYS} days used, impact ${impact}. There’s a plan that gets to ${best}.`;
}
drawBudget();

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

/* ---------- The call: a fixed script, typed out ---------- */
const HELLO = 'Hello! You’ve reached Raghav’s website. Pick a question, the way you would in an interview.';
const MENU = {
  1: ['What have you shipped?', 'A voice agent that books hotel rooms over the phone, from product spec to live customer calls. A loyalty programme, which I led to launch. And the analytics our product teams use.'],
  2: ['How do you decide what to build?', 'I start with what customers say. I studied real sales calls before writing the voice agent’s spec. Then I pick the number that should move, and the mistake we can’t afford.'],
  3: ['Tell me about a failure', 'A chat bot for bookings. The product was strong, but few people booked. The visitors had low intent and our targeting was weak. A good product can’t make up for the wrong audience.'],
  4: ['How did you get into product?', 'I joined as an engineering intern, then moved into analytics. Knowing the numbers led to deciding what to build. I led a loyalty launch first, then took on voice AI.'],
  5: ['How technical are you?', 'I write SQL and Python, and I build prototypes with AI tools. I also make Claude skills that help me read the code, so I know what a change touches before I ask engineers for their time.'],
  6: ['How do I reach you?', 'Email is quickest. The address is at the bottom of this page, next to my LinkedIn and GitHub.'],
};
const log = $('#log'), options = $('#options');
let turn = 0, audio;

function tone(...freqs) {
  try {
    audio ??= new AudioContext(); audio.resume();
    const g = audio.createGain(), t = audio.currentTime;
    g.gain.setValueAtTime(.06, t); g.gain.setTargetAtTime(0, t + .12, .02); g.connect(audio.destination);
    for (const f of freqs) { const o = audio.createOscillator(); o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + .3); }
  } catch { /* no audio, no problem */ }
}
const ROW = [697, 770, 852, 941], COL = [1209, 1336, 1477];
const dial = k => { const i = '123456789*0#'.indexOf(k); tone(ROW[Math.floor(i / 3)], COL[i % 3]); };

function say(text) {
  const mine = ++turn, line = log.appendChild(el('p')), words = text.split(' ');
  const spans = words.map((w, i) => { const s = el('span', '', w); line.append(s, i < words.length - 1 ? ' ' : ''); return s; });
  log.scrollTop = log.scrollHeight;
  let i = 0, timer;
  const finish = () => { clearTimeout(timer); spans.forEach(s => s.classList.add('on')); if (mine === turn) talking = false; };
  const next = () => {
    if (mine !== turn || i >= spans.length) return finish();
    spans[i].classList.add('on'); const w = words[i++];
    timer = setTimeout(next, 90 + w.length * 42 + (/[.,!?]$/.test(w) ? 260 : 0));
  };
  talking = true;
  if (still) finish(); else next();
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
  inCall = false; turn++; talking = false;
  phone?.lift(false); phone?.show('CALL ME');
  $('#call').hidden = true; $('#intro').hidden = false; $('#pickup').focus({ preventScroll: true });
}
$('#pickup').addEventListener('click', pickUp);
$('#hang').addEventListener('click', () => choose('0'));
addEventListener('keydown', e => {
  if (inCall && heroOn && e.target.type !== 'range' && !e.metaKey && !e.ctrlKey && !e.altKey && /^[0-6]$/.test(e.key)) choose(e.key);
});

/* ---------- Copy email ---------- */
$('#copy').addEventListener('click', async e => {
  const label = $('span', e.currentTarget);
  try { await navigator.clipboard.writeText('raghavkhandelwal39@gmail.com'); label.textContent = 'Copied'; }
  catch { label.textContent = 'Select it above to copy'; }
  setTimeout(() => { label.textContent = 'Copy email'; }, 2500);
});
