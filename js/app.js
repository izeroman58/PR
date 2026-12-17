// ทำข่าว RMUTI — หน้าจอหลัก
import { CONFIG } from './config.js';
import { api, DEMO, setAuth, kvGet, kvSet } from './api.js';
import { $, $$, uid, clone, esc, debounce, thaiDate, todayISO, toast, readFileAsDataURL, compressImage, downloadDataURL, dataURLtoFile, safeName, modal, confirmBox, promptBox } from './util.js';
import { FONTS, allFonts, loadGoogleFont, registerCustomFont, ensureFonts, fontsInDesign } from './fonts.js';
import { BUILTIN_TEMPLATES } from './templates.js';
import { renderDesign, fitTexts, BIND_LABEL, clampPan } from './render.js';
import { Editor } from './editor.js';
import { fillBindings, designFromTemplate, pickTemplate, ruleMatches, formWrite } from './content.js';

const S = { me: null, settings: {}, custom: [], rules: [], favs: [], fonts: [], list: [], news: null, di: 0, panel: 'info', mtab: 'info', saving: false };
const STATUSES = ['ร่าง', 'รอตรวจ', 'อนุมัติ', 'เผยแพร่แล้ว'];
const ICON = {
  info: '<path d="M5 4h14v16H5z"/><path d="M8 8h8M8 12h8M8 16h5"/>',
  photos: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 16l-5-5-9 9"/>',
  tpl: '<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>',
  canvas: '<path d="M4 20l4-1 11-11-3-3L5 16z"/><path d="M14 6l3 3"/>',
  export: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
  star: '<path d="M12 2.8l2.8 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17l-5.7 3.1 1.2-6.3-4.6-4.4 6.3-.8z"/>'
};
const svg = (k, cls = '') => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true">${ICON[k]}</svg>`;
const starSvg = on => `<svg viewBox="0 0 24 24" class="star ${on ? 'on' : ''}" aria-hidden="true">${ICON.star}</svg>`;

const templates = () => [...BUILTIN_TEMPLATES, ...S.custom];
const tplById = id => templates().find(t => t.id === id);
const isFav = (kind, key) => S.favs.some(f => f.kind === kind && f.key === key);
const canEditAll = () => ['admin', 'editor'].includes(S.me?.role);
const isAdmin = () => S.me?.role === 'admin';

// ================= เข้าสู่ระบบ =================
function tokenData() {
  try { const t = JSON.parse(sessionStorage.getItem('idt') || 'null'); return t && t.exp * 1000 > Date.now() + 30000 ? t : null; } catch (e) { return null; }
}
function parseJwt(t) {
  const p = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
  return JSON.parse(decodeURIComponent(atob(p).split('').map(c => '%' + c.charCodeAt(0).toString(16).padStart(2, '0')).join('')));
}
setAuth(() => tokenData()?.t, (msg, code) => showLogin(msg || 'เซสชันหมดอายุ กรุณาเข้าสู่ระบบอีกครั้ง', code));

function showLogin(msg = '', code = '') {
  sessionStorage.removeItem('idt');
  show('vLogin');
  $('#loginMsg').textContent = msg;
  $('#loginMsg').className = code === 'pending' ? 'note' : 'err';
  const wait = () => {
    if (!window.google?.accounts?.id) return setTimeout(wait, 200);
    if (!CONFIG.GOOGLE_CLIENT_ID) { $('#loginMsg').textContent = 'ยังไม่ได้ใส่ GOOGLE_CLIENT_ID ใน js/config.js'; return; }
    google.accounts.id.initialize({ client_id: CONFIG.GOOGLE_CLIENT_ID, callback: onCred, auto_select: true });
    google.accounts.id.renderButton($('#gbtn'), { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', locale: 'th' });
    // มีข้อความแจ้ง (เช่น รออนุมัติ) ไม่ต้องเข้าสู่ระบบอัตโนมัติซ้ำ
    if (msg) google.accounts.id.disableAutoSelect(); else google.accounts.id.prompt();
  };
  wait();
}
function onCred(r) {
  const p = parseJwt(r.credential);
  sessionStorage.setItem('idt', JSON.stringify({ t: r.credential, exp: p.exp, email: p.email }));
  start();
}

// ================= เริ่มระบบ =================
async function boot() {
  $('#modeBadge').textContent = DEMO ? 'โหมดเดโม · เก็บในเครื่องนี้' : '';
  $('#modeBadge').hidden = !DEMO;
  if (!DEMO && !tokenData()) return showLogin();
  start();
}

async function start() {
  show('vLoading');
  try {
    const b = await api.bootstrap();
    S.me = b.me; S.settings = b.settings || {}; S.custom = b.templates || []; S.rules = b.rules || []; S.favs = b.favorites || []; S.fonts = b.fonts || [];
  } catch (e) { if (!DEMO) return showLogin(e.message, e.code); toast(e.message, 'err'); return; }
  $('#userBox').innerHTML = `<span>${esc(S.me.name || S.me.email)}</span><small>${esc(roleName(S.me.role))}</small>` + (DEMO ? '' : '<button class="btn sm" id="btnOut">ออก</button>');
  $('#btnOut') && ($('#btnOut').onclick = () => { sessionStorage.removeItem('idt'); google.accounts.id.disableAutoSelect(); showLogin(); });
  S.fonts.forEach(async f => { try { const d = await api.getFont(f.id); if (d) registerCustomFont(f, d); } catch (e) { /* ignore */ } });
  if (S.settings.logoId) api.getImage(S.settings.logoId).catch(() => {});
  route();
}
const roleName = r => ({ admin: 'ผู้ดูแลระบบ', editor: 'บรรณาธิการ', reporter: 'ผู้ส่งข่าว' }[r] || r || '');

function show(id) {
  $$('.view').forEach(v => v.hidden = v.id !== id);
  $('#homeTabs').hidden = !['vNews', 'vTpl', 'vSet'].includes(id);
  $$('#homeTabs button').forEach(b => b.classList.toggle('on', 'v' + b.dataset.v === id));
  document.body.classList.toggle('in-ws', id === 'vEdit');
}

// เส้นทางแบบ #news-<id> | #templates | #settings
function route() {
  if (!S.me) return;
  const h = location.hash.slice(1);
  if (h.startsWith('news-')) return openNews(h.slice(5));
  if (h === 'templates') return showTemplates();
  if (h === 'settings') return showSettings();
  showList();
}
window.addEventListener('hashchange', () => { if (S.news && !location.hash.startsWith('#news-')) leaveNews(); route(); });
$('#homeTabs').addEventListener('click', e => { const b = e.target.closest('button'); if (b) location.hash = { news: '', tpl: 'templates', set: 'settings' }[b.dataset.v]; if (b && b.dataset.v === 'news') route(); });

// ================= รายการข่าว =================
async function showList() {
  show('vNews');
  const box = $('#newsList');
  box.innerHTML = '<p class="muted">กำลังโหลด…</p>';
  try { S.list = await api.listNews(); } catch (e) { box.innerHTML = ''; toast(e.message, 'err'); return; }
  drawList();
}
function drawList() {
  const q = ($('#newsSearch').value || '').trim();
  const st = $('#newsFilter').value;
  const L = S.list.filter(n => (!q || (n.title || '').includes(q)) && (!st || n.status === st));
  $('#newsList').innerHTML = L.length ? L.map(n => `
    <a class="ncard" href="#news-${esc(n.id)}">
      <div class="nth">${n.thumb ? `<img src="${esc(n.thumb)}" alt="">` : svg('photos')}</div>
      <div class="nbd"><b>${esc(n.title || 'ไม่มีชื่อ')}</b>
      <span>${esc(thaiDate(n.eventDate, { prefix: false }) || '')}</span>
      <span class="st st-${STATUSES.indexOf(n.status)}">${esc(n.status || 'ร่าง')}</span></div>
    </a>`).join('') : `<div class="empty"><b>${S.list.length ? 'ไม่พบข่าวที่ค้นหา' : 'ยังไม่มีข่าว'}</b><p>กด “สร้างข่าวใหม่” เพื่อเริ่ม แนบหนังสือเชิญ กำหนดการ และรูปจากมือถือได้เลย</p></div>`;
}
$('#newsSearch').addEventListener('input', debounce(drawList, 200));
$('#newsFilter').addEventListener('change', drawList);
$('#btnNew').addEventListener('click', async () => {
  const title = await promptBox('ชื่อข่าว', '');
  if (title == null) return;
  try {
    const doc = await api.createNews({ title: title || 'ข่าวใหม่' });
    doc.facts = doc.facts || { date: todayISO() };
    setupDesigns(doc);
    await api.saveNews(doc);
    location.hash = 'news-' + doc.id;
  } catch (e) { toast(e.message, 'err'); }
});

function setupDesigns(doc) {
  if (doc.designs && doc.designs.length) return;
  const all = templates();
  const page = pickTemplate('page', S.rules, all, doc.facts?.date, S.settings);
  const cov = pickTemplate('cover', S.rules, all, doc.facts?.date, S.settings);
  doc.designs = [page, cov].filter(Boolean).map(t => designFromTemplate(t, doc, S.settings, S.me));
}

// ================= พื้นที่ทำงานข่าว =================
let editor;
const save = debounce(() => doSave(), 1500);
function markDirty() { if (!S.news) return; S.dirty = true; $('#saveState').textContent = 'ยังไม่บันทึก…'; save(); }
async function doSave() {
  if (!S.news || S.saving) { if (S.saving) save(); return; }
  S.saving = true; S.dirty = false;
  $('#saveState').textContent = 'กำลังบันทึก…';
  try { await api.saveNews(S.news); $('#saveState').textContent = 'บันทึกแล้ว'; }
  catch (e) { $('#saveState').textContent = 'บันทึกไม่สำเร็จ'; S.dirty = true; toast(e.message, 'err'); }
  S.saving = false;
}
window.addEventListener('beforeunload', e => { if (S.dirty) { doSave(); e.preventDefault(); e.returnValue = ''; } });

function leaveNews() { if (S.dirty) doSave(); S.news = null; }

async function openNews(id) {
  show('vEdit');
  $('#stage').classList.add('loading');
  let doc;
  try { doc = await api.getNews(id); } catch (e) { toast(e.message, 'err'); location.hash = ''; return; }
  if (!doc) { toast('ไม่พบข่าวนี้', 'err'); location.hash = ''; return; }
  doc.facts = doc.facts || {}; doc.texts = doc.texts || {}; doc.photos = doc.photos || [];
  setupDesigns(doc);
  S.news = doc; S.di = 0; S.dirty = false;
  $('#newsTitle').value = doc.title || '';
  $('#newsStatus').innerHTML = STATUSES.map(s => `<option ${s === doc.status ? 'selected' : ''}>${s}</option>`).join('');
  $('#saveState').textContent = 'บันทึกแล้ว';
  if (!editor) editor = new Editor($('#stage'), {
    getImg: id => api.peekImage(id),
    need: needImage,
    onChange: () => { markDirty(); },
    onSelect: el => drawProps(el),
    onDropPhoto: (elId, pid, pt) => { if (elId) assignPhoto(elId, pid); else { const p = S.news.photos.find(x => x.id === pid); if (p) editor.addImageAt(pt, p); } },
    onDropFiles: (files, slot, pt) => placeFiles(files, slot, pt),
    onDropUrl: (url, slot, pt) => placeUrl(url, slot, pt),
    onPasteImage: (file, slot) => placeFiles([new File([file], file.name && file.name !== 'image.png' ? file.name : 'วาง-' + Date.now() + '.png', { type: file.type })], slot, null),
    onHist: (u, r) => { $('#tUndo').disabled = !u; $('#tRedo').disabled = !r; },
    onMode: on => { $('#tMulti').classList.toggle('on', on); if (on) toast('โหมดเลือกหลายชิ้น: แตะชิ้นอื่นเพื่อเพิ่ม แตะพื้นที่ว่างเพื่อออก'); },
    onHelp: () => showShortcuts(),
    toast: m => toast(m)
  });
  drawDesignSeg();
  loadDesign();
  $('#stage').classList.remove('loading');
  preloadImages();
  setPanel(innerWidth < 1000 ? 'canvas' : (S.panel === 'canvas' ? 'info' : S.panel));
}

const pending = new Set();
const rerenderSoon = debounce(() => editor && editor.render(), 60);
function needImage(id) {
  if (pending.has(id)) return;
  pending.add(id);
  api.getImage(id).then(() => { pending.delete(id); rerenderSoon(); }).catch(() => pending.delete(id));
}
function preloadImages() {
  const ids = new Set();
  S.news.designs.forEach(d => { d.elements.forEach(e => e.img?.id && ids.add(e.img.id)); d.bg?.imgId && ids.add(d.bg.imgId); });
  ids.forEach(id => api.peekImage(id) || needImage(id));
}

function drawDesignSeg() {
  $('#designSeg').innerHTML = S.news.designs.map((d, i) => `<button class="${i === S.di ? 'on' : ''}" data-i="${i}">${esc(d.name || (d.kind === 'cover' ? 'ภาพปก' : 'หน้าข่าว'))}</button>`).join('');
}
$('#designSeg').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; S.di = +b.dataset.i; drawDesignSeg(); loadDesign(); if (S.panel === 'tpl') drawPanel(); });
function loadDesign() { editor.load(S.news.designs[S.di]); }
const curDesign = () => S.news.designs[S.di];

$('#btnBack').addEventListener('click', () => { location.hash = ''; });
$('#newsTitle').addEventListener('input', () => { S.news.title = $('#newsTitle').value; markDirty(); });
$('#newsStatus').addEventListener('change', () => { S.news.status = $('#newsStatus').value; markDirty(); });
$('#tUndo').onclick = () => editor.undo();
$('#tRedo').onclick = () => editor.redo();
$('#tZin').onclick = () => editor.setZoom(editor.zoom * 1.25);
$('#tZout').onclick = () => editor.setZoom(editor.zoom / 1.25);
$('#tFit').onclick = () => editor.setZoom(1);
$('#tText').onclick = () => editor.add('text');
$('#tImg').onclick = () => editor.add('image');
$('#tShape').onclick = () => editor.add('shape');
$('#tMulti').onclick = () => { editor.setMultiMode(!editor.multiMode); };
$('#tHelp').onclick = () => showShortcuts();
// กันเบราว์เซอร์เปิดไฟล์รูปแทนหน้าเว็บ เมื่อปล่อยไฟล์พลาดนอกพื้นที่
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });
addEventListener('drop', e => { if ([...e.dataTransfer.types].includes('Files')) e.preventDefault(); });

// วางรูปจากภายนอก (ไฟล์ในเครื่อง / คลิปบอร์ด) ลงช่องรูป หรือสร้างช่องใหม่ตรงจุดที่ปล่อย
async function placeFiles(files, slot, pt) {
  if (!S.news) return;
  const imgs = files.filter(f => /^image\/(jpeg|png|gif|bmp|heic|heif)$/i.test(f.type) || /^image\//.test(f.type));
  if (!imgs.length) return toast('รองรับเฉพาะไฟล์รูป', 'err');
  toast(imgs.length > 1 ? `กำลังอัปโหลด ${imgs.length} รูป…` : 'กำลังอัปโหลดรูป…');
  const ps = await uploadPhotos(imgs);
  if (!ps.length) return;
  if (slot) assignPhoto(slot, ps[0].id); else editor.addImageAt(pt, ps[0]);
  toast(ps.length > 1 ? `ใส่รูปแรกแล้ว อีก ${ps.length - 1} รูปอยู่ในแผง “รูปภาพ”` : 'ใส่รูปแล้ว');
}
async function placeUrl(url, slot, pt) {
  try {
    if (!/^(https?:|data:image\/)/.test(url)) throw new Error('bad');
    const r = await fetch(url, { mode: 'cors' });
    if (!r.ok) throw new Error('http');
    const b = await r.blob();
    if (!/^image\//.test(b.type)) throw new Error('type');
    await placeFiles([new File([b], 'จากเว็บ-' + Date.now() + (b.type === 'image/png' ? '.png' : '.jpg'), { type: b.type })], slot, pt);
  } catch (e) {
    toast('เว็บต้นทางไม่อนุญาตให้ลากรูปตรง ๆ — คลิกขวาที่รูป “บันทึกรูปภาพ” ลงเครื่องก่อน แล้วลากไฟล์มาวาง หรือคลิกขวา “คัดลอกรูปภาพ” แล้วกด Ctrl+V', 'err');
  }
}
function showShortcuts() {
  const rows = [['Ctrl + Z', 'ย้อนกลับ'], ['Ctrl + Y หรือ Ctrl + Shift + Z', 'ทำซ้ำ (ไปข้างหน้า)'], ['Ctrl + C / X / V', 'คัดลอก / ตัด / วาง (วางข้ามหน้าข่าวกับภาพปกได้)'],
    ['Ctrl + V (มีรูปในคลิปบอร์ด)', 'วางรูปลงช่องที่เลือก หรือสร้างช่องรูปใหม่'], ['Ctrl + D', 'ทำซ้ำชิ้นที่เลือก'], ['Ctrl + A', 'เลือกทั้งหมด'],
    ['Shift + คลิก', 'เลือกเพิ่ม / เอาออกทีละชิ้น'], ['ลากบนพื้นที่ว่าง', 'ตีกรอบเลือกหลายชิ้น'], ['กดค้างที่ชิ้นงาน (มือถือ)', 'เข้าโหมดเลือกหลายชิ้น'],
    ['Ctrl + G / Ctrl + Shift + G', 'จัดกลุ่ม / แยกกลุ่ม'], ['Ctrl + L', 'ล็อก / ปลดล็อก'], ['Ctrl + ] / Ctrl + [', 'นำไปหน้าสุด / ส่งไปหลังสุด'],
    ['Delete', 'ลบ'], ['ลูกศร / Shift + ลูกศร', 'เลื่อน 1 / 10 px'], ['Alt ขณะลาก', 'ปิดการดูดเข้าแนวชั่วคราว'], ['Shift ขณะย่อขยาย', 'คงสัดส่วน'],
    ['Enter / ดับเบิลคลิก', 'แก้ข้อความ หรือครอปรูป'], ['Esc', 'ยกเลิกการเลือก'], ['คลิกขวา', 'เมนูลัด'], ['?', 'เปิดหน้านี้']];
  modal({ title: 'คีย์ลัดและวิธีใช้', body: `<table class="kbd">${rows.map(([k, v]) => `<tr><td><kbd>${esc(k)}</kbd></td><td>${esc(v)}</td></tr>`).join('')}</table><p class="muted small">ลากไฟล์รูปจากโฟลเดอร์ในเครื่องมาวางบนช่องรูปได้ทันที</p>`, actions: [{ label: 'ปิด', value: true, primary: true }] });
}

// แผงซ้าย / แท็บมือถือ
$('#rail').innerHTML = [['info', 'ข้อมูลข่าว'], ['photos', 'รูปภาพ'], ['tpl', 'เทมเพลต'], ['canvas', 'จัดหน้า'], ['export', 'ส่งออก']]
  .map(([k, l]) => `<button data-p="${k}" class="rb-${k}">${svg(k)}<span>${l}</span></button>`).join('');
$('#rail').addEventListener('click', e => { const b = e.target.closest('button'); if (b) setPanel(b.dataset.p); });
function setPanel(p) {
  if (p === 'canvas' && innerWidth >= 1000) p = S.panel === 'canvas' ? 'info' : S.panel;
  S.panel = p;
  document.body.dataset.panel = p;
  $$('#rail button').forEach(b => b.classList.toggle('on', b.dataset.p === p));
  if (p !== 'canvas') drawPanel();
  setTimeout(() => editor && editor.fit(), 0);
}
addEventListener('resize', debounce(() => { if (S.news) setPanel(S.panel); }, 200));

function drawPanel() {
  const p = S.panel, box = $('#panel');
  if (p === 'info') return panelInfo(box);
  if (p === 'photos') return panelPhotos(box);
  if (p === 'tpl') return panelTemplates(box);
  if (p === 'export') return panelExport(box);
}

// ---------- แผง: ข้อมูลข่าว + AI ----------
const FACTS = [['mode', 'หน่วยงานของเรา', '', 'select', [['join', 'ไปเข้าร่วมงาน'], ['host', 'เป็นผู้จัดงาน']]],
  ['event', 'ชื่องาน / พิธี / โครงการ', 'เช่น พิธีถวายพระเพลิงพระบรมศพ…'], ['date', 'วันที่', '', 'date'], ['time', 'เวลา', '', 'time'], ['place', 'สถานที่', 'เช่น ศาลากลางจังหวัดสุรินทร์'],
  ['leader', 'ผู้บริหารของเราที่นำคณะ (ชื่อ ตำแหน่ง)', 'เว้นว่าง = ใช้ค่าจากหน้าตั้งค่า'], ['team', 'ผู้ร่วมจากหน่วยงานเรา', 'เช่น คณะผู้บริหาร บุคลากร และนักศึกษา'],
  ['chair', 'ประธานในพิธี / ในงาน', 'เช่น ผู้ว่าราชการจังหวัดสุรินทร์'], ['organizer', 'หน่วยงานผู้จัด', 'เช่น จังหวัดสุรินทร์'], ['reporter', 'ผู้กล่าวรายงาน', ''],
  ['participants', 'ผู้เข้าร่วมทั้งหมด', 'เช่น ข้าราชการ ประชาชน กว่า 500 คน'], ['purpose', 'วัตถุประสงค์', 'เพื่อ…'], ['notes', 'ลำดับพิธี / กิจกรรมสำคัญ', 'AI จะสรุปจากกำหนดการให้', 'area']];
const factInput = ([k, l, ph, type, opts], f) => type === 'area' ? `<textarea data-f="${k}" rows="4" placeholder="${esc(ph)}">${esc(f[k] || '')}</textarea>`
  : type === 'select' ? `<select class="inp" data-f="${k}">${opts.map(([v, t]) => `<option value="${v}" ${(f[k] || 'join') === v ? 'selected' : ''}>${t}</option>`).join('')}</select>`
  : `<input data-f="${k}" type="${type || 'text'}" value="${esc(f[k] || '')}" placeholder="${esc(ph || '')}">`;
const TEXTS = [['headline', 'หัวข่าว', 2], ['subhead', 'หัวข่าวรอง (ใช้บนภาพปก)', 2], ['short', 'ข่าวสั้น', 4], ['long', 'ข่าวยาว', 10], ['fb', 'ข้อความโพสต์ Facebook', 6]];

function panelInfo(box) {
  const f = S.news.facts, t = S.news.texts;
  box.innerHTML = `
  <h3>ข้อมูลข่าว</h3>
  <div class="aibox">
    <b>ให้ AI อ่านหนังสือเชิญ กำหนดการ หรือรูป</b>
    <p class="muted">แนบ PDF หรือ JPG/PNG ระบบอ่านภาษาไทยแล้วกรอกฟอร์มด้านล่างให้ ตรวจชื่อ–ตำแหน่งก่อนเขียนทุกครั้ง</p>
    <input type="file" id="aiFiles" accept="application/pdf,image/*" multiple>
    <button class="btn" id="btnExtract">อ่านไฟล์ด้วย AI</button>
  </div>
  <div class="form">${FACTS.map(x => `<label>${x[1]}${factInput(x, f)}</label>`).join('')}</div>
  <div class="row2"><button class="btn primary" id="btnAI">เขียนด้วย AI</button><button class="btn" id="btnForm">เขียนจากแบบฟอร์ม</button></div>
  <p class="muted small">ข้อมูลที่ส่งเข้า AI แบบฟรีอาจถูกนำไปปรับปรุงบริการ อย่าแนบเอกสารที่มีเลขบัตรประชาชนหรือข้อมูลลับ</p>
  <div id="hlChoices" class="chips"></div>
  <div class="form">${TEXTS.map(([k, l, r]) => `<label>${l}<textarea data-t="${k}" rows="${r}">${esc(t[k] || '')}</textarea></label>`).join('')}</div>
  <div class="row2"><button class="btn primary" id="btnFill">ใส่ข้อความลงหน้าข่าวและปก</button><button class="btn" id="btnCopyFb">คัดลอกโพสต์ FB</button></div>`;
  drawHeadlineChoices();
  box.querySelectorAll('[data-f]').forEach(i => i.addEventListener(i.tagName === 'SELECT' ? 'change' : 'input', () => { S.news.facts[i.dataset.f] = i.value; markDirty(); }));
  box.querySelectorAll('[data-t]').forEach(i => i.addEventListener('input', () => { S.news.texts[i.dataset.t] = i.value; markDirty(); }));
  $('#btnForm').onclick = () => applyTexts(formWrite(S.news.facts, S.news.title, S.settings));
  $('#btnAI').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'AI กำลังเขียน…';
    try { applyTexts(await api.aiWrite({ facts: S.news.facts, title: S.news.title })); toast('AI เขียนเสร็จแล้ว ตรวจทานก่อนเผยแพร่'); }
    catch (err) {
      if (err.code === 'auth' || err.code === 'denied') toast(err.message, 'err');
      else { applyTexts(formWrite(S.news.facts, S.news.title, S.settings)); toast(err.message + ' — ระหว่างนี้เขียนจากแบบฟอร์มให้ก่อนแล้ว กด “เขียนด้วย AI” อีกครั้งภายหลังเพื่อให้ภาษาสละสลวยขึ้น', 'err'); }
    }
    b.disabled = false; b.textContent = 'เขียนด้วย AI';
  };
  $('#btnExtract').onclick = async e => {
    const files = [...$('#aiFiles').files];
    if (!files.length) return toast('เลือกไฟล์ก่อน', 'err');
    if (files.some(f => f.size > 15e6)) return toast('ไฟล์ใหญ่เกิน 15 MB', 'err');
    const b = e.currentTarget; b.disabled = true; b.textContent = 'กำลังอ่านไฟล์…';
    try {
      const payload = [];
      for (const f of files) {
        if (f.type.startsWith('image/')) { const c = await compressImage(f, 2200, 0.88); payload.push({ name: f.name, mime: 'image/jpeg', dataUrl: c.dataUrl }); }
        else payload.push({ name: f.name, mime: f.type || 'application/pdf', dataUrl: await readFileAsDataURL(f) });
      }
      const r = await api.aiExtract({ files: payload });
      Object.entries(r.facts || {}).forEach(([k, v]) => { if (v && FACTS.some(x => x[0] === k)) S.news.facts[k] = String(v); });
      if (!S.news.title || S.news.title === 'ข่าวใหม่') { S.news.title = S.news.facts.event || S.news.title; $('#newsTitle').value = S.news.title; }
      markDirty(); panelInfo(box);
      toast(r.facts ? 'อ่านไฟล์แล้ว ตรวจข้อมูลในฟอร์ม' : 'อ่านข้อความได้ แต่ยังไม่ได้ตั้งค่า AI กรอกฟอร์มเอง');
    } catch (err) { toast(err.message, 'err'); }
    b.disabled = false; b.textContent = 'อ่านไฟล์ด้วย AI';
  };
  $('#btnFill').onclick = () => { fillAll(); toast('ใส่ข้อความลงหน้าข่าวและภาพปกแล้ว'); };
  $('#btnCopyFb').onclick = () => copyText(S.news.texts.fb || '');
}
function drawHeadlineChoices() {
  const hs = S.news.texts.headlines || [];
  const box = $('#hlChoices'); if (!box) return;
  box.innerHTML = hs.length > 1 ? '<span class="muted small">เลือกหัวข่าว:</span>' + hs.map((h, i) => `<button class="chip" data-i="${i}">${esc(h)}</button>`).join('') : '';
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; S.news.texts.headline = hs[+b.dataset.i]; $('[data-t="headline"]').value = S.news.texts.headline; fillAll(); markDirty(); };
}
function applyTexts(r) {
  Object.assign(S.news.texts, r);
  TEXTS.forEach(([k]) => { const i = $(`[data-t="${k}"]`); if (i) i.value = S.news.texts[k] || ''; });
  drawHeadlineChoices();
  fillAll(); markDirty();
}
function fillAll() {
  S.news.designs.forEach(d => fillBindings(d, S.news, S.settings, S.me));
  editor.render(); markDirty();
}
async function copyText(t) {
  try { await navigator.clipboard.writeText(t); toast('คัดลอกแล้ว'); } catch (e) { toast('คัดลอกไม่ได้ เลือกข้อความแล้วคัดลอกเอง', 'err'); }
}

// ---------- แผง: รูปภาพ ----------
function usedPhotoIds() {
  const s = new Set();
  S.news.designs.forEach(d => d.elements.forEach(e => e.img?.id && s.add(e.img.id)));
  return s;
}
function blurLimit() {
  const v = S.news.photos.map(p => p.sharp || 0).sort((a, b) => a - b);
  if (v.length < 3) return 40;
  return Math.min(120, v[Math.floor(v.length / 2)] * 0.35);
}
function panelPhotos(box) {
  const used = usedPhotoIds(), lim = blurLimit();
  box.innerHTML = `
  <h3>รูปภาพข่าว <span class="muted">${S.news.photos.length} รูป</span></h3>
  <label class="upl"><input type="file" id="phIn" accept="image/*" multiple><span>+ เพิ่มรูปจากเครื่อง</span></label>
  <div id="phProg" class="muted small"></div>
  <div class="row2"><button class="btn" id="btnAuto">จัดลงช่องอัตโนมัติ</button></div>
  <p class="muted small">${innerWidth < 1000 ? 'เลือกช่องรูปบนหน้าข่าวก่อน แล้วแตะรูปที่ต้องการ' : 'ลากรูปไปวางในช่องบนหน้าข่าว หรือเลือกช่องแล้วคลิกรูป'} · ดับเบิลคลิกรูปบนหน้าเพื่อครอป</p>
  <div class="phgrid">${S.news.photos.map(p => `
    <div class="ph-it ${used.has(p.id) ? 'used' : ''}" draggable="true" data-id="${esc(p.id)}">
      <img src="${esc(p.thumb)}" alt="">
      ${(p.sharp || 0) < lim ? '<span class="bad">อาจเบลอ</span>' : ''}${used.has(p.id) ? '<span class="ok">ใช้แล้ว</span>' : ''}
      <button class="x" data-del="${esc(p.id)}" aria-label="ลบรูป">×</button>
    </div>`).join('')}</div>`;
  $('#phIn').onchange = e => uploadPhotos([...e.target.files]);
  box.ondragover = e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); box.classList.add('dropping'); } };
  box.ondragleave = e => { if (!box.contains(e.relatedTarget)) box.classList.remove('dropping'); };
  box.ondrop = e => { box.classList.remove('dropping'); const fs = [...e.dataTransfer.files].filter(f => /^image\//.test(f.type)); if (fs.length) { e.preventDefault(); uploadPhotos(fs); } };
  $('#btnAuto').onclick = autoPlace;
  box.querySelectorAll('.ph-it').forEach(n => {
    n.addEventListener('dragstart', e => { e.dataTransfer.setData('text/x-photo', n.dataset.id); e.dataTransfer.effectAllowed = 'copy'; });
    n.addEventListener('click', e => {
      if (e.target.closest('.x')) return;
      const el = editor.el();
      if (el?.type === 'image') { assignPhoto(el.id, n.dataset.id); if (innerWidth < 1000) setPanel('canvas'); }
      else toast('เลือกช่องรูปบนหน้าข่าวก่อน หรือลากรูปไปวาง');
    });
  });
  box.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => {
    const id = b.dataset.del;
    if (usedPhotoIds().has(id)) return toast('รูปนี้ถูกใช้อยู่ เอาออกจากช่องก่อน', 'err');
    if (!await confirmBox('ลบรูปนี้?', 'ลบ')) return;
    S.news.photos = S.news.photos.filter(p => p.id !== id);
    api.deleteImage(id).catch(() => {});
    markDirty(); panelPhotos(box);
  });
}
async function uploadPhotos(files) {
  const prog = $('#phProg');
  let i = 0; const out = [];
  for (const f of files) {
    i++; if (prog) prog.textContent = `กำลังอัปโหลด ${i}/${files.length}…`;
    try {
      const c = await compressImage(f);
      const r = await api.uploadImage({ newsId: S.news.id, name: f.name, dataUrl: c.dataUrl, kind: 'photo' });
      const ph = { id: r.id, thumb: c.thumb, w: c.w, h: c.h, sharp: c.sharp, name: f.name };
      S.news.photos.push(ph); out.push(ph);
      if (!S.news.listThumb) S.news.listThumb = await smallThumb(c.thumb);
      markDirty();
    } catch (e) { toast(`${f.name}: ${e.message}`, 'err'); }
  }
  if (prog) prog.textContent = '';
  if (S.panel === 'photos') panelPhotos($('#panel'));
  return out;
}
async function smallThumb(src) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const c = document.createElement('canvas'); const r = 160 / Math.max(img.width, img.height);
  c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.6);
}
function assignPhoto(elId, pid) {
  const p = S.news.photos.find(x => x.id === pid);
  if (!p) return;
  editor.update(el => { el.img = { id: p.id, w: p.w, h: p.h, ox: 0, oy: 0, z: 1 }; }, elId);
  if (S.panel === 'photos') panelPhotos($('#panel'));
}
function autoPlace() {
  const lim = blurLimit();
  let n = 0;
  // แต่ละหน้า (หน้าข่าว / ภาพปก) ใช้รูปชุดเดียวกันได้ เลือกรูปคมก่อน
  S.news.designs.forEach(d => {
    const used = new Set(d.elements.map(e => e.img?.id).filter(Boolean));
    const pool = S.news.photos.filter(p => !used.has(p.id)).sort((a, b) => ((b.sharp || 0) >= lim) - ((a.sharp || 0) >= lim));
    d.elements.forEach(e => {
      if (e.type === 'image' && !e.bind && !e.deco && !e.src && !e.img && pool.length) { const p = pool.shift(); e.img = { id: p.id, w: p.w, h: p.h, ox: 0, oy: 0, z: 1 }; n++; }
    });
  });
  editor.commit();
  toast(n ? `วางรูปแล้ว ${n} ช่อง` : 'ไม่มีช่องว่างหรือรูปที่ยังไม่ใช้');
  panelPhotos($('#panel'));
}

// ---------- แผง: เทมเพลต ----------
function thumbOf(design, w = 150) {
  const box = document.createElement('div');
  box.className = 'tthumb';
  const k = w / design.w;
  box.style.width = w + 'px'; box.style.height = Math.round(design.h * k) + 'px';
  const pg = renderDesign(design, { edit: true, getImg: id => api.peekImage(id), need: () => {} });
  pg.style.transform = `scale(${k})`;
  box.appendChild(pg);
  return box;
}
function sortedTemplates(kind) {
  return templates().filter(t => !kind || t.kind === kind).sort((a, b) => isFav('template', b.id) - isFav('template', a.id));
}
function panelTemplates(box) {
  const d = curDesign();
  const sug = pickTemplate(d.kind, S.rules, templates(), S.news.facts?.date, S.settings);
  box.innerHTML = `<h3>เทมเพลต${d.kind === 'cover' ? 'ภาพปก' : 'หน้าข่าว'}</h3>
  <p class="muted small">ตามวันที่ของข่าว ระบบแนะนำ “${esc(sug?.name || '-')}” · ติดดาวเพื่อให้ขึ้นก่อน</p>
  <div class="tgrid"></div>`;
  const g = box.querySelector('.tgrid');
  sortedTemplates(d.kind).forEach(t => {
    const c = document.createElement('div');
    c.className = 'tcard' + (t.id === d.templateId ? ' cur' : '') + (sug && t.id === sug.id ? ' sug' : '');
    c.appendChild(thumbOf(t.design, 132));
    c.insertAdjacentHTML('beforeend', `<span>${esc(t.name)}</span><button class="fav" aria-label="ติดดาว">${starSvg(isFav('template', t.id))}</button>`);
    c.onclick = async e => {
      if (e.target.closest('.fav')) { toggleFav('template', t.id).then(() => panelTemplates(box)); return; }
      editor.replace(designFromTemplate(t, S.news, S.settings, S.me, d));
      markDirty(); panelTemplates(box);
      toast(`เปลี่ยนเป็น “${t.name}” แล้ว — กด ↶ ย้อนกลับได้ถ้าไม่ชอบ`);
    };
    g.appendChild(c);
  });
}
async function toggleFav(kind, key) {
  const on = !isFav(kind, key);
  S.favs = S.favs.filter(f => !(f.kind === kind && f.key === key));
  if (on) S.favs.push({ kind, key });
  try { await api.setFavorite({ kind, key, on }); } catch (e) { toast(e.message, 'err'); }
}

// ---------- แผง: ส่งออก ----------
function panelExport(box) {
  box.innerHTML = `<h3>ส่งออก</h3>
  <div class="form">
    <label>หน้าที่ส่งออก<select id="exWhich">${S.news.designs.map((d, i) => `<option value="${i}" ${i === S.di ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}<option value="all">ทุกหน้า</option></select></label>
    <label>ชนิดไฟล์<select id="exFmt"><option value="jpg" selected>JPEG (.jpg) — โพสต์ Facebook / เว็บไซต์</option><option value="png">PNG (.png) — คมชัดสูงสุด ไฟล์ใหญ่</option><option value="pdf">PDF (สำหรับพิมพ์)</option></select></label>
    <label>ความละเอียด<select id="exQ"><option value="std">มาตรฐาน (โพสต์ออนไลน์)</option><option value="hi">สูง (พิมพ์ A4 300 dpi)</option></select></label>
    ${DEMO ? '' : '<label class="ck"><input type="checkbox" id="exDrive" checked> บันทึกสำเนาลง Google Drive</label>'}
  </div>
  <button class="btn primary wide" id="btnExport">ส่งออก</button>
  <div id="exOut" class="exout"></div>
  <hr>
  <h3>ข้อความโพสต์ Facebook</h3>
  <textarea id="fbTxt" rows="6">${esc(S.news.texts.fb || '')}</textarea>
  <div class="row2"><button class="btn" id="btnFb">คัดลอก</button></div>`;
  $('#fbTxt').oninput = e => { S.news.texts.fb = e.target.value; markDirty(); };
  $('#btnFb').onclick = () => copyText($('#fbTxt').value);
  $('#btnExport').onclick = async e => {
    const b = e.currentTarget; b.disabled = true; b.textContent = 'กำลังสร้างไฟล์…';
    const which = $('#exWhich').value, fmt = $('#exFmt').value, hi = $('#exQ').value === 'hi';
    const list = which === 'all' ? S.news.designs : [S.news.designs[+which]];
    const out = $('#exOut'); out.innerHTML = '';
    try {
      if (editor.editing) editor.endEdit();
      for (const d of list) {
        const r = await exportDesign(d, fmt, hi);
        const name = `${safeName(S.news.title)}-${safeName(d.name)}.${fmt}`;
        const item = document.createElement('div');
        item.className = 'exitem';
        item.innerHTML = `${fmt === 'pdf' ? '<div class="pdfic">PDF</div>' : `<img src="${r.preview}" alt="">`}<div><b>${esc(name)}</b><span class="muted small">${r.w}×${r.h} px</span><div class="row2"><button class="btn sm primary" data-a="dl">ดาวน์โหลด</button>${navigator.canShare ? '<button class="btn sm" data-a="sh">แชร์</button>' : ''}</div></div>`;
        item.querySelector('[data-a="dl"]').onclick = () => downloadDataURL(r.dataUrl, name);
        const sh = item.querySelector('[data-a="sh"]');
        if (sh) sh.onclick = async () => { try { const f = await dataURLtoFile(r.dataUrl, name); if (navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: S.news.texts.fb || '' }); else toast('อุปกรณ์นี้แชร์ไฟล์ไม่ได้', 'err'); } catch (err) { /* ผู้ใช้ยกเลิก */ } };
        out.appendChild(item);
        if (!DEMO && $('#exDrive')?.checked) api.saveExport({ newsId: S.news.id, name, dataUrl: r.dataUrl }).catch(err => toast('บันทึกลง Drive ไม่สำเร็จ: ' + err.message, 'err'));
      }
      toast('สร้างไฟล์เสร็จแล้ว');
    } catch (err) { console.error(err); toast('ส่งออกไม่สำเร็จ: ' + err.message, 'err'); }
    b.disabled = false; b.textContent = 'ส่งออก';
  };
}

async function exportDesign(design, fmt, hi) {
  const ids = new Set();
  design.elements.forEach(e => e.img?.id && ids.add(e.img.id)); design.bg?.imgId && ids.add(design.bg.imgId);
  await Promise.all([...ids].map(id => api.getImage(id).catch(() => null)));
  await ensureFonts(fontsInDesign(design));
  const host = document.createElement('div');
  host.className = 'exhost';
  const page = renderDesign(design, { edit: false, getImg: id => api.peekImage(id) });
  host.appendChild(page); document.body.appendChild(host);
  try {
    await document.fonts.ready;
    fitTexts(page, design);
    const target = design.kind === 'cover' ? (hi ? 2000 : 1500) : (hi ? 2480 : 1500);
    let scale = target / design.w;
    const small = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 900;
    if (small) scale = Math.min(scale, design.kind === 'cover' ? 1.34 : 1.6);
    const ms = window.modernScreenshot;
    const opts = { scale, width: design.w, height: design.h, backgroundColor: '#ffffff', quality: 0.92 };
    const w = Math.round(design.w * scale), h = Math.round(design.h * scale);
    if (fmt === 'png') { const d = await ms.domToPng(page, opts); return { dataUrl: d, preview: d, w, h }; }
    const jpg = await ms.domToJpeg(page, opts);
    if (fmt === 'jpg') return { dataUrl: jpg, preview: jpg, w, h };
    const { jsPDF } = window.jspdf;
    // หน้าแนวตั้งกว้าง 210 มม. (A4 พอดีถ้าสัดส่วนตรง) ภาพปกใช้ขนาดพิกเซล
    let pdf;
    if (design.kind !== 'cover') {
      const hmm = Math.round(210 * design.h / design.w * 10) / 10;
      pdf = new jsPDF({ unit: 'mm', format: Math.abs(hmm - 297) < 1 ? 'a4' : [210, hmm], orientation: 'portrait' });
      pdf.addImage(jpg, 'JPEG', 0, 0, 210, Math.abs(hmm - 297) < 1 ? 297 : hmm);
    } else {
      pdf = new jsPDF({ unit: 'px', format: [design.w, design.h], orientation: 'landscape', hotfixes: ['px_scaling'] });
      pdf.addImage(jpg, 'JPEG', 0, 0, design.w, design.h);
    }
    return { dataUrl: pdf.output('datauristring'), preview: jpg, w, h };
  } finally { host.remove(); }
}

// ---------- แผงคุณสมบัติ ----------
const SWATCH = ['#1b1d21', '#ffffff', '#f26b1d', '#c4500c', '#2b2f36', '#2f6bff', '#5b2387', '#b3261e', '#d8a93b', '#6b6b6b'];
const isHex = c => /^#[0-9a-f]{6}$/i.test(c || '');
function colorRow(key, val, allowNone) {
  return `<div class="sw">${allowNone ? `<button class="swb none ${!val ? 'on' : ''}" data-c="${key}" data-v="" aria-label="ไม่มีสี">∅</button>` : ''}${SWATCH.map(c => `<button class="swb ${val === c ? 'on' : ''}" style="background:${c}" data-c="${key}" data-v="${c}" aria-label="${c}"></button>`).join('')}<input type="color" data-ci="${key}" value="${isHex(val) ? val : '#000000'}" aria-label="เลือกสีเอง"></div>`;
}
function alignBtns(multi) {
  const A = [['left', 'ชิดซ้าย', '⇤'], ['center', 'กึ่งกลางแนวนอน', '↔'], ['right', 'ชิดขวา', '⇥'], ['top', 'ชิดบน', '⤒'], ['middle', 'กึ่งกลางแนวตั้ง', '↕'], ['bottom', 'ชิดล่าง', '⤓']];
  return `<div class="btns aln">${A.map(([k, t, i]) => `<button class="btn sm" data-r="${k}" title="${t}" aria-label="${t}">${i}</button>`).join('')}${multi ? '<button class="btn sm" data-r="dh" title="กระจายระยะแนวนอนเท่ากัน">⇹ กระจาย</button><button class="btn sm" data-r="dv" title="กระจายระยะแนวตั้งเท่ากัน">⇳ กระจาย</button>' : ''}</div>`;
}
function multiProps(box) {
  const els = editor.selected(), grp = editor.isGroup(), locked = els.every(e => e.lock);
  const anyText = els.some(e => e.type === 'text');
  box.innerHTML = `<h3>เลือก ${els.length} ชิ้น${grp ? ' <span class="tag">กลุ่ม</span>' : ''}</h3>
    <p class="muted small">ลากชิ้นใดก็ได้เพื่อย้ายทั้งหมด · ${innerWidth < 1000 ? 'แตะชิ้นอื่นเพื่อเพิ่ม/เอาออก' : 'Shift+คลิกเพื่อเพิ่ม/เอาออก'}</p>
    <div class="pgrp"><span class="lbl">${grp ? 'จัดตำแหน่งกลุ่มบนหน้า' : 'จัดแนวระหว่างชิ้น'}</span>${alignBtns(!grp)}</div>
    <div class="pgrp btns">${grp ? '<button class="btn sm" data-r="ungroup">แยกกลุ่ม</button>' : '<button class="btn sm primary" data-r="group">จัดกลุ่ม</button>'}<button class="btn sm" data-r="lock">${locked ? '🔓 ปลดล็อก' : '🔒 ล็อก'}</button></div>
    ${anyText ? `<div class="pgrp"><span class="lbl">สีตัวอักษร (ทุกชิ้นที่เป็นข้อความ)</span>${colorRow('color', '')}</div>` : ''}
    <div class="pgrp"><span class="lbl">ลำดับชั้น</span><div class="btns"><button class="btn sm" data-o="front">หน้าสุด</button><button class="btn sm" data-o="up">ขึ้น</button><button class="btn sm" data-o="down">ลง</button><button class="btn sm" data-o="back">หลังสุด</button></div></div>
    <div class="pgrp btns"><button class="btn sm" data-r="copy">คัดลอก</button><button class="btn sm" data-r="dup">ทำซ้ำ</button><button class="btn sm danger" data-r="del">ลบ ${els.length} ชิ้น</button></div>
    <div class="pgrp"><button class="btn sm" id="pDesel">ยกเลิกการเลือก</button></div>`;
  box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => editor.run(b.dataset.r));
  box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => editor.order(b.dataset.o));
  const setColor = v => editor.update(e => { if (e.type === 'text') { e.s = e.s || {}; e.s.color = v; } });
  box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => setColor(b.dataset.v));
  box.querySelectorAll('[data-ci]').forEach(i => i.onchange = () => setColor(i.value));
  box.querySelector('#pDesel').onclick = () => { editor.select(null); editor.setMultiMode(false); };
}
function drawProps(el) {
  const box = $('#props');
  document.body.classList.toggle('has-sel', !!el);
  if (!S.news) return;
  if (!el) return pageProps(box);
  if (editor.count > 1) return multiProps(box);
  const s = el.s || {};
  const common = `
    <div class="pgrp"><span class="lbl">จัดตำแหน่งบนหน้า</span>${alignBtns(false)}</div>
    <div class="pgrp"><span class="lbl">ลำดับชั้น</span><div class="btns"><button class="btn sm" data-o="front">หน้าสุด</button><button class="btn sm" data-o="up">ขึ้น</button><button class="btn sm" data-o="down">ลง</button><button class="btn sm" data-o="back">หลังสุด</button></div></div>
    <div class="pgrp btns"><button class="btn sm" data-r="copy" title="Ctrl+C">คัดลอก</button><button class="btn sm" data-r="paste" title="Ctrl+V">วาง</button><button class="btn sm" data-r="dup" title="Ctrl+D">ทำซ้ำ</button><button class="btn sm" data-r="lock" title="Ctrl+L">${el.lock ? '🔓 ปลดล็อก' : '🔒 ล็อก'}</button>${el.g ? '<button class="btn sm" data-r="ungroup">แยกกลุ่ม</button>' : ''}<button class="btn sm danger" data-r="del" title="Delete">ลบ</button></div>`;
  let h = '';
  if (el.type === 'text') {
    h = `<h3>ข้อความ${el.bind ? ` <span class="tag">${esc(BIND_LABEL[el.bind] || el.bind)}</span>` : ''}</h3>
    <div class="pgrp"><span class="lbl">ฟอนต์</span><button class="fontbtn" id="pFont" style="font-family:'${esc(s.font || 'Sarabun')}'">${esc(s.font || 'Sarabun')} ${isFav('font', s.font) ? starSvg(true) : ''}</button></div>
    <div class="pgrp two"><label>ขนาด<span class="sizer"><button class="btn sm" id="pSm" aria-label="เล็กลง">A−</button><input type="number" min="8" max="400" id="pSize" value="${s.size || 28}"><button class="btn sm" id="pLg" aria-label="ใหญ่ขึ้น">A+</button></span></label><label>ระยะบรรทัด<input type="number" step="0.05" min="0.8" max="3" data-n="lh" value="${s.lh || 1.4}"></label></div>
    <p class="muted small" id="pShown"></p>
    <div class="pgrp btns"><button class="btn sm ${s.weight >= 600 ? 'on' : ''}" id="pB"><b>หนา</b></button><button class="btn sm ${s.italic ? 'on' : ''}" id="pI"><i>เอียง</i></button>${['left', 'center', 'right', 'justify'].map(a => `<button class="btn sm ${(s.align || 'left') === a ? 'on' : ''}" data-al="${a}">${{ left: 'ชิดซ้าย', center: 'กลาง', right: 'ชิดขวา', justify: 'เต็มบรรทัด' }[a]}</button>`).join('')}</div>
    <div class="pgrp"><span class="lbl">สีตัวอักษร</span>${colorRow('color', s.color)}</div>
    <div class="pgrp"><span class="lbl">พื้นหลังข้อความ</span>${colorRow('bg', s.bg, true)}</div>
    <label class="ck"><input type="checkbox" id="pFit" ${s.autoFit ? 'checked' : ''}> ย่อให้พอดีกรอบอัตโนมัติ</label>
    <label class="ck"><input type="checkbox" id="pSh" ${s.shadow ? 'checked' : ''}> เงาตัวอักษร</label>
    <div class="pgrp btns"><button class="btn sm" id="pEdit">แก้ข้อความ</button>${el.bind ? '<button class="btn sm" id="pRebind">ดึงจากข้อมูลข่าว</button>' : ''}</div>`;
  } else if (el.type === 'image') {
    h = `<h3>ช่องรูป${el.bind ? ` <span class="tag">${esc(BIND_LABEL[el.bind] || el.bind)}</span>` : ''}</h3>
    ${el.img ? `<div class="pgrp"><button class="btn sm ${editor.crop ? 'on' : ''}" id="pCrop">${editor.crop ? 'เสร็จการครอป' : 'ครอป / เลื่อนรูป'}</button></div>
    <div class="pgrp"><span class="lbl">ซูม ${Math.round((el.img.z || 1) * 100)}%</span><input type="range" min="1" max="5" step="0.02" id="pZoom" value="${el.img.z || 1}"></div>
    <div class="pgrp btns"><button class="btn sm" id="pReset">พอดีช่อง</button><button class="btn sm" id="pClear">เอารูปออก</button><button class="btn sm" id="pChange">เปลี่ยนรูป</button></div>`
    : `<p class="muted small">ลากรูปจากแผง “รูปภาพ” มาวาง หรือแตะรูปในแผงนั้น</p><div class="pgrp"><button class="btn sm" id="pChange">เลือกรูป</button></div>`}
    <div class="pgrp"><span class="lbl">มุมโค้ง</span><input type="range" min="0" max="${Math.round(Math.min(el.w, el.h) / 2)}" id="pRad" value="${Math.min(s.radius || 0, Math.round(Math.min(el.w, el.h) / 2))}"></div>`;
  } else {
    h = `<h3>รูปทรง</h3>
    <div class="pgrp"><span class="lbl">สี</span>${colorRow('fill', s.grad ? '' : s.fill)}</div>
    ${s.grad ? '<p class="muted small">ใช้สีไล่ระดับอยู่ เลือกสีด้านบนเพื่อเปลี่ยนเป็นสีเดียว</p>' : ''}
    <div class="pgrp"><span class="lbl">มุมโค้ง</span><input type="range" min="0" max="${Math.round(Math.min(el.w, el.h) / 2)}" id="pRad" value="${Math.min(s.radius || 0, Math.round(Math.min(el.w, el.h) / 2))}"></div>`;
  }
  h += `<div class="pgrp"><span class="lbl">ความทึบ</span><input type="range" min="0.1" max="1" step="0.05" id="pOp" value="${s.opacity ?? 1}"></div>
  <div class="pgrp four"><label>X<input type="number" data-g="x" value="${el.x}"></label><label>Y<input type="number" data-g="y" value="${el.y}"></label><label>กว้าง<input type="number" data-g="w" value="${el.w}"></label><label>สูง<input type="number" data-g="h" value="${el.h}"></label></div>
  <div class="pgrp"><label>หมุน (องศา)<input type="number" data-g="rot" value="${el.rot || 0}"></label></div>` + common;
  box.innerHTML = h;
  const up = fn => editor.update(e => { e.s = e.s || {}; fn(e); });
  box.querySelectorAll('[data-n]').forEach(i => i.onchange = () => up(e => { e.s[i.dataset.n] = +i.value; }));
  box.querySelectorAll('[data-g]').forEach(i => i.onchange = () => editor.update(e => { e[i.dataset.g] = +i.value; }));
  box.querySelectorAll('[data-c]').forEach(b => b.onclick = () => up(e => { e.s[b.dataset.c] = b.dataset.v; if (b.dataset.c === 'fill') delete e.s.grad; }));
  box.querySelectorAll('[data-ci]').forEach(i => i.onchange = () => up(e => { e.s[i.dataset.ci] = i.value; if (i.dataset.ci === 'fill') delete e.s.grad; }));
  box.querySelectorAll('[data-al]').forEach(b => b.onclick = () => up(e => { e.s.align = b.dataset.al; }));
  box.querySelectorAll('[data-o]').forEach(b => b.onclick = () => editor.order(b.dataset.o));
  const on = (id, fn) => { const n = box.querySelector('#' + id); if (n) n.onclick = fn; };
  on('pB', () => up(e => { e.s.weight = (e.s.weight || 400) >= 600 ? 400 : 700; }));
  on('pI', () => up(e => { e.s.italic = !e.s.italic; }));
  box.querySelectorAll('[data-r]').forEach(b => b.onclick = () => editor.run(b.dataset.r));
  on('pEdit', () => { if (innerWidth < 1000) setPanel('canvas'); editor.startEdit(el.id); });
  on('pRebind', () => editor.update(e => { e.text = fillBindings({ elements: [clone(e)] }, S.news, S.settings, S.me).elements[0].text; }));
  on('pFont', () => fontPicker(s.font, f => up(e => { e.s.font = f; })));
  on('pCrop', () => editor.setCrop(!editor.crop));
  on('pReset', () => editor.update(e => { e.img.ox = 0; e.img.oy = 0; e.img.z = 1; }));
  on('pClear', () => editor.update(e => { e.img = null; }));
  on('pChange', () => setPanel('photos'));
  const fit = box.querySelector('#pFit'); if (fit) fit.onchange = () => { up(e => { e.s.autoFit = fit.checked; }); if (!fit.checked && editor.growText()) editor.amend(); };
  // ขนาดตัวอักษร: ตั้งเองแล้วปิดการย่ออัตโนมัติ และยืดกรอบให้พอดีข้อความ
  const setSize = v => {
    v = Math.max(8, Math.min(400, Math.round(v) || 28));
    const wasFit = editor.el()?.s?.autoFit;
    up(e => { e.s.size = v; e.s.autoFit = false; });
    if (editor.growText()) editor.amend();
    if (wasFit) toast('ปิด “ย่อให้พอดีกรอบอัตโนมัติ” ให้แล้ว ตัวอักษรจึงขยายตามตัวเลข');
  };
  const si = box.querySelector('#pSize'); if (si) si.onchange = () => setSize(+si.value);
  const step = v => Math.max(1, Math.round(v * 0.08));
  on('pSm', () => { const v = editor.el().s.size || 28; setSize(v - step(v)); });
  on('pLg', () => { const v = editor.el().s.size || 28; setSize(v + step(v)); });
  const shown = box.querySelector('#pShown');
  if (shown && s.autoFit) requestAnimationFrame(() => { const v = editor.shownSize(el.id); if (v && v < (s.size || 28)) shown.textContent = `ย่ออัตโนมัติอยู่ แสดงจริง ${v} จากที่ตั้งไว้ ${s.size || 28} — กด A+ หรือพิมพ์ขนาดเพื่อขยาย`; });
  const sh = box.querySelector('#pSh'); if (sh) sh.onchange = () => up(e => { e.s.shadow = sh.checked; });
  const z = box.querySelector('#pZoom'); if (z) { z.oninput = () => { const e = editor.el(); e.img.z = +z.value; clampPan(e); editor.liveImg(e); }; z.onchange = () => editor.commit(); }
  const rad = box.querySelector('#pRad'); if (rad) rad.onchange = () => up(e => { e.s.radius = +rad.value; });
  const op = box.querySelector('#pOp'); if (op) op.onchange = () => up(e => { e.s.opacity = +op.value === 1 ? undefined : +op.value; });
}

function pageProps(box) {
  const d = curDesign(); if (!d) return;
  const bg = d.bg || {};
  box.innerHTML = `<h3>หน้า: ${esc(d.name)}</h3>
  <p class="muted small">${d.w}×${d.h} · ${esc(tplById(d.templateId)?.name || 'ออกแบบเอง')}</p>
  <div class="pgrp"><span class="lbl">สีพื้นหลัง</span>${colorRow('bgc', bg.grad ? '' : bg.color)}</div>
  <div class="pgrp"><span class="lbl">ภาพพื้นหลัง</span><label class="upl sm"><input type="file" id="bgIn" accept="image/*"><span>${bg.imgId ? 'เปลี่ยนภาพพื้นหลัง' : 'อัปโหลดภาพพื้นหลัง'}</span></label>${bg.imgId ? '<button class="btn sm" id="bgDel">เอาภาพพื้นหลังออก</button>' : ''}</div>
  <div class="pgrp btns"><button class="btn sm" id="pgFill">ดึงข้อความจากข้อมูลข่าว</button><button class="btn sm" id="pgTpl">เปลี่ยนเทมเพลต</button></div>
  ${canEditAll() ? '<div class="pgrp"><button class="btn sm primary" id="pgSaveTpl">บันทึกหน้านี้เป็นเทมเพลตใหม่</button></div>' : ''}
  <p class="muted small">แตะองค์ประกอบบนหน้าเพื่อแก้ แตะซ้ำที่ข้อความเพื่อพิมพ์ ใช้แป้น ← ↑ → ↓ ขยับ Delete ลบ Ctrl+Z ย้อนกลับ</p>`;
  box.querySelectorAll('[data-c="bgc"]').forEach(b => b.onclick = () => editor.updatePage(p => { p.bg = { ...p.bg, color: b.dataset.v }; delete p.bg.grad; }));
  box.querySelectorAll('[data-ci="bgc"]').forEach(i => i.onchange = () => editor.updatePage(p => { p.bg = { ...p.bg, color: i.value }; delete p.bg.grad; }));
  $('#bgIn').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const c = await compressImage(f, 2600, 0.88); const r = await api.uploadImage({ newsId: S.news.id, name: f.name, dataUrl: c.dataUrl, kind: 'bg' }); editor.updatePage(p => { p.bg = { ...p.bg, imgId: r.id }; }); }
    catch (err) { toast(err.message, 'err'); }
  };
  const bd = $('#bgDel'); if (bd) bd.onclick = () => editor.updatePage(p => { delete p.bg.imgId; });
  $('#pgFill').onclick = () => { fillBindings(curDesign(), S.news, S.settings, S.me); editor.commit(); };
  $('#pgTpl').onclick = () => setPanel('tpl');
  const st = $('#pgSaveTpl'); if (st) st.onclick = () => saveAsTemplate(curDesign());
}

async function saveAsTemplate(design) {
  const name = await promptBox('ชื่อเทมเพลตใหม่', (tplById(design.templateId)?.name || design.name) + ' (ปรับแต่ง)');
  if (!name) return;
  const d = clone(design);
  d.elements.forEach(e => { if (e.type === 'image' && !e.deco && !e.src && e.bind !== 'logo' && e.bind !== 'exec') e.img = null; if (e.type === 'text' && e.bind) e.text = null; });
  delete d.id; delete d.templateId; delete d.name;
  const t = { id: uid('t'), name, kind: design.kind, design: d };
  try { await api.saveTemplate(t); S.custom.push(t); toast('บันทึกเทมเพลตแล้ว'); } catch (e) { toast(e.message, 'err'); }
}

// ---------- ตัวเลือกฟอนต์ ----------
function fontPicker(current, onPick) {
  const wrap = document.createElement('div');
  wrap.className = 'fpick';
  const cats = ['ทั้งหมด', 'ติดดาว', 'ทางการ', 'หัวเรื่อง', 'ลายมือ', 'มีหัว', 'ไม่มีหัว', 'อัปโหลด'];
  let cat = 'ทั้งหมด';
  const sample = (editor.el()?.text || '').replace(/\s+/g, ' ').slice(0, 28) || 'ข่าวประชาสัมพันธ์ ๒๕๖๙';
  wrap.innerHTML = `<input type="text" class="inp" id="fpQ" placeholder="ค้นหาชื่อฟอนต์"><div class="chips" id="fpC">${cats.map(c => `<button class="chip ${c === cat ? 'on' : ''}">${c}</button>`).join('')}</div><ul class="fplist" id="fpL"></ul>`;
  const draw = () => {
    const q = wrap.querySelector('#fpQ').value.trim().toLowerCase();
    const L = allFonts().filter(f => (!q || f.family.toLowerCase().includes(q)) && (cat === 'ทั้งหมด' || (cat === 'ติดดาว' ? isFav('font', f.family) : cat === 'มีหัว' ? f.loop : cat === 'ไม่มีหัว' ? !f.loop : f.cat === cat)))
      .sort((a, b) => isFav('font', b.family) - isFav('font', a.family));
    L.forEach(f => loadGoogleFont(f.family));
    wrap.querySelector('#fpL').innerHTML = L.map(f => `<li class="${f.family === current ? 'cur' : ''}"><button class="fv" data-f="${esc(f.family)}"><span class="pv" style="font-family:'${esc(f.family)}'">${esc(sample)}</span><small>${esc(f.family)} · ${f.cat} · ${f.loop ? 'มีหัว' : 'ไม่มีหัว'}</small></button><button class="fs" data-s="${esc(f.family)}" aria-label="ติดดาว ${esc(f.family)}">${starSvg(isFav('font', f.family))}</button></li>`).join('') || '<li class="muted">ไม่พบฟอนต์</li>';
  };
  wrap.querySelector('#fpQ').oninput = draw;
  wrap.querySelector('#fpC').onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.textContent; wrap.querySelectorAll('#fpC .chip').forEach(c => c.classList.toggle('on', c === b)); draw(); };
  let done;
  wrap.querySelector('#fpL').onclick = e => {
    const s = e.target.closest('.fs');
    if (s) { toggleFav('font', s.dataset.s).then(draw); return; }
    const f = e.target.closest('.fv');
    if (f) { onPick(f.dataset.f); done && done(); }
  };
  draw();
  const p = modal({ title: 'เลือกฟอนต์', body: wrap, actions: [{ label: 'ปิด', value: null }] });
  done = () => { const w = document.querySelector('.modal-wrap'); w && w.click(); };
  return p;
}

// ================= เทมเพลตและกฎ =================
function showTemplates() {
  show('vTpl');
  const box = $('#tplView');
  box.innerHTML = `
  <div class="sec"><div class="sech"><h2>เทมเพลต</h2><p class="muted">ติดดาวเทมเพลตที่ใช้บ่อย ตั้งค่าเริ่มต้น สร้างเทมเพลตใหม่จากภาพพื้นหลัง หรือจากหน้า “จัดหน้า” → “บันทึกหน้านี้เป็นเทมเพลตใหม่”</p>
    ${canEditAll() ? '<label class="upl sm"><input type="file" id="tplBgIn" accept="image/png,image/jpeg"><span>+ สร้างเทมเพลตจากภาพพื้นหลัง</span></label><p class="muted small">ภาพปก: ใช้ PNG ที่ส่วนบนโปร่งใส รูปข่าวจะอยู่ใต้กรอบ · หน้าข่าว: ใช้ภาพพื้นหลังแนวตั้ง เช่น A4 หรือ 2:3</p>' : ''}</div><div class="tgrid big" id="tplAll"></div></div>
  <div class="sec"><div class="sech"><h2>กฎเลือกเทมเพลตตามช่วงเวลา</h2><p class="muted">เมื่อสร้างข่าวใหม่ ระบบเลือกเทมเพลตจากวันที่ของข่าว ลำดับ: กฎครั้งเดียว → กฎทุกปี → ค่าเริ่มต้น</p></div>
    <div class="scroll"><table class="rules"><thead><tr><th>ชื่อกฎ</th><th>ช่วงเวลา</th><th>เทมเพลต</th><th></th></tr></thead><tbody id="ruleRows"></tbody></table></div>
    ${canEditAll() ? `<div class="ruleform">
      <input class="inp" id="rName" placeholder="ชื่อกฎ เช่น วันแม่">
      <select class="inp" id="rTpl">${templates().map(t => `<option value="${esc(t.id)}">${esc(t.name)}</option>`).join('')}</select>
      <select class="inp" id="rType"><option value="yearly">ทุกปี</option><option value="once">ครั้งเดียว</option></select>
      <label>ตั้งแต่<input class="inp" type="date" id="rFrom"></label><label>ถึง<input class="inp" type="date" id="rTo"></label>
      <button class="btn primary" id="rAdd">เพิ่มกฎ</button></div>` : ''}
    <div class="ruletest"><label>ลองวันที่ <input type="date" class="inp" id="rTest" value="${todayISO()}"></label><span id="rTestOut"></span></div>
  </div>`;
  const tb = $('#tplBgIn'); if (tb) tb.onchange = e => { const f = e.target.files[0]; if (f) templateFromImage(f); };
  if (!loadTplImages(showTemplates)) return;
  const all = $('#tplAll');
  sortedTemplates().forEach(t => {
    const c = document.createElement('div');
    c.className = 'tcard';
    c.appendChild(thumbOf(t.design, t.kind === 'cover' ? 210 : 150));
    const isDef = t.id === (t.kind === 'cover' ? S.settings.defaultCover : S.settings.defaultPage);
    c.insertAdjacentHTML('beforeend', `<span>${esc(t.name)}</span><small class="muted">${t.kind === 'cover' ? 'ภาพปก' : 'หน้าข่าว'}${t.builtin ? ' · ตั้งต้น' : ''}${isDef ? ' · <b>ค่าเริ่มต้น</b>' : ''}</small>
    <button class="fav" aria-label="ติดดาว">${starSvg(isFav('template', t.id))}</button>
    ${canEditAll() ? `<div class="tact">${isDef ? '' : '<button class="btn sm" data-a="def">ตั้งเป็นค่าเริ่มต้น</button>'}<button class="btn sm" data-a="ren">${t.builtin ? 'คัดลอก' : 'เปลี่ยนชื่อ'}</button>${t.builtin ? '' : '<button class="btn sm danger" data-a="del">ลบ</button>'}</div>` : ''}`);
    c.onclick = async e => {
      if (e.target.closest('.fav')) { await toggleFav('template', t.id); return showTemplates(); }
      const a = e.target.closest('[data-a]')?.dataset.a;
      if (a === 'def') { S.settings[t.kind === 'cover' ? 'defaultCover' : 'defaultPage'] = t.id; await saveSettings(); showTemplates(); }
      if (a === 'ren') {
        const name = await promptBox(t.builtin ? 'ชื่อสำเนาเทมเพลต' : 'ชื่อใหม่', t.builtin ? t.name + ' (สำเนา)' : t.name); if (!name) return;
        const nt = t.builtin ? { ...clone(t), id: uid('t'), builtin: false, name } : { ...t, name };
        try { await api.saveTemplate(nt); if (t.builtin) S.custom.push(nt); else Object.assign(t, nt); showTemplates(); } catch (err) { toast(err.message, 'err'); }
      }
      if (a === 'del') {
        if (S.rules.some(r => r.templateId === t.id)) return toast('มีกฎที่ใช้เทมเพลตนี้อยู่ ลบกฎก่อน', 'err');
        if (!await confirmBox(`ลบเทมเพลต “${t.name}”? ข่าวที่ใช้ไปแล้วไม่ได้รับผลกระทบ`, 'ลบ')) return;
        try { await api.deleteTemplate(t.id); S.custom = S.custom.filter(x => x.id !== t.id); showTemplates(); } catch (err) { toast(err.message, 'err'); }
      }
    };
    all.appendChild(c);
  });
  drawRules();
  const add = $('#rAdd');
  if (add) add.onclick = async () => {
    const f = $('#rFrom').value, to = $('#rTo').value, type = $('#rType').value;
    if (!f || !to) return toast('เลือกวันที่เริ่มและสิ้นสุด', 'err');
    const r = { id: uid('r'), name: $('#rName').value.trim() || tplById($('#rTpl').value).name, templateId: $('#rTpl').value, type, from: type === 'yearly' ? f.slice(5) : f, to: type === 'yearly' ? to.slice(5) : to };
    S.rules.push(r);
    try { await api.saveRules(S.rules); drawRules(); $('#rName').value = ''; } catch (e) { S.rules.pop(); toast(e.message, 'err'); }
  };
  $('#rTest').onchange = drawRules;
}
// โหลดภาพพื้นหลัง/กรอบของเทมเพลตที่เก็บใน Drive ก่อนวาดภาพย่อ; คืน false ถ้ายังโหลดไม่ครบ
let tplLoading = false;
function loadTplImages(again) {
  const ids = new Set();
  S.custom.forEach(t => { t.design.bg?.imgId && ids.add(t.design.bg.imgId); t.design.elements.forEach(e => e.deco && e.img?.id && ids.add(e.img.id)); });
  const miss = [...ids].filter(id => !api.peekImage(id));
  if (!miss.length) return true;
  if (!tplLoading) {
    tplLoading = true;
    Promise.all(miss.map(id => api.getImage(id).catch(() => null))).then(() => { tplLoading = false; if (location.hash === '#templates') again(); });
  }
  return true;
}

async function hasAlpha(dataUrl) {
  const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = dataUrl; });
  const c = document.createElement('canvas'); c.width = 200; c.height = Math.round(200 * img.height / img.width);
  const g = c.getContext('2d'); g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  let t = 0; for (let i = 3; i < d.length; i += 4) if (d[i] < 200) t++;
  return { alpha: t > d.length / 4 * 0.05, w: img.width, h: img.height };
}

// สร้างเทมเพลตจากภาพพื้นหลังที่อัปโหลด
async function templateFromImage(file) {
  try {
    const isPng = file.type === 'image/png';
    const dataUrl = isPng ? await pngResize(file, 2400) : (await compressImage(file, 2400, 0.9)).dataUrl;
    const info = await hasAlpha(dataUrl);
    const land = info.w > info.h;
    const wrap = document.createElement('div');
    wrap.className = 'form';
    wrap.innerHTML = `<label>ชื่อเทมเพลต<input class="inp" id="ntName" value="${esc(file.name.replace(/\.[^.]+$/, ''))}"></label>
      <label>ใช้เป็น<select class="inp" id="ntKind"><option value="cover" ${land ? 'selected' : ''}>ภาพปกข่าว (แนวนอน)</option><option value="page" ${land ? '' : 'selected'}>หน้าข่าว / โปสเตอร์ (แนวตั้ง)</option></select></label>
      <p class="muted small">ภาพ ${info.w}×${info.h} px ${info.alpha ? '· มีส่วนโปร่งใส ระบบจะวางรูปข่าวไว้ใต้ภาพนี้' : '· ไม่มีส่วนโปร่งใส ใช้เป็นพื้นหลัง'}</p>`;
    const ok = await modal({ title: 'สร้างเทมเพลตจากภาพ', body: wrap, actions: [{ label: 'ยกเลิก', value: null }, { label: 'สร้าง', primary: true, get: w => ({ name: w.querySelector('#ntName').value.trim(), kind: w.querySelector('#ntKind').value }) }] });
    if (!ok) return;
    toast('กำลังอัปโหลดภาพ…');
    const r = await api.uploadImage({ newsId: null, name: file.name, dataUrl, kind: 'tpl' });
    const W = ok.kind === 'cover' ? 2000 : 1240, H = Math.round(W * info.h / info.w);
    const P = (x, y, w, h) => [Math.round(x * W), Math.round(y * H), Math.round(w * W), Math.round(h * H)];
    const T = (id, b, box, s) => ({ id, type: 'text', bind: b, x: box[0], y: box[1], w: box[2], h: box[3], s: { font: 'Sarabun', autoFit: true, lh: 1.4, ...s }, text: null });
    const I = (id, box, s = {}, ph = 'ใส่รูป') => ({ id, type: 'image', x: box[0], y: box[1], w: box[2], h: box[3], s, img: null, ph });
    const els = [];
    const design = { w: W, h: H, bg: { color: '#ffffff' }, elements: els };
    if (info.alpha) {
      els.push(I(uid('e'), P(0, 0, 1, 1), {}, 'รูปเด่นของข่าว'));
      els.push({ id: uid('e'), type: 'image', x: 0, y: 0, w: W, h: H, deco: true, lock: true, s: {}, img: { id: r.id, w: info.w, h: info.h, ox: 0, oy: 0, z: 1 } });
    } else design.bg.imgId = r.id;
    if (ok.kind === 'cover') {
      els.push(T(uid('e'), 'headline', P(.05, .70, .9, .11), { font: 'Kanit', size: Math.round(W / 24), weight: 600, color: '#ffffff', align: 'center', shadow: true, lh: 1.2 }));
      els.push(T(uid('e'), 'subhead', P(.06, .815, .88, .11), { size: Math.round(W / 46), weight: 700, color: '#ffffff', align: 'center', lh: 1.35 }));
    } else {
      els.push(T(uid('e'), 'headline', P(.09, .26, .82, .08), { font: 'Kanit', size: Math.round(W / 23), weight: 700, color: '#1b1d21', align: 'center', lh: 1.25 }));
      els.push(T(uid('e'), 'date', P(.3, .35, .4, .03), { size: Math.round(W / 48), weight: 700, color: '#ffffff', bg: '#2b2f36', radius: 26, align: 'center', valign: 'center' }));
      if (!info.alpha) {
        els.push(I(uid('e'), P(.09, .395, .82, .27), { radius: 16 }, 'รูปหลัก'));
        [0, 1, 2].forEach(i => els.push(I(uid('e'), P(.09 + i * .28, .675, .26, .12), { radius: 12 })));
      }
      els.push(T(uid('e'), 'short', P(.09, .805, .82, .1), { size: Math.round(W / 48), color: '#2b2f36', lh: 1.5 }));
    }
    const t = { id: uid('t'), name: ok.name || 'เทมเพลตใหม่', kind: ok.kind, design };
    await api.saveTemplate(t); S.custom.push(t);
    toast('สร้างเทมเพลตแล้ว เปิดข่าวแล้วจัดตำแหน่งช่องเพิ่ม จากนั้น “บันทึกหน้านี้เป็นเทมเพลตใหม่” ได้');
    showTemplates();
  } catch (e) { toast(e.message, 'err'); }
}

function ruleLabel(r) {
  const md = s => { const [m, d] = s.split('-').map(Number); return `${d} ${['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'][m - 1]}`; };
  return r.type === 'yearly' ? `${md(r.from)} – ${md(r.to)} ทุกปี` : `${thaiDate(r.from, { prefix: false })} – ${thaiDate(r.to, { prefix: false })}`;
}
function drawRules() {
  const iso = $('#rTest')?.value;
  $('#ruleRows').innerHTML = S.rules.length ? S.rules.map(r => `<tr class="${ruleMatches(r, iso) ? 'hit' : ''}"><td>${esc(r.name)}</td><td>${esc(ruleLabel(r))}</td><td>${esc(tplById(r.templateId)?.name || '(ไม่พบเทมเพลต)')}</td><td>${canEditAll() ? `<button class="btn sm danger" data-del="${esc(r.id)}">ลบ</button>` : ''}</td></tr>`).join('') : '<tr><td colspan="4" class="muted">ยังไม่มีกฎ ทุกข่าวใช้เทมเพลตค่าเริ่มต้น</td></tr>';
  $$('#ruleRows [data-del]').forEach(b => b.onclick = async () => { S.rules = S.rules.filter(r => r.id !== b.dataset.del); try { await api.saveRules(S.rules); } catch (e) { toast(e.message, 'err'); } drawRules(); });
  if (iso) {
    const p = pickTemplate('page', S.rules, templates(), iso, S.settings), c = pickTemplate('cover', S.rules, templates(), iso, S.settings);
    $('#rTestOut').textContent = `ระบบจะใช้ “${p?.name || '-'}” และปก “${c?.name || '-'}”`;
  }
}

// ================= ตั้งค่า =================
async function saveSettings() { try { await api.saveSettings(S.settings); toast('บันทึกการตั้งค่าแล้ว'); } catch (e) { toast(e.message, 'err'); } }
function showSettings() {
  show('vSet');
  const st = S.settings, adm = isAdmin();
  const box = $('#setView');
  box.innerHTML = `
  <div class="sec"><div class="sech"><h2>ข้อมูลหน่วยงาน</h2><p class="muted">ข้อความเหล่านี้ใส่ลงเทมเพลตอัตโนมัติ${adm ? '' : ' (เฉพาะผู้ดูแลแก้ได้)'}</p></div>
  <div class="form grid2">
    ${[['org1', 'ชื่อหน่วยงาน'], ['org2', 'บรรทัดที่ 2 (วิทยาเขต/คณะ)'], ['slogan', 'คำขวัญ / วิสัยทัศน์'], ['footer', 'ข้อมูลติดต่อท้ายภาพ'], ['credit', 'เครดิตเริ่มต้น']].map(([k, l]) => `<label>${l}<input class="inp" data-s="${k}" value="${esc(st[k] || '')}" ${adm ? '' : 'disabled'}></label>`).join('')}
    <label class="ck"><input type="checkbox" id="sTd" ${st.thaiDigits ? 'checked' : ''} ${adm ? '' : 'disabled'}> ใช้เลขไทยในวันที่ (๑๐ ธันวาคม พ.ศ. ๒๕๖๙)</label>
  </div>
  <h3 class="mt">การเขียนข่าวด้วย AI</h3>
  <div class="form">
    <label>ผู้บริหารที่นำคณะเป็นหลัก (ชื่อ ตำแหน่ง)<input class="inp" data-s="leader" value="${esc(st.leader || '')}" placeholder="เช่น ผู้ช่วยศาสตราจารย์ ดร.… รองอธิการบดีประจำวิทยาเขตสุรินทร์" ${adm ? '' : 'disabled'}></label>
    <label>ผู้ร่วมจากหน่วยงานเรา (ค่าเริ่มต้น)<input class="inp" data-s="team" value="${esc(st.team || '')}" placeholder="คณะผู้บริหาร และบุคลากร" ${adm ? '' : 'disabled'}></label>
    <label>แฮชแท็กท้ายโพสต์ Facebook<input class="inp" data-s="hashtags" value="${esc(st.hashtags || '')}" placeholder="#ราชมงคลอีสาน #ราชมงคลสุรินทร์" ${adm ? '' : 'disabled'}></label>
    <label>แนวทางเขียนข่าวเพิ่มเติม (ไม่บังคับ)<textarea class="inp" data-s="aiStyle" rows="3" placeholder="เช่น ใช้คำว่า “มหาวิทยาลัยเทคโนโลยีราชมงคลอีสาน วิทยาเขตสุรินทร์” เต็มในย่อหน้าแรก" ${adm ? '' : 'disabled'}>${esc(st.aiStyle || '')}</textarea></label>
  </div>
  <div class="logo-row"><div class="logo-prev" id="logoPrev"></div>${adm ? '<label class="upl sm"><input type="file" id="logoIn" accept="image/png,image/jpeg"><span>อัปโหลดโลโก้ (PNG พื้นใส)</span></label>' : ''}</div>
  ${adm ? '<button class="btn primary" id="sSave">บันทึก</button>' : ''}</div>
  <div class="sec"><div class="sech"><h2>ฟอนต์ที่อัปโหลด</h2><p class="muted">TTF, OTF หรือ WOFF2 ที่มีตัวอักษรไทย ใช้เฉพาะฟอนต์ที่หน่วยงานมีสิทธิ์ใช้ เช่น ฟอนต์แห่งชาติ 13 ฟอนต์</p></div>
    <ul class="fontlist">${S.fonts.map(f => `<li><span style="font-family:'${esc(f.family)}'">${esc(f.family)} — ข่าวประชาสัมพันธ์ ๒๕๖๙</span><small class="muted">${f.loop ? 'มีหัว' : 'ไม่มีหัว'}</small></li>`).join('') || '<li class="muted">ยังไม่มี</li>'}</ul>
    ${canEditAll() ? `<div class="form grid2"><label>ไฟล์ฟอนต์<input class="inp" type="file" id="fFile" accept=".ttf,.otf,.woff,.woff2"></label><label>ชื่อที่แสดง<input class="inp" id="fName" placeholder="เช่น TH Sarabun New"></label>
    <label class="ck"><input type="checkbox" id="fLoop" checked> เป็นฟอนต์มีหัว</label><label class="ck"><input type="checkbox" id="fLic"> ยืนยันว่าหน่วยงานมีสิทธิ์ใช้ฟอนต์นี้</label></div><button class="btn" id="fUp">อัปโหลดฟอนต์</button>` : ''}
  </div>
  <div class="sec"><div class="sech"><h2>บัญชี</h2></div>
    <p>${esc(S.me.email)} · ${esc(roleName(S.me.role))}</p>
    <p class="muted small">${DEMO ? 'โหมดเดโม: ข้อมูลเก็บในเบราว์เซอร์นี้เท่านั้น ตั้งค่า Apps Script ตาม README เพื่อใช้งานจริง' : 'เข้าสู่ระบบด้วยบัญชี Google'}</p>
  </div>
  ${adm ? `<div class="sec"><div class="sech"><h2>ผู้ใช้งาน</h2><p class="muted">คนใหม่เข้าสู่ระบบด้วย Gmail แล้วจะขึ้นสถานะ “รออนุมัติ” เลือกบทบาทเพื่ออนุญาต หรือเพิ่มอีเมลล่วงหน้าได้</p></div>
    <div class="ruleform"><input class="inp" id="uEmail" type="email" placeholder="อีเมล เช่น name@gmail.com"><select class="inp" id="uRole">${USER_ROLES.filter(r => r[0] !== 'pending').map(([k, l]) => `<option value="${k}" ${k === 'reporter' ? 'selected' : ''}>${l}</option>`).join('')}</select><button class="btn primary" id="uAdd">เพิ่มผู้ใช้</button></div>
    <div class="scroll"><table class="rules"><thead><tr><th>อีเมล</th><th>ชื่อ</th><th>บทบาท</th><th></th></tr></thead><tbody id="userRows"><tr><td colspan="4" class="muted">กำลังโหลด…</td></tr></tbody></table></div></div>` : ''}`;
  if (adm) drawUsers();
  drawLogo();
  box.querySelectorAll('[data-s]').forEach(i => i.oninput = () => { S.settings[i.dataset.s] = i.value; });
  const td = $('#sTd'); if (td) td.onchange = () => { S.settings.thaiDigits = td.checked; };
  const sv = $('#sSave'); if (sv) sv.onclick = saveSettings;
  const li = $('#logoIn'); if (li) li.onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const dataUrl = await pngResize(f, 800);
      const r = await api.uploadImage({ newsId: null, name: 'logo.png', dataUrl, kind: 'logo' });
      const im = await new Promise(res => { const i = new Image(); i.onload = () => res(i); i.src = dataUrl; });
      S.settings.logoId = r.id; S.settings.logo = { w: im.width, h: im.height };
      await saveSettings(); drawLogo();
    } catch (err) { toast(err.message, 'err'); }
  };
  const fu = $('#fUp'); if (fu) fu.onclick = async () => {
    const f = $('#fFile').files[0], name = $('#fName').value.trim();
    if (!f || !name) return toast('เลือกไฟล์และตั้งชื่อฟอนต์', 'err');
    if (!$('#fLic').checked) return toast('ต้องยืนยันสิทธิ์การใช้ฟอนต์ก่อน', 'err');
    if (f.size > 8e6) return toast('ไฟล์ฟอนต์ใหญ่เกิน 8 MB', 'err');
    try {
      const dataUrl = await readFileAsDataURL(f);
      const meta = await api.uploadFont({ family: name, loop: $('#fLoop').checked, license: 'ยืนยันโดย ' + S.me.email, dataUrl, name: f.name });
      S.fonts.push(meta); await registerCustomFont(meta, dataUrl); toast('เพิ่มฟอนต์แล้ว'); showSettings();
    } catch (e) { toast(e.message, 'err'); }
  };
}
const USER_ROLES = [['pending', 'รออนุมัติ'], ['reporter', 'ผู้ส่งข่าว'], ['editor', 'บรรณาธิการ'], ['admin', 'ผู้ดูแลระบบ'], ['blocked', 'ระงับ']];
async function drawUsers() {
  const tb = $('#userRows'); if (!tb) return;
  let L;
  try { L = await api.listUsers(); } catch (e) { tb.innerHTML = `<tr><td colspan="4" class="err">${esc(e.message)}</td></tr>`; return; }
  L.sort((a, b) => (a.role !== 'pending') - (b.role !== 'pending') || a.email.localeCompare(b.email));
  tb.innerHTML = L.map(u => `<tr class="${u.role === 'pending' ? 'hit' : ''}"><td>${esc(u.email)}</td><td>${esc(u.name || '')}</td>
    <td>${u.fixed ? 'ผู้ดูแลหลัก' : `<select class="inp sm" data-u="${esc(u.email)}">${USER_ROLES.map(([k, l]) => `<option value="${k}" ${k === u.role || (k === 'pending' && !USER_ROLES.some(r => r[0] === u.role)) ? 'selected' : ''}>${l}</option>`).join('')}</select>`}</td>
    <td>${u.fixed ? '' : `<button class="btn sm danger" data-rm="${esc(u.email)}">ลบ</button>`}</td></tr>`).join('') || '<tr><td colspan="4" class="muted">ยังไม่มีผู้ใช้</td></tr>';
  tb.querySelectorAll('[data-u]').forEach(sel => sel.onchange = async () => {
    try { await api.setUserRole({ email: sel.dataset.u, role: sel.value }); toast('เปลี่ยนบทบาทแล้ว'); drawUsers(); } catch (e) { toast(e.message, 'err'); }
  });
  tb.querySelectorAll('[data-rm]').forEach(b => b.onclick = async () => {
    if (!await confirmBox(`ลบผู้ใช้ ${b.dataset.rm}? (ข่าวที่เขียนไว้ยังอยู่)`, 'ลบ')) return;
    try { await api.removeUser(b.dataset.rm); drawUsers(); } catch (e) { toast(e.message, 'err'); }
  });
  const add = $('#uAdd');
  if (add) add.onclick = async () => {
    const email = $('#uEmail').value.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return toast('อีเมลไม่ถูกต้อง', 'err');
    try { await api.setUserRole({ email, role: $('#uRole').value }); $('#uEmail').value = ''; toast('เพิ่มผู้ใช้แล้ว'); drawUsers(); } catch (e) { toast(e.message, 'err'); }
  };
}

async function drawLogo() {
  const p = $('#logoPrev'); if (!p) return;
  const d = S.settings.logoId ? await api.getImage(S.settings.logoId).catch(() => null) : null;
  p.innerHTML = d ? `<img src="${d}" alt="โลโก้">` : '<span class="muted small">ยังไม่มีโลโก้</span>';
}
async function pngResize(file, max) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const r = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally { URL.revokeObjectURL(url); }
}

boot();
