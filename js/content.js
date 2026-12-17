// ผูกข้อมูลข่าวเข้ากับเทมเพลต + เลือกเทมเพลตตามกฎช่วงเวลา + เขียนข่าวจากแบบฟอร์ม (ไม่ใช้ AI)
import { clone, thaiDate, uid } from './util.js?v=20261217';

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

// ---------- เขียนข่าวจากแบบฟอร์ม (ไม่ใช้ AI) ----------
const realOrg = v => v && !/^ชื่อหน่วยงาน|^ชื่อวิทยาเขต/.test(v) ? String(v).trim() : '';
export function formWrite(f, title, settings = {}) {
  const org = [realOrg(settings.org1), realOrg(settings.org2)].filter(Boolean).join(' ') || 'มหาวิทยาลัยเทคโนโลยีราชมงคลอีสาน วิทยาเขตสุรินทร์';
  const event = (f.event || title || '').trim();
  const date = thaiDate(f.date, { prefix: true });
  const dshort = thaiDate(f.date, { short: true });
  const time = f.time ? ` เวลา ${f.time.replace(':', '.')} น.` : '';
  const leader = (f.leader || settings.leader || '').trim();
  const team = (f.team || settings.team || 'คณะผู้บริหาร และบุคลากร').trim();
  const chair = (f.chair || '').trim();
  const host = f.mode === 'host';
  const place = f.place ? ` ณ ${f.place.trim()}` : '';
  const rep = f.reporter ? ` โดยมี${f.reporter.trim()} กล่าวรายงาน` : '';
  const org2 = f.organizer ? ` ซึ่งจัดโดย${f.organizer.trim()}` : '';
  const part = f.participants ? `มี${f.participants.trim()}เข้าร่วม` : '';
  const purpose = f.purpose ? f.purpose.trim().replace(/^เพื่อ/, '') : '';
  const extra = (f.notes || '').trim().split(/\n+/).map(x => x.replace(/^[-–•\d.)\s]+/, '').trim()).filter(Boolean).join(' ');
  const who = leader ? `${leader} ${org}` : org;
  const chairIsLeader = chair && leader && chair.includes(leader);

  let lead;
  if (host) lead = `${date}${time} ${leader ? who + ' เป็นประธาน' : org + ' จัด'}${event}${place}${rep}`;
  else lead = `${date}${time} ${who} พร้อมด้วย${team} เข้าร่วม${event}${place}${org2}${chair && !chairIsLeader ? ` โดยมี${chair} เป็นประธานในพิธี` : ''}`;
  const p2 = [extra, part].filter(Boolean).join(' ');
  const p3 = purpose ? `${event}ครั้งนี้จัดขึ้นเพื่อ${purpose}` : '';
  const long = [lead, p2, p3].filter(Boolean).join('\n\n');

  const shortWho = leader || org;
  const short = [host ? `${dshort} ${shortWho} เป็นประธาน${event}${place}` : `${dshort} ${shortWho} พร้อมด้วย${team} เข้าร่วม${event}${place}`, purpose ? `เพื่อ${purpose}` : ''].filter(Boolean).join(' ');
  const fb = [event, short, settings.hashtags || '#ราชมงคลอีสาน #ราชมงคลสุรินทร์'].filter(Boolean).join('\n\n');
  const orgShort = /ราชมงคลอีสาน/.test(org) ? 'มทร.อีสาน' + (/สุรินทร์/.test(org) ? ' วิทยาเขตสุรินทร์' : '') : org;
  const headline = event ? (host ? `${orgShort} จัด${event}` : `${orgShort} ร่วม${event}`) : '';
  const subhead = leader ? `${leader} ${host ? 'เป็นประธาน' : 'นำคณะเข้าร่วม'}` : (chair ? `${chair} เป็นประธาน` : '');
  return { headline, subhead, short, long, fb, headlines: [headline, event].filter(Boolean) };
}
