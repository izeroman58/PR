// เครื่องมือทั่วไป
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const uid = (p = '') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const clone = (o) => JSON.parse(JSON.stringify(o));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

const MONTHS = ['มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน', 'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'];
const MONTHS_S = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

export function toThaiDigits(s) {
  return String(s).replace(/[0-9]/g, d => '๐๑๒๓๔๕๖๗๘๙'[d]);
}

// iso = 'YYYY-MM-DD' → 'วันที่ 10 ธันวาคม พ.ศ. 2569'
export function thaiDate(iso, { prefix = true, short = false, thaiDigits = false } = {}) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return '';
  let s = short
    ? `${d} ${MONTHS_S[m - 1]} ${String(y + 543).slice(-2)}`
    : `${prefix ? 'วันที่ ' : ''}${d} ${MONTHS[m - 1]} พ.ศ. ${y + 543}`;
  return thaiDigits ? toThaiDigits(s) : s;
}

export function todayISO() {
  const t = new Date();
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
}

export function toast(msg, kind = '') {
  const box = $('#toasts');
  const el = document.createElement('div');
  el.className = 'toast ' + kind;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), 3200);
  setTimeout(() => el.remove(), 3700);
}

export function readFileAsDataURL(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result);
    r.onerror = rej;
    r.readAsDataURL(file);
  });
}

function loadImage(src) {
  return new Promise((res, rej) => {
    const img = new Image();
    img.onload = () => res(img);
    img.onerror = rej;
    img.src = src;
  });
}

// ย่อรูปก่อนอัปโหลด + ทำภาพย่อ + คะแนนความคมชัด (ค่าต่ำ = เบลอ)
export async function compressImage(file, max = 2000, quality = 0.85) {
  const src = URL.createObjectURL(file);
  try {
    const img = await loadImage(src);
    const r = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.round(img.naturalWidth * r), h = Math.round(img.naturalHeight * r);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    c.getContext('2d').drawImage(img, 0, 0, w, h);
    const dataUrl = c.toDataURL('image/jpeg', quality);
    const tr = 360 / Math.max(w, h);
    const tw = Math.round(w * tr), th = Math.round(h * tr);
    const t = document.createElement('canvas');
    t.width = tw; t.height = th;
    const tctx = t.getContext('2d');
    tctx.drawImage(c, 0, 0, tw, th);
    const thumb = t.toDataURL('image/jpeg', 0.75);
    const sharp = sharpness(tctx.getImageData(0, 0, tw, th));
    return { dataUrl, w, h, thumb, sharp };
  } finally {
    URL.revokeObjectURL(src);
  }
}

// ความแปรปรวนของ Laplacian บนภาพย่อ
function sharpness({ data, width, height }) {
  const g = new Float32Array(width * height);
  for (let i = 0; i < g.length; i++) g[i] = data[i * 4] * 0.299 + data[i * 4 + 1] * 0.587 + data[i * 4 + 2] * 0.114;
  let sum = 0, sum2 = 0, n = 0;
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const i = y * width + x;
    const v = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - width] - g[i + width];
    sum += v; sum2 += v * v; n++;
  }
  const mean = sum / n;
  return Math.round(sum2 / n - mean * mean);
}

export function downloadDataURL(dataUrl, name) {
  const a = document.createElement('a');
  a.href = dataUrl; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
}

export async function dataURLtoFile(dataUrl, name) {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], name, { type: blob.type });
}

export function safeName(s) {
  return String(s || 'ข่าว').replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 60) || 'ข่าว';
}

export function modal({ title, body, actions = [] }) {
  return new Promise(resolve => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal" role="dialog" aria-modal="true"><h3></h3><div class="mbody"></div><div class="mact"></div></div>`;
    wrap.querySelector('h3').textContent = title;
    const mb = wrap.querySelector('.mbody');
    if (typeof body === 'string') mb.innerHTML = body; else if (body) mb.appendChild(body);
    const act = wrap.querySelector('.mact');
    const close = (v) => { wrap.remove(); resolve(v); };
    actions.forEach(a => {
      const b = document.createElement('button');
      b.className = 'btn ' + (a.primary ? 'primary' : '');
      b.textContent = a.label;
      b.onclick = () => close(a.value !== undefined ? a.value : (a.get ? a.get(wrap) : true));
      act.appendChild(b);
    });
    wrap.addEventListener('click', e => { if (e.target === wrap) close(null); });
    document.body.appendChild(wrap);
    const f = wrap.querySelector('input,textarea,select,button.primary');
    if (f) f.focus();
  });
}

export function confirmBox(text, ok = 'ยืนยัน') {
  return modal({ title: text, actions: [{ label: 'ยกเลิก', value: false }, { label: ok, value: true, primary: true }] });
}

export function promptBox(title, value = '') {
  const inp = document.createElement('input');
  inp.type = 'text'; inp.value = value; inp.className = 'inp';
  return modal({ title, body: inp, actions: [{ label: 'ยกเลิก', value: null }, { label: 'ตกลง', primary: true, get: () => inp.value.trim() }] });
}
