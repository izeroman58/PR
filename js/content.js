// ผูกข้อมูลข่าวเข้ากับเทมเพลต + เลือกเทมเพลตตามกฎช่วงเวลา + เขียนข่าวจากแบบฟอร์ม (ไม่ใช้ AI)
import { clone, thaiDate, uid } from './util.js';

export function bindValue(bind, news, settings, me) {
  const f = news.facts || {}, t = news.texts || {};
  const td = !!settings.thaiDigits;
  switch (bind) {
    case 'headline': return t.headline || news.title || '';
    case 'subhead': return t.subhead || '';
    case 'date': return thaiDate(f.date, { thaiDigits: td });
    case 'dateplace': return [thaiDate(f.date, { thaiDigits: td }), f.place ? 'ณ ' + f.place : ''].filter(Boolean).join(' ');
    case 'short': return t.short || '';
    case 'long': return t.long || t.short || '';
    case 'credit': return (me && me.credit) || settings.credit || '';
    case 'org1': return settings.org1 || '';
    case 'org2': return settings.org2 || '';
    case 'slogan': return settings.slogan || '';
    case 'footer': return settings.footer || '';
    default: return null;
  }
}

// เติมข้อความ/โลโก้ที่ผูกไว้ทั้งหมด (ใช้ตอนใช้เทมเพลต และปุ่ม "ดึงข้อความจากข้อมูลข่าว")
export function fillBindings(design, news, settings, me, { onlyEmpty = false } = {}) {
  design.elements.forEach(el => {
    if (!el.bind) return;
    if (el.type === 'text') {
      const v = bindValue(el.bind, news, settings, me);
      if (v != null && (!onlyEmpty || !el.text)) el.text = v;
    }
    if (el.type === 'image' && el.bind === 'logo' && settings.logoId && settings.logo) {
      if (!onlyEmpty || !el.img) el.img = { id: settings.logoId, w: settings.logo.w, h: settings.logo.h, ox: 0, oy: 0, z: 1 };
    }
  });
  return design;
}

// สร้างหน้าใหม่จากเทมเพลต โดยย้ายรูปที่วางไว้เดิมไปช่องใหม่ตามลำดับ
export function designFromTemplate(tpl, news, settings, me, old) {
  const d = clone(tpl.design);
  d.id = old ? old.id : uid('d');
  d.kind = tpl.kind;
  d.templateId = tpl.id;
  d.name = tpl.kind === 'cover' ? 'ภาพปก' : 'หน้าข่าว';
  d.elements.forEach(e => { if (!e.id) e.id = uid('e'); });
  fillBindings(d, news, settings, me);
  const isSlot = e => e.type === 'image' && !e.bind && !e.deco && !e.src;
  const oldPhotos = old ? old.elements.filter(e => isSlot(e) && e.img).map(e => e.img) : [];
  const slots = d.elements.filter(isSlot);
  slots.forEach((s, i) => { if (oldPhotos[i]) s.img = { ...oldPhotos[i], ox: 0, oy: 0, z: 1 }; });
  return d;
}

// rules: [{id,name,templateId,type:'yearly'|'once',from,to}]  from/to = 'MM-DD' (yearly) หรือ 'YYYY-MM-DD' (once)
export function pickTemplate(kind, rules, templates, iso, settings) {
  const ok = id => templates.find(t => t.id === id && t.kind === kind);
  const [y, m, d] = (iso || '').split('-').map(Number);
  if (y) {
    const full = y * 10000 + m * 100 + d, md = m * 100 + d;
    const num = s => Number(String(s || '').replace(/-/g, ''));
    for (const r of rules) if (r.type === 'once' && full >= num(r.from) && full <= num(r.to) && ok(r.templateId)) return ok(r.templateId);
    for (const r of rules) {
      if (r.type !== 'yearly' || !ok(r.templateId)) continue;
      const a = num(r.from), b = num(r.to);
      if (a <= b ? (md >= a && md <= b) : (md >= a || md <= b)) return ok(r.templateId);
    }
  }
  const def = kind === 'cover' ? settings.defaultCover : settings.defaultPage;
  return ok(def) || templates.find(t => t.kind === kind);
}

export function ruleMatches(r, iso) {
  const [y, m, d] = (iso || '').split('-').map(Number);
  if (!y) return false;
  const num = s => Number(String(s || '').replace(/-/g, ''));
  if (r.type === 'once') { const full = y * 10000 + m * 100 + d; return full >= num(r.from) && full <= num(r.to); }
  const md = m * 100 + d, a = num(r.from), b = num(r.to);
  return a <= b ? (md >= a && md <= b) : (md >= a || md <= b);
}

// ---------- เขียนข่าวจากแบบฟอร์ม ----------
export function formWrite(f, title) {
  const event = (f.event || title || '').trim();
  const date = thaiDate(f.date, { prefix: true });
  const dshort = thaiDate(f.date, { short: true });
  const time = f.time ? ` เวลา ${f.time.replace(':', '.')} น.` : '';
  const chair = (f.chair || '').trim();
  const place = f.place ? ` ณ ${f.place.trim()}` : '';
  const rep = f.reporter ? ` โดยมี${f.reporter.trim()} กล่าวรายงาน` : '';
  const part = f.participants ? `มี${f.participants.trim()}เข้าร่วม` : '';
  const purpose = f.purpose ? f.purpose.trim().replace(/^เพื่อ/, '') : '';
  const extra = (f.notes || '').trim();

  const lead = chair
    ? `${date}${time} ${chair} เป็นประธานใน${event}${place}${rep}`
    : `${date}${time} ${event}${place}${rep}`;
  const p2 = [purpose ? `${event}ครั้งนี้จัดขึ้นเพื่อ${purpose}` : '', part].filter(Boolean).join(' ');
  const long = [lead, p2, extra].filter(Boolean).join('\n\n');

  const short = [chair ? `${dshort} ${chair} เป็นประธาน${event}${place}` : `${dshort} ${event}${place}`, part, purpose ? `เพื่อ${purpose}` : ''].filter(Boolean).join(' ');

  const fb = [event, `${dshort}${chair ? ' ' + chair + ' เป็นประธาน' + event : ''}${place}${part ? ' ' + part : ''}`, purpose ? `เพื่อ${purpose}` : '', '#ข่าวประชาสัมพันธ์'].filter(Boolean).join('\n');

  const headline = event;
  const subhead = [chair ? `${chair} เป็นประธาน` : '', part].filter(Boolean).join(' · ');
  return { headline, subhead, short, long, fb, headlines: [event].filter(Boolean) };
}
