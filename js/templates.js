// เทมเพลตตั้งต้น (สร้างจากภาพตัวอย่างที่ 1–4) — เพิ่มเทมเพลตใหม่ได้จากหน้าแอพ ไม่ต้องแก้ไฟล์นี้
// องค์ประกอบ: type text|image|shape, x y w h (พิกเซลของหน้า), bind = ดึงข้อความจากข้อมูลข่าว
// bind ที่มี: headline subhead date dateplace short long credit org1 org2 slogan footer logo exec

const txt = (id, x, y, w, h, bind, s, text) => ({ id, type: 'text', x, y, w, h, bind, s, text: text ?? null });
const img = (id, x, y, w, h, s = {}, bind = null, ph = 'ใส่รูป') => ({ id, type: 'image', x, y, w, h, bind, ph, s, img: null });
const box = (id, x, y, w, h, s) => ({ id, type: 'shape', x, y, w, h, s });

const OR = '#f26b1d', GR = '#2b2f36', BL = '#2f6bff', INK = '#1b1d21';

const newsletter = {
  id: 'builtin-newsletter', name: 'จดหมายข่าว A4 · ส้ม–เทา', kind: 'page', builtin: true,
  design: {
    w: 1240, h: 1754, bg: { color: '#ffffff' },
    elements: [
      img('hdr', 0, 0, 1240, 300, {}, null, 'รูปอาคาร/บรรยากาศ'),
      box('orgbg', 36, 28, 600, 116, { fill: 'rgba(255,255,255,.94)', radius: 18 }),
      img('logo', 50, 40, 92, 92, { radius: 999 }, 'logo', 'โลโก้'),
      txt('org1', 158, 44, 470, 50, 'org1', { font: 'Kanit', size: 32, weight: 600, color: INK }),
      txt('org2', 158, 92, 470, 40, 'org2', { font: 'Sarabun', size: 22, color: '#444' }),
      box('band', 0, 300, 1240, 124, { fill: GR }),
      txt('news', 40, 310, 520, 104, null, { font: 'Kanit', size: 84, weight: 800, color: '#ffffff', italic: true }, 'NEWS'),
      box('pill', 880, 334, 320, 60, { fill: OR, radius: 8 }),
      txt('pilltx', 880, 340, 320, 50, null, { font: 'Kanit', size: 34, weight: 600, color: INK, align: 'center' }, 'จดหมายข่าว'),
      box('stripe', 640, 416, 600, 10, { fill: OR }),
      txt('headline', 60, 450, 1120, 170, 'headline', { font: 'Sarabun', size: 56, weight: 700, color: INK, align: 'center', lh: 1.35, autoFit: true }),
      txt('date', 60, 640, 560, 56, 'date', { font: 'Sarabun', size: 28, weight: 700, color: '#ffffff', bg: BL, radius: 40, pad: 10, align: 'center' }),
      txt('body', 60, 720, 640, 900, 'long', { font: 'Sarabun', size: 28, color: '#222222', lh: 1.65, autoFit: true }),
      img('p1', 730, 720, 450, 300),
      img('p2', 730, 1032, 219, 180),
      img('p3', 961, 1032, 219, 180),
      img('p4', 730, 1224, 450, 300),
      txt('credit', 60, 1620, 1120, 40, 'credit', { font: 'Sarabun', size: 22, color: '#c4500c', align: 'right' }),
      box('fline', 0, 1674, 1240, 8, { fill: OR }),
      box('foot', 0, 1682, 1240, 72, { fill: GR }),
      txt('footer', 0, 1698, 1240, 44, 'footer', { font: 'Sarabun', size: 24, color: '#e9e9ea', align: 'center' })
    ]
  }
};

const poster = {
  id: 'builtin-poster', name: 'โปสเตอร์ข่าว A4 · ม่วง', kind: 'page', builtin: true,
  design: {
    w: 1240, h: 1754, bg: { color: '#f4ecfb', grad: 'linear-gradient(180deg,#fbf7fe 0%,#efe2f9 100%)' },
    elements: [
      box('hbg', 0, 0, 1240, 420, { grad: 'linear-gradient(135deg,#4a1a72 0%,#7d3fb8 100%)' }),
      box('c1', 980, -120, 360, 360, { fill: 'rgba(255,255,255,.08)', radius: 999 }),
      box('c2', -80, 300, 220, 220, { fill: 'rgba(255,255,255,.06)', radius: 999 }),
      img('logo', 56, 50, 170, 170, { radius: 999, border: '6px solid #f0c75e' }, 'logo', 'โลโก้'),
      txt('kick', 250, 56, 560, 50, null, { font: 'Sarabun', size: 34, weight: 700, color: '#f3e6ff' }, 'ข่าวประชาสัมพันธ์'),
      txt('org1', 250, 104, 560, 100, 'org1', { font: 'Kanit', size: 58, weight: 600, color: '#ffffff', autoFit: true, lh: 1.2 }),
      txt('slogan', 250, 216, 560, 110, 'slogan', { font: 'Charm', size: 36, weight: 700, color: '#f6e7ff', lh: 1.35, autoFit: true }),
      img('e1', 826, 80, 120, 150, { radius: 14 }, 'exec', 'ผู้บริหาร'),
      img('e2', 958, 56, 134, 174, { radius: 14 }, 'exec', 'ผู้บริหาร'),
      img('e3', 1104, 80, 120, 150, { radius: 14 }, 'exec', 'ผู้บริหาร'),
      txt('e1t', 816, 238, 140, 70, null, { font: 'Sarabun', size: 16, color: '#ffffff', align: 'center', lh: 1.3, autoFit: true }, 'ชื่อ–ตำแหน่ง'),
      txt('e2t', 950, 238, 150, 70, null, { font: 'Sarabun', size: 16, color: '#ffffff', align: 'center', lh: 1.3, autoFit: true }, 'ชื่อ–ตำแหน่ง'),
      txt('e3t', 1094, 238, 140, 70, null, { font: 'Sarabun', size: 16, color: '#ffffff', align: 'center', lh: 1.3, autoFit: true }, 'ชื่อ–ตำแหน่ง'),
      box('ban', 50, 440, 1140, 112, { fill: '#4b1f75', radius: 60, shadow: true }),
      txt('headline', 90, 450, 1060, 92, 'headline', { font: 'Sarabun', size: 46, weight: 700, color: '#ffffff', align: 'center', lh: 1.25, autoFit: true }),
      txt('dateplace', 60, 566, 1120, 46, 'dateplace', { font: 'Sarabun', size: 28, weight: 700, color: '#5b2387', align: 'center', autoFit: true }),
      txt('body', 80, 620, 1080, 250, 'long', { font: 'Sarabun', size: 26, color: '#2a1d3a', align: 'center', lh: 1.6, autoFit: true }),
      img('p1', 60, 886, 360, 230, { radius: 14 }), img('p2', 440, 886, 360, 230, { radius: 14 }), img('p3', 820, 886, 360, 230, { radius: 14 }),
      img('p4', 60, 1134, 360, 230, { radius: 14 }), img('p5', 440, 1134, 360, 230, { radius: 14 }), img('p6', 820, 1134, 360, 230, { radius: 14 }),
      img('p7', 60, 1382, 360, 230, { radius: 14 }), img('p8', 440, 1382, 360, 230, { radius: 14 }), img('p9', 820, 1382, 360, 230, { radius: 14 }),
      txt('credit', 60, 1616, 1120, 30, 'credit', { font: 'Sarabun', size: 20, color: '#6b4a8a', align: 'right' }),
      box('foot', 0, 1652, 1240, 102, { grad: 'linear-gradient(90deg,#4a1a72,#7d3fb8)' }),
      txt('footer', 0, 1680, 1240, 46, 'footer', { font: 'Sarabun', size: 26, color: '#ffffff', align: 'center' })
    ]
  }
};

const cover = {
  id: 'builtin-cover', name: 'ภาพปกข่าว 3:2 · ส้ม', kind: 'cover', builtin: true,
  design: {
    w: 1500, h: 1000, bg: { color: '#d9d4cc' },
    elements: [
      img('photo', 0, 0, 1500, 1000, {}, null, 'รูปเด่นของข่าว'),
      img('logo', 1336, 28, 136, 136, { radius: 999, border: '5px solid #ffffff' }, 'logo', 'โลโก้'),
      box('band', 0, 600, 1500, 400, { grad: 'linear-gradient(180deg,rgba(242,107,29,0) 0%,rgba(242,107,29,.96) 38%,#e05a10 100%)' }),
      box('tag', 0, 596, 300, 70, { fill: '#ffffff', clip: 'polygon(0 0,100% 0,88% 100%,0 100%)' }),
      txt('news', 22, 598, 240, 66, null, { font: 'Kanit', size: 50, weight: 800, italic: true, color: '#e4570f' }, 'NEWS'),
      txt('headline', 60, 690, 1380, 108, 'headline', { font: 'Kanit', size: 74, weight: 600, color: '#ffffff', align: 'center', shadow: true, autoFit: true, lh: 1.2 }),
      txt('subhead', 80, 800, 1340, 96, 'subhead', { font: 'Sarabun', size: 34, weight: 700, color: '#ffffff', align: 'center', lh: 1.35, autoFit: true }),
      box('pill', 300, 910, 900, 62, { fill: '#ffffff', radius: 40 }),
      txt('footer', 300, 920, 900, 44, 'footer', { font: 'Sarabun', size: 24, weight: 700, color: '#333333', align: 'center', autoFit: true })
    ]
  }
};

// โทนขาว–ดำสำหรับงานพิธี: คัดลอกจดหมายข่าวแล้วเปลี่ยนสี
function mono(t) {
  const c = JSON.parse(JSON.stringify(t));
  c.id = 'builtin-mono'; c.name = 'จดหมายข่าว A4 · ขาว–ดำ (งานพิธี)';
  const map = { [OR]: '#6b6b6b', [GR]: '#1d1d1d', [BL]: '#3a3a3a', '#c4500c': '#444444' };
  c.design.elements.forEach(e => {
    ['fill', 'bg', 'color'].forEach(k => { if (e.s && map[e.s[k]]) e.s[k] = map[e.s[k]]; });
  });
  return c;
}

// ---------- เทมเพลตจากภาพของ มทร.อีสาน วิทยาเขตสุรินทร์ ----------
// ภาพปก: รูปข่าวอยู่ล่างสุด แล้ววางภาพกรอบโปร่งใส (แถบส้ม NEWS โลโก้ ช่องติดต่อ) ทับด้านบน
const surinCover = {
  id: 'builtin-surin-cover', name: 'ภาพปกข่าว · สุรินทร์ ส้ม', kind: 'cover', builtin: true,
  design: {
    w: 2000, h: 1182, bg: { color: '#d9d4cc' },
    elements: [
      img('photo', 0, 0, 2000, 1182, {}, null, 'รูปเด่นของข่าว'),
      { id: 'frame', type: 'image', x: 0, y: 0, w: 2000, h: 1182, src: 'assets/templates/surin-cover-overlay.webp', deco: true, lock: true, s: {}, img: null },
      txt('headline', 90, 832, 1820, 124, 'headline', { font: 'Kanit', size: 86, weight: 600, color: '#ffffff', align: 'center', shadow: true, autoFit: true, lh: 1.2 }),
      txt('subhead', 120, 962, 1760, 132, 'subhead', { font: 'Sarabun', size: 44, weight: 700, color: '#ffffff', align: 'center', lh: 1.35, autoFit: true })
    ]
  }
};

// โปสเตอร์แนวตั้ง 2:3 พื้นหลังลายไทยม่วง วางเนื้อหาในพื้นที่สีครีม
const PU = '#5b2387';
const surinPoster = {
  id: 'builtin-surin-poster', name: 'โปสเตอร์ข่าว · สุรินทร์ ลายไทยม่วง', kind: 'page', builtin: true,
  design: {
    w: 1240, h: 1860, bg: { color: '#f6ead8', src: 'assets/templates/surin-poster-bg.webp' },
    elements: [
      txt('headline', 110, 515, 1020, 140, 'headline', { font: 'Kanit', size: 54, weight: 700, color: PU, align: 'center', autoFit: true, lh: 1.25 }),
      txt('date', 370, 665, 500, 52, 'date', { font: 'Sarabun', size: 26, weight: 700, color: '#ffffff', align: 'center', bg: '#7b3fa0', radius: 26, valign: 'center', autoFit: true }),
      img('main', 110, 735, 1020, 500, { radius: 18, border: '5px solid #ffffff', shadow: true }, null, 'รูปหลัก'),
      img('p1', 110, 1250, 330, 230, { radius: 14, border: '4px solid #ffffff' }),
      img('p2', 455, 1250, 330, 230, { radius: 14, border: '4px solid #ffffff' }),
      img('p3', 800, 1250, 330, 230, { radius: 14, border: '4px solid #ffffff' }),
      txt('body', 110, 1500, 900, 190, 'short', { font: 'Sarabun', size: 26, color: '#3b2a4a', lh: 1.5, autoFit: true }),
      txt('credit', 260, 1698, 720, 32, 'credit', { font: 'Sarabun', size: 20, color: '#7b3fa0', align: 'center', autoFit: true })
    ]
  }
};

export const BUILTIN_TEMPLATES = [surinCover, surinPoster, newsletter, poster, cover, mono(newsletter)];
