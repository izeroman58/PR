// วาดหน้าออกแบบ (design) เป็น DOM — ใช้ทั้งตอนแก้ไข ส่งออก และภาพย่อ
import { loadGoogleFont } from './fonts.js?v=20261217';

export function imgBox(el) {
  const im = el.img;
  if (!im || !im.w) return null;
  const s0 = Math.max(el.w / im.w, el.h / im.h);
  const s = s0 * (im.z || 1);
  const W = im.w * s, H = im.h * s;
  return { W, H, left: (el.w - W) / 2 + (im.ox || 0), top: (el.h - H) / 2 + (im.oy || 0) };
}

export function clampPan(el) {
  const b = imgBox(el);
  if (!b) return;
  const mx = Math.max(0, (b.W - el.w) / 2), my = Math.max(0, (b.H - el.h) / 2);
  el.img.ox = Math.max(-mx, Math.min(mx, el.img.ox || 0));
  el.img.oy = Math.max(-my, Math.min(my, el.img.oy || 0));
}

function css(node, o) { Object.assign(node.style, o); }
// ข่าวเก่าที่บันทึกไว้ก่อนเลิกใช้ WebP: เปลี่ยนเป็นไฟล์ PNG/JPEG
const fixSrc = s => s && s.replace('surin-cover-overlay.webp', 'surin-cover-overlay.png').replace('surin-poster-bg.webp', 'surin-poster-bg.jpg');

export function renderElement(el, ctx) {
  const n = document.createElement('div');
  n.className = 'el el-' + el.type;
  n.dataset.id = el.id;
  const s = el.s || {};
  css(n, {
    left: el.x + 'px', top: el.y + 'px', width: el.w + 'px', height: el.h + 'px',
    transform: el.rot ? `rotate(${el.rot}deg)` : '', opacity: s.opacity != null ? s.opacity : ''
  });
  if (el.hidden) n.style.display = 'none';

  if (el.type === 'shape') {
    css(n, {
      background: s.grad || s.fill || 'transparent', borderRadius: (s.radius || 0) + 'px',
      clipPath: s.clip || '', boxShadow: s.shadow ? '0 10px 24px rgba(0,0,0,.22)' : '', border: s.border || ''
    });
  } else if (el.type === 'image') {
    css(n, { borderRadius: (s.radius || 0) + 'px', overflow: 'hidden', border: s.border || '', boxShadow: s.shadow ? '0 10px 24px rgba(0,0,0,.22)' : '' });
    if (el.deco) n.classList.add('deco');
    const src = el.src || (el.img && el.img.id ? ctx.getImg(el.img.id) : null);
    if (el.src) {
      // ภาพตกแต่งคงที่ของเทมเพลต (กรอบ แถบสี โลโก้) วางทับเต็มช่อง
      const im = document.createElement('img');
      im.src = fixSrc(el.src); im.alt = ''; im.draggable = false;
      css(im, { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%', maxWidth: 'none' });
      n.appendChild(im);
    } else if (src) {
      const b = imgBox(el);
      const im = document.createElement('img');
      im.src = src; im.alt = ''; im.draggable = false;
      css(im, { position: 'absolute', left: b.left + 'px', top: b.top + 'px', width: b.W + 'px', height: b.H + 'px', maxWidth: 'none' });
      n.appendChild(im);
    } else {
      if (el.img && el.img.id) ctx.need && ctx.need(el.img.id);
      if (!ctx.edit) n.style.visibility = 'hidden';
      else {
        n.classList.add('ph');
        const l = document.createElement('span');
        l.textContent = el.img && el.img.id ? 'กำลังโหลดรูป…' : (el.ph || 'ใส่รูป');
        l.style.fontSize = Math.max(14, Math.min(el.w, el.h) / 9) + 'px';
        n.appendChild(l);
      }
    }
  } else if (el.type === 'text') {
    if (s.font) loadGoogleFont(s.font);
    const tx = document.createElement('div');
    tx.className = 'tx';
    css(tx, {
      fontFamily: `'${s.font || 'Sarabun'}', 'Sarabun', sans-serif`,
      fontSize: (s.size || 28) + 'px', fontWeight: s.weight || 400, fontStyle: s.italic ? 'italic' : 'normal',
      color: s.color || '#1b1d21', textAlign: s.align || 'left', lineHeight: s.lh || 1.4,
      background: s.bg || 'transparent', borderRadius: (s.radius || 0) + 'px', padding: (s.pad || 0) + 'px ' + (s.pad ? s.pad * 1.6 : 0) + 'px',
      textShadow: s.shadow ? '0 2px 8px rgba(0,0,0,.45)' : '',
      justifyContent: s.valign === 'top' ? 'flex-start' : s.valign === 'bottom' ? 'flex-end' : (s.bg ? 'center' : 'flex-start')
    });
    const tt = document.createElement('div');
    tt.className = 'tt';
    const val = el.text ?? '';
    tt.textContent = val;
    if (!val && ctx.edit) { tt.textContent = el.bind ? `[${BIND_LABEL[el.bind] || el.bind}]` : 'พิมพ์ข้อความ'; tt.classList.add('empty'); }
    tx.appendChild(tt);
    n.appendChild(tx);
  }
  if (el.lock && ctx.edit) n.classList.add('locked');
  return n;
}

export const BIND_LABEL = {
  headline: 'หัวข่าว', subhead: 'หัวข่าวรอง', date: 'วันที่', dateplace: 'วันที่และสถานที่', short: 'ข่าวสั้น', long: 'เนื้อข่าว',
  credit: 'เครดิต', org1: 'ชื่อหน่วยงาน', org2: 'บรรทัดที่ 2', slogan: 'คำขวัญ', footer: 'ข้อมูลติดต่อ', logo: 'โลโก้', exec: 'ผู้บริหาร'
};

export function renderDesign(design, ctx) {
  const page = document.createElement('div');
  page.className = 'page';
  const bg = design.bg || {};
  css(page, { width: design.w + 'px', height: design.h + 'px', background: bg.grad || bg.color || '#fff' });
  if (bg.src) css(page, { backgroundImage: `url("${fixSrc(bg.src)}")`, backgroundSize: '100% 100%' });
  else if (bg.imgId) {
    const src = ctx.getImg(bg.imgId);
    if (src) css(page, { backgroundImage: `url("${src}")`, backgroundSize: 'cover', backgroundPosition: 'center' });
    else ctx.need && ctx.need(bg.imgId);
  }
  design.elements.forEach(el => page.appendChild(renderElement(el, ctx)));
  return page;
}

// ย่อขนาดตัวอักษรให้พอดีกรอบ (เรียกหลังวางลง DOM แล้ว)
export function fitTexts(page, design) {
  design.elements.forEach(el => {
    if (el.type !== 'text' || !(el.s && el.s.autoFit)) return;
    const n = page.querySelector(`.el[data-id="${CSS.escape(el.id)}"] .tx`);
    if (!n) return;
    const tt = n.firstChild;
    let size = el.s.size || 28;
    n.style.fontSize = size + 'px';
    const avail = () => n.clientHeight - parseFloat(getComputedStyle(n).paddingTop) - parseFloat(getComputedStyle(n).paddingBottom);
    let guard = 0;
    while (tt.scrollHeight > avail() + 1 && size > 10 && guard++ < 80) {
      size -= size > 40 ? 2 : 1;
      n.style.fontSize = size + 'px';
    }
  });
}
