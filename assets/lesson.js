/* Darslar — barcha darslar uchun umumiy kod:
   yordamchilar, ovoz, konfetti, fon, qoralama doska, moslashuv, to‘liq ekran, burish.
   Sahifada kerakli id’lar: main, scroller, qgrid, quiz, boardSlot, boardWrap, boardToggle, bTask, board, ... */
/* ================== YORDAMCHILAR ================== */
const $ = id => document.getElementById(id);
const fmt = s => s.replace(/\bx\b/g,'<span class="xv">x</span>')
  .replace(/«(.+?)»/g,'<span class="qwrap">$1</span>')
  .replace(/□/g,'<span class="qbox"></span>');
const shuffle = a => a.map(v=>[Math.random(),v]).sort((p,q)=>p[0]-q[0]).map(p=>p[1]);
const pickOne = a => a[Math.floor(Math.random()*a.length)];
const PRAISE = ['Barakalla! 🎉','Zo‘r! 🌟','Ofarin! 👏','Juda yaxshi! 💪','Sen daho ekansan! 🧠','A’lo! 🏆'];
const CHEER  = ['Hechqisi yo‘q, yechimni ko‘rib olamiz! 💡','Xato — o‘rganishning bir qismi! 🌱','Keyingisida albatta topasan! 💪'];

/* Ovoz (WebAudio) */
let soundOn = true, actx;
function tone(freq, start, dur, type='sine', vol=.18){
  actx = actx || new (window.AudioContext||window.webkitAudioContext)();
  const o = actx.createOscillator(), g = actx.createGain(), t = actx.currentTime + start;
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t+dur);
  o.connect(g).connect(actx.destination); o.start(t); o.stop(t+dur);
}
function sfx(kind){
  if(!soundOn) return;
  try{
    if(kind==='ok'){ [523,659,784,1047].forEach((f,i)=>tone(f,i*.09,.25,'triangle')); }
    else if(kind==='bad'){ tone(220,0,.25,'square',.08); tone(180,.18,.3,'square',.08); }
    else if(kind==='tap'){ tone(880,0,.05,'sine',.06); }
    else if(kind==='win'){ [523,659,784,659,784,1047].forEach((f,i)=>tone(f,i*.13,.3,'triangle')); }
  }catch(e){}
}
$('soundBtn').onclick = () => { soundOn = !soundOn; $('soundBtn').textContent = soundOn ? '🔊' : '🔇'; };

/* Konfetti */
function confetti(n=70){
  const colors = ['#f43f5e','#f59e0b','#22c55e','#3b82f6','#a855f7','#ec4899','#facc15'];
  for(let i=0;i<n;i++){
    const c = document.createElement('div');
    c.className = 'confetti';
    c.style.left = Math.random()*100+'%';
    c.style.background = pickOne(colors);
    c.style.animationDuration = (1.8+Math.random()*1.6)+'s';
    c.style.animationDelay = Math.random()*.4+'s';
    $('fx').appendChild(c);
    setTimeout(()=>c.remove(), 4200);
  }
}

/* Fon belgilari */
(function(){
  const sym = ['x','+','−','·',':','=','7','3','?','5','9','□'];
  const cols = ['#7c3aed','#ec4899','#0ea5e9','#f59e0b','#10b981'];
  let html = '';
  for(let i=0;i<18;i++){
    html += `<span class="floaty" style="left:${Math.random()*95}%;top:${Math.random()*95}%;font-size:${28+Math.random()*44}px;color:${pickOne(cols)};animation-delay:${-Math.random()*9}s;animation-duration:${7+Math.random()*6}s">${pickOne(sym)}</span>`;
  }
  $('bg').innerHTML = html;
})();

/* ================== QORALAMA DOSKA ==================
   Faqat doska ichida chiziladi: canvas'da touch-action:none, pointer capture,
   bir vaqtda faqat bitta barmoq/qalam (kaft tegib ketsa chizmaydi). */
const Board = (()=>{
  const cv = $('board'), area = $('bPaper'), wrap = $('boardWrap'), ctx = cv.getContext('2d');
  const COLORS = [['#1e293b','Qora'],['#2563eb','Ko‘k'],['#e11d48','Qizil'],['#16a34a','Yashil']];
  const SIZES  = [[3,'Ingichka'],[6,'O‘rtacha'],[10,'Qalin']];
  let strokes = [], backup = null, cur = null, activeId = null, rect = null;
  let color = COLORS[0][0], size = SIZES[0][0], erasing = false, dpr = 1;

  const mid = (a,b) => ({x:(a.x+b.x)/2, y:(a.y+b.y)/2});
  const lw = s => s.erase ? s.size*4 : s.size;   // o‘chirg‘ich kengroq

  function style(s){
    ctx.globalCompositeOperation = s.erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = ctx.fillStyle = s.erase ? '#000' : s.color;
    ctx.lineWidth = lw(s); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  }
  function dot(s, p){ style(s); ctx.beginPath(); ctx.arc(p.x, p.y, lw(s)/2, 0, Math.PI*2); ctx.fill(); }

  // To‘liq chiziqni chizish (qayta chizishda). Jonli chizish bilan bir xil yo‘l.
  function drawStroke(s){
    const p = s.pts;
    if(p.length === 1){ dot(s, p[0]); return; }
    style(s); ctx.beginPath(); ctx.moveTo(p[0].x, p[0].y);
    let m = mid(p[0], p[1]); ctx.lineTo(m.x, m.y);
    for(let i=1; i<p.length-1; i++){ m = mid(p[i], p[i+1]); ctx.quadraticCurveTo(p[i].x, p[i].y, m.x, m.y); }
    ctx.lineTo(p[p.length-1].x, p[p.length-1].y); ctx.stroke();
  }
  // Jonli chizish: faqat oxirgi bo‘lakni chizadi (tez va silliq)
  function drawTail(s){
    const p = s.pts, n = p.length;
    style(s); ctx.beginPath();
    if(n === 2){ const m = mid(p[0],p[1]); ctx.moveTo(p[0].x,p[0].y); ctx.lineTo(m.x,m.y); }
    else { const a = mid(p[n-3],p[n-2]), b = mid(p[n-2],p[n-1]); ctx.moveTo(a.x,a.y); ctx.quadraticCurveTo(p[n-2].x,p[n-2].y,b.x,b.y); }
    ctx.stroke();
  }
  function redraw(){
    ctx.setTransform(1,0,0,1,0,0); ctx.clearRect(0,0,cv.width,cv.height);
    ctx.setTransform(dpr,0,0,dpr,0,0);
    strokes.forEach(drawStroke); if(cur) drawStroke(cur);
    ctx.globalCompositeOperation = 'source-over';
  }
  function resize(){
    // clientWidth/Height — burilgan rejimda ham haqiqiy (burilmagan) o‘lcham
    const w = area.clientWidth, h = area.clientHeight;
    if(!w || !h) return;
    dpr = Math.max(1, window.devicePixelRatio || 1);
    const W = Math.round(w*dpr), H = Math.round(h*dpr);
    if(cv.width === W && cv.height === H) return;
    cv.width = W; cv.height = H;
    redraw();   // o‘lcham o‘zgarsa ham yozuvlar saqlanadi
  }
  new ResizeObserver(resize).observe(area);
  window.addEventListener('resize', resize);

  // Barmoq/qalam nuqtasini doska koordinatasiga o‘tkazish.
  // Burilgan rejimda (ilova 90° buriladi) koordinatalar ham mos ravishda aylantiriladi — chiziq aynan barmoq ostida chiqadi.
  const pos = e => document.documentElement.classList.contains('rot')
    ? {x: e.clientY - rect.top, y: rect.right - e.clientX}
    : {x: e.clientX - rect.left, y: e.clientY - rect.top};

  cv.addEventListener('pointerdown', e=>{
    if(activeId !== null) return;                       // ikkinchi barmoqni e’tiborsiz qoldiramiz
    if(e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    try{ cv.setPointerCapture(e.pointerId); }catch(_){}
    activeId = e.pointerId; rect = cv.getBoundingClientRect();
    cur = {color, size, erase: erasing, pts: [pos(e)]};
    ctx.setTransform(dpr,0,0,dpr,0,0);
    dot(cur, cur.pts[0]);
  });
  cv.addEventListener('pointermove', e=>{
    if(e.pointerId !== activeId || !cur) return;
    e.preventDefault();
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    (evs.length ? evs : [e]).forEach(ev=>{
      const p = pos(ev), l = cur.pts[cur.pts.length-1];
      if(Math.hypot(p.x-l.x, p.y-l.y) < 0.8) return;   // juda yaqin nuqtalarni tashlaymiz
      cur.pts.push(p); drawTail(cur);
    });
  });
  function end(e){
    if(e.pointerId !== activeId) return;
    if(cur){
      const p = cur.pts;
      if(p.length > 1){ style(cur); ctx.beginPath(); const m = p.length===2 ? mid(p[0],p[1]) : mid(p[p.length-2],p[p.length-1]); ctx.moveTo(m.x,m.y); ctx.lineTo(p[p.length-1].x,p[p.length-1].y); ctx.stroke(); }
      strokes.push(cur); backup = null; cur = null;
      ctx.globalCompositeOperation = 'source-over';
    }
    activeId = null;
  }
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('lostpointercapture', end);
  // Doska ustida sahifa aylanmasin / menyu chiqmasin
  ['touchstart','touchmove','gesturestart','contextmenu'].forEach(t => cv.addEventListener(t, e=>e.preventDefault(), {passive:false}));

  // Asboblar paneli
  function paintTools(){
    $('bColors').querySelectorAll('.swatch').forEach(b => b.classList.toggle('on', !erasing && b.dataset.c===color));
    $('bSizes').querySelectorAll('.tool').forEach(b => b.classList.toggle('on', +b.dataset.s===size));
    $('bEraser').classList.toggle('on', erasing);
    cv.classList.toggle('erasing', erasing);
  }
  $('bColors').innerHTML = COLORS.map(([c,t])=>`<button class="swatch" title="${t}" data-c="${c}" style="background:${c}"></button>`).join('');
  $('bSizes').innerHTML = SIZES.map(([s,t])=>`<button class="tool" title="${t}" data-s="${s}"><span style="width:${s+3}px;height:${s+3}px;border-radius:99px;background:#334155;display:block"></span></button>`).join('');
  $('bColors').querySelectorAll('.swatch').forEach(b => b.onclick = ()=>{ color = b.dataset.c; erasing = false; paintTools(); });
  $('bSizes').querySelectorAll('.tool').forEach(b => b.onclick = ()=>{ size = +b.dataset.s; paintTools(); });
  $('bEraser').onclick = ()=>{ erasing = !erasing; paintTools(); };
  function undo(){
    if(strokes.length) strokes.pop();
    else if(backup){ strokes = backup; backup = null; }   // tozalashni ham qaytarsa bo‘ladi
    redraw();
  }
  $('bUndo').onclick = undo;
  $('bClear').onclick = ()=>{ if(!strokes.length) return; backup = strokes; strokes = []; redraw(); };

  function setFull(on){
    wrap.classList.toggle('full', on);
    document.body.style.overflow = on ? 'hidden' : '';
    $('bFull').textContent = on ? '⤡' : '⤢';
    $('bFull').title = on ? 'Doskani kichraytirish' : 'Doskani kattalashtirish';
    requestAnimationFrame(resize);
  }
  $('bFull').onclick = ()=> setFull(!wrap.classList.contains('full'));

  // Ochish / yopish: tepadagi tugma bilan, silliq animatsiya bilan
  let isOpen = false;
  function paintToggle(){
    $('boardToggle').innerHTML = isOpen
      ? '✕ <span class="hidden sm:inline">Doskani </span>yopish'
      : '✏️ <span class="hidden sm:inline">Doskani </span>ochish';
  }
  function setOpen(on){
    isOpen = on;
    if(!on && wrap.classList.contains('full')) setFull(false);
    $('qgrid').classList.toggle('open', on);
    $('boardSlot').inert = !on;
    // Kompyuterda sahifa ham silliq kengayadi: chapda savol, o‘ngda doska
    const quiz = !$('quiz').classList.contains('hidden');
    $('main').classList.toggle('max-w-6xl', on && quiz);
    $('main').classList.toggle('max-w-3xl', !(on && quiz));
    paintToggle();
    // Telefonda doska savol ostida ochiladi — unga silliq suriladi
    if(on && !document.documentElement.classList.contains('wide')) setTimeout(()=>$('boardSlot').scrollIntoView({behavior:'smooth', block:'start'}), 350);
  }
  $('boardToggle').onclick = ()=> setOpen(!isOpen);
  $('bCloseBtn').onclick = ()=> setOpen(false);
  paintToggle();
  document.addEventListener('keydown', e=>{
    if(e.key==='Escape' && wrap.classList.contains('full')){ setFull(false); e.stopImmediatePropagation(); return; }
    if((e.ctrlKey||e.metaKey) && e.key.toLowerCase()==='z' && !$('quiz').classList.contains('hidden')){ e.preventDefault(); undo(); }
  });
  paintTools();

  return {
    reset(){ strokes = []; backup = null; cur = null; activeId = null; redraw(); },
    // Joriy misolni doskaning tepasiga yozib qo‘yadi (har savolda avtomatik yangilanadi)
    setTask(num, q){
      const t = $('bTask');
      t.innerHTML = `<div class="bLbl flex items-center gap-2 mb-1">
          <span class="fun text-xs font-bold bg-violet-500 text-white px-2.5 py-0.5 rounded-full whitespace-nowrap">${num}-misol</span>
          <span class="bLblTxt text-xs font-bold text-violet-400">${q.eq ? 'Tenglamani yech:' : 'Masalani yech:'}</span></div>
        ${q.eq ? `<div class="eq">${fmt(q.eq)}</div>` : `<div class="txt">${q.text}</div>`}`;
      t.classList.remove('pop'); void t.offsetWidth; t.classList.add('pop');
      requestAnimationFrame(resize);
    },
    exitFull(){ if(wrap.classList.contains('full')) setFull(false); },
    close(){ setOpen(false); },
    isOpen: () => isOpen,
  };
})();

/* ================== EKRAN: moslashuv, to‘liq ekran, burish ================== */
const ROOT = document.documentElement;
const isRot = () => ROOT.classList.contains('rot');

function scrollTopApp(){
  if(isRot()) $('scroller').scrollTo({top:0, behavior:'smooth'});
  else window.scrollTo({top:0, behavior:'smooth'});
}

let toastTimer;
function toast(msg, ms=2600){
  const t = $('toast'); t.innerHTML = msg; t.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(()=>t.classList.remove('show'), ms);
}

// Ilovaning haqiqiy kengligi/balandligiga qarab joylashuvni tanlaymiz.
// (Burilgan rejimda brauzer o‘lchami "tik" qoladi, shuning uchun CSS media query emas, JS hisoblaydi.)
function layout(){
  if(isRot() && window.innerWidth > window.innerHeight) setRot(false, true); // telefon o‘zi gorizontal bo‘lsa, sun’iy burish kerak emas
  const W = isRot() ? window.innerHeight : document.documentElement.clientWidth;
  const H = isRot() ? window.innerWidth  : window.innerHeight;
  ROOT.style.setProperty('--apph', H + 'px');
  ROOT.classList.toggle('wide', W >= 620);
  ROOT.classList.toggle('short', H < 560);
  // Doska qayerdan boshlanishi (ekranga to‘liq sig‘ishi uchun)
  let el = $('qgrid'), top = 0;
  while(el && el !== document.body && el.id !== 'app'){ top += el.offsetTop; el = el.offsetParent; }
  if(top) ROOT.style.setProperty('--gridtop', top + 'px');
}
window.addEventListener('resize', ()=>requestAnimationFrame(layout));
window.addEventListener('orientationchange', ()=>setTimeout(layout, 250));
if(window.visualViewport) visualViewport.addEventListener('resize', ()=>requestAnimationFrame(layout));

/* To‘liq ekran (televizorga ulanganda ekran to‘liq foydalaniladi) */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
const fsSupported = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
async function enterFS(){
  const el = document.documentElement;
  try{
    if(el.requestFullscreen) await el.requestFullscreen({navigationUI:'hide'});
    else if(el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    return true;
  }catch(e){ return false; }
}
async function exitFS(){
  try{
    if(document.exitFullscreen) await document.exitFullscreen();
    else if(document.webkitExitFullscreen) document.webkitExitFullscreen();
  }catch(e){}
}
const ICON_FS_ON  = '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
const ICON_FS_OFF = '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>';
function paintFS(){
  const on = !!fsEl();
  $('fsBtn').innerHTML = on ? ICON_FS_OFF : ICON_FS_ON;
  $('fsBtn').title = on ? 'To‘liq ekrandan chiqish' : 'To‘liq ekran';
  $('fsBtn').classList.toggle('on', on);
  setTimeout(layout, 200);
}
$('fsBtn').onclick = async ()=>{
  if(!fsSupported()){
    toast('📱 iPhone’da: Safari’da <b>Ulashish ⤴ → “Bosh ekranga qo‘shish”</b> ni bosing va saytni o‘sha belgidan oching — u to‘liq ekranda ochiladi.', 6500);
    return;
  }
  if(fsEl()) exitFS(); else if(await enterFS()) toast('📺 To‘liq ekran yoqildi');
};
document.addEventListener('fullscreenchange', paintFS);
document.addEventListener('webkitfullscreenchange', paintFS);
paintFS();

/* Ekranni burish: gorizontal ⇄ vertikal.
   1) Imkon bo‘lsa (Android Chrome) — haqiqiy ekran yo‘nalishi qulflanadi (to‘liq ekranda).
   2) Bo‘lmasa (iPhone va boshqalar) — ilovaning o‘zi 90° buriladi, doska ham to‘g‘ri ishlaydi. */
function setRot(on, silent){
  ROOT.classList.toggle('rot', on);
  $('rotBtn').classList.toggle('on', on);
  if(!silent) requestAnimationFrame(()=>{ layout(); scrollTopApp(); });
}
$('rotBtn').onclick = async ()=>{
  if(isRot()){ setRot(false); toast('↕️ Vertikal rejim'); return; }
  const landscapeNow = window.innerWidth > window.innerHeight;
  const want = landscapeNow ? 'portrait' : 'landscape';
  const so = screen.orientation;
  if(so && so.lock){
    try{
      if(!fsEl() && fsSupported()) await enterFS();   // Android'da qulflash faqat to‘liq ekranda ishlaydi
      await so.lock(want);
      toast(want === 'landscape' ? '↔️ Gorizontal rejim' : '↕️ Vertikal rejim');
      return;
    }catch(e){ /* qulflab bo‘lmadi — 2-usulga o‘tamiz */ }
  }
  if(!landscapeNow){ setRot(true); toast('↔️ Gorizontal rejim — telefonni yon tomonga burib ushlang'); }
  else toast('↕️ Vertikal qilish uchun telefonni tik ushlang');
};
// Burish tugmasi faqat telefon/kichik planshetlarda kerak
if(matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 820) $('rotBtn').classList.remove('hidden');

layout();

