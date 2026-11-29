import { createScene, LV } from './scene.js';
import { ITEMS, ITEM, CATS } from './items.js';

const B = {
  eiffel: { en: 'Tour Eiffel', ja: 'エッフェル塔', city: 'パリ', def: 50 },
  sagrada: { en: 'Sagrada Família', ja: 'サグラダ・ファミリア', city: 'バルセロナ', def: 100 },
};
const OTHER = { eiffel: 'sagrada', sagrada: 'eiffel' };
const KEY = 'tsumiage-kenchiku-v1';
const $ = id => document.getElementById(id);

// ---------- 保存データ ----------
const fresh = () => ({ v: 1, cur: null, target: { eiffel: 50, sagrada: 100 }, sessions: [], timer: { run: false, at: 0, acc: 0, b: null }, done: {}, view: { time: 'auto', season: 'auto' }, garden: { spent: 0, items: [], terrain: {} } });
let S = fresh();
let canSave = true;
try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(fresh(), JSON.parse(raw)); } catch (e) { canSave = false; }
function save() { if (!canSave) return; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { canSave = false; } }
try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch (e) {}

const elapsed = () => S.timer.acc + (S.timer.run ? Date.now() - S.timer.at : 0);
const liveMin = b => (S.timer.b === b ? elapsed() / 60000 : 0);
const minsFor = b => S.sessions.reduce((a, s) => a + (s.b === b ? s.m : 0), 0) + liveMin(b);
const prog = b => Math.min(1, minsFor(b) / (S.target[b] * 60));
const dayKey = t => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
function fmt(m) { m = Math.floor(m); const h = Math.floor(m / 60), r = m % 60; return h ? (r ? `${h}時間${r}分` : `${h}時間`) : `${r}分`; }
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const WD = ['日', '月', '火', '水', '木', '金', '土'];
function toast(t) { const el = $('toast'); el.textContent = t; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2400); }

// ---------- 3D ----------
let skyNight = 0;
const scene = createScene($('c'), {
  onSky(s) {
    $('sky').style.setProperty('--sky1', '#' + s.top.getHexString());
    $('sky').style.setProperty('--sky2', '#' + s.bot.getHexString());
    $('stars').style.opacity = s.night;
    skyNight = s.night;
    document.body.classList.toggle('night', s.night > 0.55);
    document.querySelector('meta[name=theme-color]').content = '#' + s.top.getHexString();
  },
});
(function stars() {
  const c = $('stars'), dpr = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * dpr; c.height = innerHeight * dpr; c.style.width = '100%'; c.style.height = '100%';
  const g = c.getContext('2d'); let s = 3;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; g.beginPath(); g.arc(r() * c.width, r() * c.height * 0.7, (0.4 + r() * 1.1) * dpr, 0, 7); g.fill(); }
})();
function insets() { const el = $('isle').hidden ? $('sheet') : $('isle'); scene.setInsets(el.offsetHeight + 16, $('top').offsetHeight * 0.6); }
new ResizeObserver(insets).observe($('sheet')); new ResizeObserver(insets).observe($('isle'));

const TIMES = { auto: null, morning: 7.3, day: 13, evening: 18.1, night: 21.5 };
const TLBL = { auto: '自動', morning: '朝', day: '昼', evening: '夕方', night: '夜' };
const SLBL = { auto: '自動', spring: '春', summer: '夏', autumn: '秋', winter: '冬' };
function seasonNow() { const m = new Date().getMonth() + 1; return m >= 3 && m <= 5 ? 'spring' : m <= 8 && m >= 6 ? 'summer' : m >= 9 && m <= 11 ? 'autumn' : 'winter'; }
function applyView() {
  const d = new Date(), h = TIMES[S.view.time] ?? d.getHours() + d.getMinutes() / 60;
  scene.setTime(h);
  scene.setSeason(S.view.season === 'auto' ? seasonNow() : S.view.season);
  $('btnScene').textContent = `景色 · ${TLBL[S.view.time]}${S.view.season !== 'auto' ? '・' + SLBL[S.view.season] : ''}`;
}
function applyFla() { const on = !!S.view.flamingo; scene.setFlamingo(on); document.body.classList.toggle('flamingo', on); $('btnFla').setAttribute('aria-pressed', on); $('btnFla').textContent = on ? 'フラミンゴ中' : 'フラミンゴ'; }
$('btnFla').onclick = () => { S.view.flamingo = !S.view.flamingo; save(); applyFla(); toast(S.view.flamingo ? 'フラミンゴモードになりました' : 'もとの街に戻りました'); };
let demoTimer = null;
$('btnDemo').onclick = () => {
  const sec = scene.startDemo(); if (!sec) return;
  const btn = $('btnDemo'); btn.disabled = true; btn.textContent = 'デモ行進中…';
  toast(S.view.flamingo ? 'フラミンゴたちがデモ行進をはじめました' : 'エッフェル塔の前でデモ行進がはじまりました');
  clearInterval(demoTimer);
  demoTimer = setInterval(() => { if (scene.demoLeft() <= 0) { clearInterval(demoTimer); btn.disabled = false; btn.textContent = 'デモを起こす'; } }, 1000);
};
$('btnScene').onclick = () => { const k = Object.keys(TIMES), i = (k.indexOf(S.view.time) + 1) % k.length; S.view.time = k[i]; save(); applyView(); toast(`景色の時間：${TLBL[k[i]]}`); };

// ---------- 画面更新 ----------
function showBuilding() {
  const b = S.cur || 'eiffel';
  document.body.dataset.b = b;
  $('nameEn').textContent = B[b].en; $('nameJa').textContent = `${B[b].ja} · ${B[b].city}`;
  scene.setBuilding(b);
  $('btnDemo').hidden = b !== 'eiffel';
  if (b !== 'eiffel') { clearInterval(demoTimer); $('btnDemo').disabled = false; $('btnDemo').textContent = 'デモを起こす'; }
}
// ---------- コイン ----------
const COIN_MIN = 25;
const totalMins = () => S.sessions.reduce((a, s) => a + s.m, 0) + elapsed() / 60000;
const earned = () => Math.floor(totalMins() / COIN_MIN);
const coins = () => Math.max(0, earned() - S.garden.spent);
let lastEarned = null;
function streak() {
  const days = new Set(S.sessions.map(s => dayKey(s.t)));
  if (elapsed() > 0) days.add(dayKey(Date.now()));
  let n = 0, d = new Date(); if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function render() {
  const b = S.cur || 'eiffel', p = prog(b), m = minsFor(b), tgt = S.target[b];
  scene.setProgress(p);
  $('pct').innerHTML = `${(Math.floor(p * 1000) / 10).toFixed(1)}<small>%</small>`;
  $('barFill').style.width = (p * 100).toFixed(2) + '%';
  $('stage').textContent = scene.stageName(p) || '';
  $('stageLbl').textContent = p >= 1 ? '完成しました' : 'いまの工程';
  $('sub').textContent = p >= 1 ? `${fmt(m)}の勉強で完成 · 目標 ${tgt}時間` : `${fmt(m)} / ${tgt}時間 · 完成まであと${fmt(tgt * 60 - m)}`;
  const e = elapsed(), s = Math.floor(e / 1000);
  $('clock').textContent = `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  $('clock').classList.toggle('run', S.timer.run);
  const today = S.sessions.filter(x => dayKey(x.t) === dayKey(Date.now())).reduce((a, x) => a + x.m, 0) + e / 60000;
  const st = streak();
  $('today').innerHTML = `きょう ${fmt(today)}${st ? ` · ${st}日連続` : ''} · <i class="coin s"></i> ${coins()}`;
  const ea = earned(); if (lastEarned !== null && ea > lastEarned) toast(`${COIN_MIN}分たまった！ コインを1枚もらいました`); lastEarned = ea;
  if (mode === 'isle') renderIsle(false);
  $('btnGo').querySelector('span').textContent = S.timer.run ? '一時停止' : e > 0 ? '再開' : 'はじめる';
  $('btnGo').querySelector('svg').innerHTML = S.timer.run ? '<path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/>' : '<path d="M4 2.5v11l9-5.5z" fill="currentColor"/>';
  $('btnStop').hidden = e <= 0;
  scene.setActive(S.timer.run);
  if (p >= 1 && S.cur && !S.done[S.cur]) { S.done[S.cur] = Date.now(); save(); celebrate(S.cur); }
}

// ---------- タイマー ----------
$('btnGo').onclick = () => {
  if (!S.cur) return chooser();
  if (S.timer.run) { S.timer.acc = elapsed(); S.timer.run = false; }
  else { if (!S.timer.b || S.timer.acc === 0) S.timer.b = S.cur; S.timer.at = Date.now(); S.timer.run = true; }
  save(); render();
};
$('btnStop').onclick = () => finish();
function finish() {
  const m = Math.max(0, Math.round(elapsed() / 60000));
  openOv(`<h2>おつかれさま！</h2><p class="lead">今回の勉強時間を記録します。違っていたら直してね。</p>
    <div class="big" id="fMin">${fmt(m)}</div>
    <div class="form" style="justify-content:center;margin:10px 0 16px"><input type="number" id="fH" min="0" max="23" value="${Math.floor(m / 60)}" aria-label="時間">時間<input type="number" id="fM" min="0" max="59" value="${m % 60}" aria-label="分">分</div>
    <button class="pri wide" id="fSave">記録して建物を進める</button>
    <div style="display:flex;gap:8px;margin-top:8px"><button class="sec2" id="fBack" style="flex:1">タイマーに戻る</button><button class="sec2" id="fDrop" style="flex:1;color:#a3473c">記録しない</button></div>`);
  const upd = () => { $('fMin').textContent = fmt((+$('fH').value || 0) * 60 + (+$('fM').value || 0)); };
  $('fH').oninput = $('fM').oninput = upd;
  $('fSave').onclick = () => {
    const mm = Math.min(24 * 60, Math.max(0, (+$('fH').value || 0) * 60 + (+$('fM').value || 0)));
    const b = S.timer.b || S.cur;
    if (mm > 0) S.sessions.push({ id: Date.now(), b, t: Date.now(), m: mm });
    S.timer = { run: false, at: 0, acc: 0, b: null }; save(); closeOv(); render();
    if (mm > 0) toast(`${fmt(mm)} 積み上げました`);
  };
  $('fBack').onclick = closeOv;
  $('fDrop').onclick = () => { S.timer = { run: false, at: 0, acc: 0, b: null }; save(); closeOv(); render(); };
}

// ---------- オーバーレイ ----------
function openOv(html) { $('ovBox').innerHTML = html; $('ov').hidden = false; }
function closeOv() { $('ov').hidden = true; }
function art(b, h = 110) {
  if (b === 'eiffel') return `<div class="art" style="height:${h}px;background:linear-gradient(#5f86c4,#f3c9a4)"><svg viewBox="0 0 100 120" height="${h * 0.92}"><path fill="#4b3d2e" d="M50 4l2.2 18 3 30 5 20 10 24 14 22H70c-4-10-12-18-20-18s-16 8-20 18H16l14-22 10-24 5-20 3-30z"/><rect x="35" y="70" width="30" height="3.5" fill="#4b3d2e"/><rect x="42" y="49" width="16" height="2.6" fill="#4b3d2e"/><rect x="47" y="22" width="6" height="2" fill="#4b3d2e"/></svg></div>`;
  const sp = [[14, 62, 4], [24, 50, 4.5], [32, 40, 4.5], [41, 30, 5.5], [50, 8, 7], [59, 30, 5.5], [68, 40, 4.5], [76, 50, 4.5], [86, 62, 4]];
  return `<div class="art" style="height:${h}px;background:linear-gradient(#3b8f8a,#f1d1a0)"><svg viewBox="0 0 100 120" height="${h * 0.92}">${sp.map(([x, t, w]) => `<path fill="#5a4636" d="M${x - w} 120V${t + (118 - t) * 0.5}Q${x - w} ${t + 12} ${x} ${t}Q${x + w} ${t + 12} ${x + w} ${t + (118 - t) * 0.5}V120z"/><circle cx="${x}" cy="${t - 1.5}" r="${w * 0.4}" fill="#e3b341"/>`).join('')}<rect x="8" y="92" width="84" height="28" fill="#5a4636"/></svg></div>`;
}
function chooser() {
  let pick = 'eiffel', hrs = { eiffel: S.target.eiffel, sagrada: S.target.sagrada };
  const draw = () => {
    openOv(`<h2>どちらから建てる？</h2><p class="lead">勉強した時間だけ、建物が少しずつ組み上がります。もう一方は完成したあとに着工できます。</p>
      <div class="pick">${['eiffel', 'sagrada'].map(b => `<button data-b="${b}" class="${pick === b ? 'on' : ''}">${art(b, 120)}<b>${B[b].en}</b><span>${B[b].ja}</span></button>`).join('')}</div>
      <div class="sec">完成までの勉強時間</div>
      <div class="hrs">${[20, 30, 50, 100, 200, 300].map(h => `<button data-h="${h}" class="${hrs[pick] === h ? 'on' : ''}">${h}時間</button>`).join('')}</div>
      <button class="pri wide" id="cGo">${B[pick].ja}を建てはじめる</button>
      <p class="note" style="text-align:center">目標時間はあとから「設定」で変えられます</p>`);
    document.querySelectorAll('.pick button').forEach(el => el.onclick = () => { pick = el.dataset.b; S.cur = pick; showBuilding(); render(); draw(); });
    document.querySelectorAll('.hrs button').forEach(el => el.onclick = () => { hrs[pick] = +el.dataset.h; draw(); });
    $('cGo').onclick = () => { S.cur = pick; S.target[pick] = hrs[pick]; save(); closeOv(); showBuilding(); render(); toast('着工しました！ タイマーをはじめよう'); };
  };
  draw();
}
function celebrate(b) {
  scene.celebrate(10);
  const o = OTHER[b], can = !S.done[o];
  setTimeout(() => {
    openOv(`<div class="done"><p class="lead" style="margin:0">完成おめでとう！</p><div class="en">${B[b].en}</div><b>${B[b].ja}が完成しました</b>
      <p class="lead" style="margin-top:8px">合計 ${fmt(minsFor(b))} の勉強で建てました。</p>
      ${can ? `<button class="pri wide" id="dNext">次は${B[o].ja}へ</button>` : '<p class="lead">2つの名建築がどちらも完成しました。</p>'}
      <button class="sec2 wide" style="margin-top:8px" id="dStay">完成した姿をながめる</button></div>`);
    if (can) $('dNext').onclick = () => { S.cur = o; save(); closeOv(); showBuilding(); render(); };
    $('dStay').onclick = closeOv;
  }, 2600);
}

// ---------- パネル ----------
let panelKind = null;
function openPanel(k) { panelKind = k; $('pTitle').textContent = { log: '勉強の記録', bld: '建物', set: '設定' }[k]; drawPanel(); $('panel').classList.add('open'); }
function closePanel() { $('panel').classList.remove('open'); panelKind = null; }
$('pClose').onclick = closePanel;
$('panel').onclick = e => { if (e.target === $('panel')) closePanel(); };
document.querySelectorAll('.tabs button').forEach(b => b.onclick = () => b.dataset.p === 'isle' ? openIsle() : openPanel(b.dataset.p));

function drawPanel() {
  const body = $('pBody');
  if (panelKind === 'log') {
    const all = S.sessions.reduce((a, s) => a + s.m, 0), now = new Date();
    const days = []; for (let i = 6; i >= 0; i--) { const d = new Date(now); d.setDate(d.getDate() - i); days.push(d); }
    const per = days.map(d => S.sessions.filter(s => dayKey(s.t) === dayKey(d)).reduce((a, s) => a + s.m, 0));
    const wk = per.reduce((a, x) => a + x, 0), mx = Math.max(60, ...per);
    const list = S.sessions.slice().sort((a, b) => b.t - a.t).slice(0, 80);
    const td = new Date(); const iso = `${td.getFullYear()}-${String(td.getMonth() + 1).padStart(2, '0')}-${String(td.getDate()).padStart(2, '0')}`;
    body.innerHTML = `<div class="stats"><div class="stat"><span>合計</span><b>${fmt(all)}</b></div><div class="stat"><span>この7日</span><b>${fmt(wk)}</b></div><div class="stat"><span>連続</span><b>${streak()}日</b></div></div>
      <div class="sec">この7日間</div>
      <div class="week">${days.map((d, i) => `<div class="wd"><em>${per[i] ? fmt(per[i]).replace('時間', 'h').replace('分', 'm') : ''}</em><i style="height:${(per[i] / mx * 82).toFixed(1)}%"></i>${i === 6 ? '今日' : WD[d.getDay()]}</div>`).join('')}</div>
      <div class="sec">手入力で追加（タイマーを忘れたとき）</div>
      <div class="form"><input type="date" id="aD" value="${iso}" max="${iso}" style="flex:1 1 150px"><input type="number" id="aH" min="0" max="23" value="0" aria-label="時間">時間<input type="number" id="aM" min="0" max="59" value="30" aria-label="分">分<button class="pri" id="aGo">追加</button></div>
      <div class="sec">これまでの記録</div>
      <div class="list">${list.length ? list.map(s => { const d = new Date(s.t); return `<div class="it"><div class="d"><b>${fmt(s.m)}</b><span>${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]}) ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}</span></div><span class="tag">${B[s.b] ? B[s.b].ja : ''}</span><button class="del" data-id="${s.id}">削除</button></div>`; }).join('') : '<div class="empty">まだ記録がありません。<br>タイマーをはじめると、ここに残ります。</div>'}</div>`;
    $('aGo').onclick = () => {
      if (!S.cur) { closePanel(); return chooser(); }
      const m = (+$('aH').value || 0) * 60 + (+$('aM').value || 0); if (m <= 0) return toast('時間を入れてね');
      const [y, mo, da] = ($('aD').value || iso).split('-').map(Number), t = new Date(y, mo - 1, da, 20, 0).getTime();
      S.sessions.push({ id: Date.now(), b: S.cur, t: Math.min(t, Date.now()), m: Math.min(m, 24 * 60) });
      S.sessions.sort((a, b) => a.t - b.t); save(); render(); drawPanel(); toast(`${fmt(m)} 追加しました`);
    };
    body.querySelectorAll('.del').forEach(el => el.onclick = () => {
      if (!el.classList.contains('sure')) { el.classList.add('sure'); el.textContent = '本当に削除'; setTimeout(() => { el.classList.remove('sure'); el.textContent = '削除'; }, 3000); return; }
      S.sessions = S.sessions.filter(s => String(s.id) !== el.dataset.id); save(); render(); drawPanel();
    });
  }
  if (panelKind === 'bld') {
    body.innerHTML = ['eiffel', 'sagrada'].map(b => {
      const p = prog(b), cur = S.cur === b, done = !!S.done[b], canStart = !S.cur || !!S.done[S.cur];
      const st = done ? '完成' : cur ? '建設中' : minsFor(b) > 0 ? '途中' : '未着工';
      let act = '';
      if (cur) act = `<span class="badge">${done ? '完成・表示中' : 'いま建設中'}</span>`;
      else if (done) act = `<button class="sec2" data-view="${b}">完成した姿を見る</button>`;
      else if (canStart) act = `<button class="pri" data-view="${b}">この建物を建てる</button>`;
      else act = `<span class="note">${B[S.cur].ja}が完成したら着工できます</span>`;
      return `<div class="bc">${art(b)}<div><h3>${B[b].en}</h3><p>${B[b].ja} · ${B[b].city} · ${st}</p><div class="mini"><i style="width:${(p * 100).toFixed(1)}%"></i></div><p>${fmt(minsFor(b))} / ${S.target[b]}時間（${(Math.floor(p * 1000) / 10).toFixed(1)}%）</p>${act}</div></div>`;
    }).join('') + '<p class="note">ジオラマはドラッグで回転、ピンチで拡大・縮小できます。ダブルタップで元に戻ります。</p>';
    body.querySelectorAll('[data-view]').forEach(el => el.onclick = () => {
      if (S.timer.run || elapsed() > 0) return toast('先にタイマーを「おわる」で記録してね');
      S.cur = el.dataset.view; save(); showBuilding(); render(); closePanel();
    });
  }
  if (panelKind === 'set') {
    const seg = (k, labels) => `<div class="seg" data-k="${k}">${Object.keys(labels).map(v => `<button data-v="${v}" class="${S.view[k] === v ? 'on' : ''}">${labels[v]}</button>`).join('')}</div>`;
    body.innerHTML = `<div class="sec">完成までの勉強時間</div>
      <div class="set">${['eiffel', 'sagrada'].map(b => `<label>${B[b].ja}<span><input type="number" min="1" max="3000" step="1" value="${S.target[b]}" data-t="${b}"> 時間</span></label>`).join('')}</div>
      <p class="note">目標を変えると進み具合（%）も変わります。積み上げた時間は消えません。</p>
      <div class="sec">景色の時間</div>${seg('time', TLBL)}
      <p class="note">「自動」はスマホの時計に合わせて朝・昼・夕方・夜が変わります。</p>
      <div class="sec">季節</div>${seg('season', SLBL)}
      <p class="note">「自動」は今の月に合わせて、桜・緑・紅葉・雪に変わります。</p>
      <div class="sec">バックアップ</div>
      <div class="set"><button class="sec2" id="bOut">記録を書き出す</button><textarea id="bTxt" placeholder="書き出したテキストをここに貼り付けると復元できます"></textarea><div style="display:flex;gap:8px"><button class="sec2" id="bCopy" style="flex:1">コピー</button><button class="pri" id="bIn" style="flex:1">貼り付けた内容で復元</button></div></div>
      <p class="note">機種変更の前などに書き出して、メモ帳などに保存しておくと安心です。${canSave ? '' : '<b>この画面では保存ができない状態です。</b>'}</p>
      <div class="sec">リセット</div>
      <div class="set"><button class="sec2" id="bReset" style="color:#a3473c">すべての記録を消す</button></div>`;
    body.querySelectorAll('[data-t]').forEach(el => el.onchange = () => { const v = Math.round(+el.value); if (v >= 1 && v <= 3000) { S.target[el.dataset.t] = v; save(); render(); toast('目標時間を変更しました'); } else el.value = S.target[el.dataset.t]; });
    body.querySelectorAll('.seg').forEach(sg => sg.querySelectorAll('button').forEach(bt => bt.onclick = () => { S.view[sg.dataset.k] = bt.dataset.v; save(); applyView(); drawPanel(); }));
    $('bOut').onclick = () => { $('bTxt').value = 'TSUMIAGE1:' + btoa(unescape(encodeURIComponent(JSON.stringify(S)))); toast('書き出しました。コピーして保存してね'); };
    $('bCopy').onclick = async () => { const t = $('bTxt').value; if (!t) return toast('先に「書き出す」を押してね'); try { await navigator.clipboard.writeText(t); toast('コピーしました'); } catch (e) { $('bTxt').select(); toast('長押しでコピーしてね'); } };
    $('bIn').onclick = () => {
      try {
        const t = $('bTxt').value.trim().replace(/^TSUMIAGE1:/, ''), d = JSON.parse(decodeURIComponent(escape(atob(t))));
        if (!Array.isArray(d.sessions)) throw 0;
        const n = fresh();
        n.sessions = d.sessions.filter(s => s && B[s.b] && isFinite(s.m) && isFinite(s.t)).map(s => ({ id: +s.id || +s.t, b: s.b, t: +s.t, m: Math.max(0, Math.min(1440, +s.m)) }));
        n.cur = B[d.cur] ? d.cur : null;
        if (d.garden && Array.isArray(d.garden.items)) { n.garden.spent = Math.max(0, +d.garden.spent || 0); if (d.garden.terrain && typeof d.garden.terrain === 'object') for (const [k, v] of Object.entries(d.garden.terrain)) if (/^-?\d+\.5,-?\d+\.5$/.test(k) && (v === 'w' || [-1, 1, 2, 3].includes(v))) n.garden.terrain[k] = v;
        n.garden.items = d.garden.items.filter(it => it && ITEM[it.id] && isFinite(it.x) && isFinite(it.z)).map(it => ({ id: it.id, x: +it.x, z: +it.z, r: (+it.r || 0) % 4 })); } for (const b in B) { if (d.target && +d.target[b] >= 1) n.target[b] = Math.min(3000, +d.target[b]); if (d.done && d.done[b]) n.done[b] = +d.done[b]; }
        if (d.view) { if (d.view.time in TIMES) n.view.time = d.view.time; if (d.view.season in SLBL) n.view.season = d.view.season; n.view.flamingo = !!d.view.flamingo; }
        S = n; save(); showBuilding(); applyView(); applyFla(); refresh(); render(); drawPanel(); toast('復元しました');
      } catch (e) { toast('読み込めませんでした'); }
    };
    $('bReset').onclick = () => {
      const el = $('bReset');
      if (!el.dataset.sure) { el.dataset.sure = 1; el.textContent = 'もう一度押すと全部消えます'; return; }
      S = fresh(); save(); closePanel(); closeIsle(); refresh(); showBuilding(); applyFla(); render(); chooser();
    };
  }
}

// ---------- わたしの島 ----------
const ISL = 7;
let mode = 'build', cat = CATS[0][0], sel = null, rot = 0, pos = null, erase = false, target = null;
const foot = (id, r) => (r % 2 ? [ITEM[id].d, ITEM[id].w] : [ITEM[id].w, ITEM[id].d]);
const snap = (v, n) => (n % 2 ? Math.floor(v) + 0.5 : Math.round(v));
function cells(id, x, z, r) { const [w, d] = foot(id, r), o = []; for (let i = 0; i < w; i++) for (let j = 0; j < d; j++) o.push(`${x - w / 2 + i + 0.5},${z - d / 2 + j + 0.5}`); return o; }
// 重ね置き：同じマスにあるものの上に乗る（高さは置いた順に毎回計算し直す）
// 何を積んでも1段の高さは同じ（LV）。地形の高さもLV刻み。
const MAXY = 6;
const terr = () => (S.garden.terrain ||= {});
function baseY(id, x, z, r) { let y = -9; for (const c of cells(id, x, z, r)) { const h = terr()[c]; y = Math.max(y, h === 'w' ? -0.2 : (h || 0) * LV); } return y; }
const wetUnder = (id, x, z, r) => cells(id, x, z, r).some(c => terr()[c] === 'w');
function stackY(id, x, z, r, below) {
  const cs = new Set(cells(id, x, z, r)); let y = baseY(id, x, z, r);
  for (const it of below) if (cells(it.id, it.x, it.z, it.r).some(c => cs.has(c))) y = Math.max(y, it.y + LV);
  return y;
}
function laid() { const out = []; for (const it of S.garden.items) { if (!ITEM[it.id]) continue; const y = stackY(it.id, it.x, it.z, it.r, out); out.push({ ...it, src: it, y, fixed: y > baseY(it.id, it.x, it.z, it.r) + 0.01 }); } return out; }
function fits(id, x, z, r) {
  const [w, d] = foot(id, r); if (x - w / 2 < -ISL || x + w / 2 > ISL || z - d / 2 < -ISL || z + d / 2 > ISL) return false;
  if (wetUnder(id, x, z, r) && !ITEM[id].water) return false;
  return stackY(id, x, z, r, laid()) < MAXY;
}
const refresh = () => { scene.setTerrain(terr()); scene.setGarden(laid()); };
const TOOLS = [
  ['up', '地面を上げる', '<path d="M12 4l7 8h-4v8H9v-8H5z" fill="#6aa84f"/>'],
  ['down', '地面を下げる', '<path d="M12 20l7-8h-4V4H9v8H5z" fill="#a0764f"/>'],
  ['water', '水辺にする', '<path d="M2 14c3-3 5 3 8 0s5 3 8 0 4 2 4 2v6H2z" fill="#4f9cc4"/><path d="M12 3c3 4 4 6 4 8a4 4 0 01-8 0c0-2 1-4 4-8z" fill="#7fc1e4"/>'],
  ['flat', '平らに戻す', '<rect x="3" y="13" width="18" height="6" rx="1" fill="#86c06a"/><rect x="3" y="17" width="18" height="3" fill="#8b6547"/>'],
];
let tool = null;
function applyTool(k) {
  const T = terr(), h = T[k];
  const occupied = laid().filter(it => cells(it.id, it.x, it.z, it.r).includes(k));
  if (tool === 'up') { if (h === 'w') delete T[k]; else if ((h || 0) >= 3) return toast('これ以上は上げられません'); else T[k] = (h || 0) + 1; }
  if (tool === 'down') { if (h === 'w') return toast('ここはもう水辺です'); if ((h || 0) <= -1) return toast('これ以上は下げられません'); T[k] = (h || 0) - 1; }
  if (tool === 'water') { if (occupied.some(it => !ITEM[it.id].water)) return toast('物が置いてあるマスは水辺にできません'); T[k] = 'w'; }
  if (tool === 'flat') delete T[k];
  if (T[k] === 0) delete T[k];
  save(); refresh();
}
function showPreview() {
  if (erase) { target ? scene.setPreview(target.id, target.x, target.z, target.r, false, target.y) : scene.setPreview(null); return; }
  if (sel && pos) scene.setPreview(sel, pos.x, pos.z, rot, fits(sel, pos.x, pos.z, rot), stackY(sel, pos.x, pos.z, rot, laid())); else scene.setPreview(null);
}
scene.onTap((x, z) => {
  if (mode !== 'isle') return;
  if (erase) { const k = `${Math.floor(x) + 0.5},${Math.floor(z) + 0.5}`; target = laid().filter(it => cells(it.id, it.x, it.z, it.r).includes(k)).sort((a, b) => b.y - a.y)[0] || null; showPreview(); renderIsle(); return; }
  if (tool) { applyTool(`${Math.floor(x) + 0.5},${Math.floor(z) + 0.5}`); return; }
  if (!sel) return toast('下の棚から置きたいものを選んでね');
  const [w, d] = foot(sel, rot); pos = { x: snap(x, w), z: snap(z, d) }; showPreview(); renderIsle();
});
function openIsle() {
  mode = 'isle'; scene.setMode('isle'); refresh(); scene.setGrid(false);
  $('sheet').hidden = true; $('isle').hidden = false; $('btnDemo').hidden = true;
  $('nameEn').textContent = 'My Island'; $('nameJa').textContent = 'わたしの島 · 小物を置いて飾ろう';
  drawShelf(); renderIsle(); insets();
}
function closeIsle() {
  mode = 'build'; sel = null; pos = null; erase = false; target = null; tool = null; scene.setPreview(null); scene.setGrid(false);
  scene.setMode('build'); $('isle').hidden = true; $('sheet').hidden = false; showBuilding(); insets();
}
function drawShelf() {
  $('cats').innerHTML = [['terrain', '地形'], ...CATS].map(([k, n]) => `<button data-c="${k}" class="${cat === k ? 'on' : ''}">${n}</button>`).join('');
  $('cats').querySelectorAll('button').forEach(b => b.onclick = () => { cat = b.dataset.c; drawShelf(); $('shelf').scrollLeft = 0; });
  const c = coins();
  if (cat === 'terrain') {
    $('shelf').innerHTML = TOOLS.map(([k, n, svg]) => `<button data-t="${k}" class="${tool === k ? 'on' : ''}"><svg viewBox="0 0 24 24" width="66" height="66">${svg}</svg><b>${n}</b><span>無料</span></button>`).join('');
    $('shelf').querySelectorAll('button').forEach(b => b.onclick = () => { tool = tool === b.dataset.t ? null : b.dataset.t; sel = null; pos = null; erase = false; target = null; scene.setGrid(!!tool); showPreview(); drawShelf(); renderIsle(); });
    return;
  }
  $('shelf').innerHTML = ITEMS.filter(it => it.cat === cat).map(it => `<button data-id="${it.id}" class="${sel === it.id ? 'on' : ''} ${it.cost > c ? 'poor' : ''}"><img alt="" src="${scene.thumb(it.id)}"><b>${esc(it.name)}</b><span><i class="coin s"></i>${it.cost}</span></button>`).join('');
  $('shelf').querySelectorAll('button').forEach(b => b.onclick = () => { erase = false; target = null; tool = null; sel = sel === b.dataset.id ? null : b.dataset.id; rot = 0; if (!sel) pos = null; else if (pos) { const [w, d] = foot(sel, rot); pos = { x: snap(pos.x, w), z: snap(pos.z, d) }; } scene.setGrid(!!sel); showPreview(); drawShelf(); renderIsle(); });
}
function renderIsle(full = true) {
  const tm = totalMins(), c = coins(), left = COIN_MIN - (tm % COIN_MIN);
  $('coinN').textContent = c;
  $('coinNext').textContent = `次のコインまで あと${fmt(Math.ceil(left))}`;
  $('coinBar').style.width = ((tm % COIN_MIN) / COIN_MIN * 100).toFixed(1) + '%';
  const e = elapsed(), s = Math.floor(e / 1000);
  $('btnGo2').textContent = S.timer.run ? `❚❚ ${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : e > 0 ? '▶ 再開' : '▶ 勉強する';
  $('btnGo2').classList.toggle('run', S.timer.run);
  $('eraseBtn').classList.toggle('on', erase);
  if (!full) { const pb = $('placeBtn'); if (pb && sel) pb.disabled = !(pos && fits(sel, pos.x, pos.z, rot) && c >= ITEM[sel].cost); return; }
  const A = $('act');
  if (tool) {
    A.innerHTML = `<p>${TOOLS.find(t => t[0] === tool)[1]}：変えたいマスをタップしてね（何回でもOK）</p><button class="ghost" id="cancelBtn">おわる</button>`;
  } else if (erase) {
    A.innerHTML = target ? `<p>「${esc(ITEM[target.id].name)}」をかたづける？ コインが${ITEM[target.id].cost}枚もどります</p><button class="go" id="delBtn">かたづける</button><button class="ghost" id="cancelBtn">やめる</button>` : `<p>かたづけたいものを島の上でタップしてね（重なっているときは一番上から）</p><button class="ghost" id="cancelBtn">やめる</button>`;
  } else if (sel) {
    const it = ITEM[sel], ok = pos && fits(sel, pos.x, pos.z, rot), enough = c >= it.cost;
    A.innerHTML = !pos ? `<p>島の上をタップして、置く場所を決めてね</p><button class="ghost" id="cancelBtn">やめる</button>`
      : `${!ok ? (pos && wetUnder(sel, pos.x, pos.z, rot) && !ITEM[sel].water ? '<p>水辺には置けません</p>' : '<p>ここには置けません（島の外か、高く積みすぎ）</p>') : pos && stackY(sel, pos.x, pos.z, rot, laid()) > baseY(sel, pos.x, pos.z, rot) + 0.01 ? '<p>上に重ねて置きます</p>' : !enough ? `<p>コインがあと${it.cost - c}枚足りません</p>` : ''}<button class="ghost" id="rotBtn">回転</button><button class="go" id="placeBtn" ${ok && enough ? '' : 'disabled'}>ここに置く <i class="coin s"></i>${it.cost}</button><button class="ghost" id="cancelBtn">やめる</button>`;
  } else {
    A.innerHTML = `<p>${S.garden.items.length ? `${S.garden.items.length}個の小物を置いています。` : ''}棚から選んでね。置いてあるものの上にも重ねられます</p>`;
  }
  const on = (id, f) => { const el = $(id); if (el) el.onclick = f; };
  on('cancelBtn', () => { sel = null; pos = null; erase = false; target = null; tool = null; scene.setGrid(false); showPreview(); drawShelf(); renderIsle(); });
  on('rotBtn', () => { rot = (rot + 1) % 4; const [w, d] = foot(sel, rot); pos = { x: snap(pos.x, w), z: snap(pos.z, d) }; showPreview(); renderIsle(); });
  on('placeBtn', () => {
    const it = ITEM[sel]; if (!pos || !fits(sel, pos.x, pos.z, rot) || coins() < it.cost) return;
    S.garden.items.push({ id: sel, x: pos.x, z: pos.z, r: rot }); S.garden.spent += it.cost; save();
    refresh(); pos = null; showPreview(); drawShelf(); renderIsle(); render();
    toast(`${it.name}を置きました`);
  });
  on('delBtn', () => {
    S.garden.items = S.garden.items.filter(x => x !== target.src); S.garden.spent = Math.max(0, S.garden.spent - ITEM[target.id].cost); save();
    target = null; refresh(); showPreview(); drawShelf(); renderIsle(); render();
  });
  insets();
}
window.__isle = () => ({ pos, sel, rot, n: S.garden.items.length });
$("backBuild").onclick = closeIsle;
$('eraseBtn').onclick = () => { erase = !erase; tool = null; sel = null; pos = null; target = null; scene.setGrid(erase); showPreview(); drawShelf(); renderIsle(); };
$('btnGo2').onclick = () => $('btnGo').onclick();

// ---------- 起動 ----------
if (!S.garden) S.garden = { spent: 0, items: [] };
applyView(); showBuilding(); applyFla(); refresh(); render(); insets();
if (!S.cur) chooser();
setInterval(render, 1000);
setInterval(applyView, 30000);
document.addEventListener('visibilitychange', () => { scene.pause(document.hidden); if (!document.hidden) { applyView(); render(); } });
if ('serviceWorker' in navigator && location.protocol === 'https:') { navigator.serviceWorker.register('sw.js').catch(() => {}); }
window.__app = { S: () => S, scene, render, set: o => { Object.assign(S, o); save(); showBuilding(); applyView(); render(); } };
