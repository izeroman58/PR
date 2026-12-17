// ชั้นติดต่อข้อมูล: โหมดจริง = Apps Script, โหมดเดโม = IndexedDB ในเครื่อง
import { CONFIG } from './config.js?v=20261217';
import { uid, todayISO } from './util.js?v=20261217';

export const DEMO = !CONFIG.API_URL;

// ---------- IndexedDB key-value ----------
let dbp;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open('news-studio', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
export async function kvGet(k) {
  const d = await db();
  return new Promise((res, rej) => {
    const q = d.transaction('kv').objectStore('kv').get(k);
    q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error);
  });
}
export async function kvSet(k, v) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction('kv', 'readwrite');
    t.objectStore('kv').put(v, k);
    t.oncomplete = () => res(); t.onerror = () => rej(t.error);
  });
}
async function kvDel(k) {
  const d = await db();
  return new Promise((res) => {
    const t = d.transaction('kv', 'readwrite');
    t.objectStore('kv').delete(k);
    t.oncomplete = () => res(); t.onerror = () => res();
  });
}

// ---------- โหมดจริง ----------
let tokenGetter = () => null;
let onAuthFail = () => {};
export function setAuth(getter, fail) { tokenGetter = getter; onAuthFail = fail; }

export class ApiError extends Error {}

async function call(action, payload = {}) {
  const token = tokenGetter();
  if (!token) { onAuthFail(''); throw new ApiError('กรุณาเข้าสู่ระบบ'); }
  let res;
  try {
    res = await fetch(CONFIG.API_URL, { method: 'POST', body: JSON.stringify({ action, token, ...payload }) });
  } catch (e) {
    throw new ApiError('เชื่อมต่อเซิร์ฟเวอร์ไม่ได้ ตรวจสอบอินเทอร์เน็ต');
  }
  let j;
  try { j = await res.json(); } catch (e) { throw new ApiError('Apps Script ตอบกลับผิดรูปแบบ ตรวจสอบการ Deploy'); }
  if (j.error) {
    if (['auth', 'pending', 'denied'].includes(j.code)) onAuthFail(j.error, j.code);
    const err = new ApiError(j.error); err.code = j.code || ''; throw err;
  }
  return j.data;
}

// ---------- โหมดเดโม ----------
const DEFAULT_SETTINGS = {
  org1: 'ชื่อหน่วยงาน', org2: 'ชื่อวิทยาเขต / คณะ',
  slogan: 'คำขวัญหรือวิสัยทัศน์ของหน่วยงาน',
  footer: 'โทร 0 0000 0000 · เว็บไซต์หน่วยงาน · เพจหน่วยงาน',
  credit: 'ภาพ : ข่าว : งานประชาสัมพันธ์',
  logoId: '', thaiDigits: false, defaultPage: 'builtin-newsletter', defaultCover: 'builtin-surin-cover'
};

const demo = {
  async bootstrap() {
    return {
      me: { email: 'demo@gmail.com', name: 'ผู้ใช้เดโม', role: 'admin', credit: '' },
      settings: { ...DEFAULT_SETTINGS, ...(await kvGet('settings') || {}) },
      templates: await kvGet('templates') || [],
      rules: await kvGet('rules') || [],
      favorites: await kvGet('favorites') || [],
      fonts: await kvGet('fonts') || []
    };
  },
  async listNews() { return (await kvGet('newsIndex')) || []; },
  async createNews({ title }) {
    const doc = { id: uid('n'), title: title || 'ข่าวใหม่', status: 'ร่าง', facts: { date: todayISO() }, texts: {}, photos: [], designs: [], owner: 'demo@gmail.com', updated: new Date().toISOString() };
    await demo.saveNews(doc);
    return doc;
  },
  async getNews(id) { return kvGet('news:' + id); },
  async saveNews(doc) {
    doc.updated = new Date().toISOString();
    await kvSet('news:' + doc.id, doc);
    const idx = (await kvGet('newsIndex')) || [];
    const i = idx.findIndex(x => x.id === doc.id);
    const meta = { id: doc.id, title: doc.title, status: doc.status, eventDate: doc.facts?.date || '', updated: doc.updated, owner: doc.owner, ownerName: 'ผู้ใช้เดโม', thumb: doc.listThumb || doc.photos?.[0]?.thumb || '', posterId: i >= 0 ? idx[i].posterId : '', posterAt: i >= 0 ? idx[i].posterAt : '' };
    if (i >= 0) idx[i] = meta; else idx.unshift(meta);
    await kvSet('newsIndex', idx);
    return { updated: doc.updated };
  },
  async deleteNews(id) {
    const doc = await kvGet('news:' + id);
    if (doc) for (const p of doc.photos || []) await kvDel('img:' + p.id);
    await kvDel('news:' + id);
    await kvSet('newsIndex', ((await kvGet('newsIndex')) || []).filter(x => x.id !== id));
  },
  async uploadImage({ dataUrl }) { const id = uid('i'); await kvSet('img:' + id, dataUrl); return { id }; },
  async getImage(id) { return kvGet('img:' + id); },
  async deleteImage(id) { await kvDel('img:' + id); },
  async saveTemplate(t) {
    const list = (await kvGet('templates')) || [];
    const i = list.findIndex(x => x.id === t.id);
    if (i >= 0) list[i] = t; else list.push(t);
    await kvSet('templates', list); return t;
  },
  async deleteTemplate(id) { await kvSet('templates', ((await kvGet('templates')) || []).filter(x => x.id !== id)); },
  async saveRules(rules) { await kvSet('rules', rules); },
  async setFavorite({ kind, key, on }) {
    let f = (await kvGet('favorites')) || [];
    f = f.filter(x => !(x.kind === kind && x.key === key));
    if (on) f.push({ kind, key });
    await kvSet('favorites', f); return f;
  },
  async saveSettings(s) { await kvSet('settings', s); },
  async uploadFont({ family, loop, license, dataUrl }) {
    const meta = { id: uid('f'), family, loop, license };
    await kvSet('font:' + meta.id, dataUrl);
    const list = (await kvGet('fonts')) || [];
    list.push(meta); await kvSet('fonts', list); return meta;
  },
  async getFont(id) { return kvGet('font:' + id); },
  async saveExport() { return { id: null }; },
  async duplicateNews({ id, title }) {
    const src = await kvGet('news:' + id);
    const doc = JSON.parse(JSON.stringify(src));
    Object.assign(doc, { id: uid('n'), title: title || src.title + ' (สำเนา)', status: 'ร่าง', owner: 'demo@gmail.com' });
    await demo.saveNews(doc);
    return { id: doc.id };
  },
  async savePoster({ newsId, dataUrl }) {
    const id = uid('i'); await kvSet('img:' + id, dataUrl);
    const idx = (await kvGet('newsIndex')) || [];
    const n = idx.find(x => x.id === newsId);
    const at = new Date().toISOString();
    if (n) { if (n.posterId) await kvDel('img:' + n.posterId); n.posterId = id; n.posterAt = at; await kvSet('newsIndex', idx); }
    return { id, at };
  },
  async aiExtract() { throw new ApiError('โหมดเดโมใช้ AI ไม่ได้ — ตั้งค่า Apps Script ตาม README ก่อน หรือกรอกข้อมูลเองแล้วกด “เขียนจากแบบฟอร์ม”'); },
  async aiWrite() { throw new ApiError('โหมดเดโมใช้ AI ไม่ได้ — ใช้ปุ่ม “เขียนจากแบบฟอร์ม” แทน'); }
};

// ---------- รวม ----------
const imgCache = new Map();

export const api = {
  bootstrap: () => DEMO ? demo.bootstrap() : call('bootstrap'),
  listNews: () => DEMO ? demo.listNews() : call('listNews'),
  createNews: (p) => DEMO ? demo.createNews(p) : call('createNews', p),
  getNews: (id) => DEMO ? demo.getNews(id) : call('getNews', { id }),
  saveNews: (doc) => DEMO ? demo.saveNews(doc) : call('saveNews', { doc }),
  deleteNews: (id) => DEMO ? demo.deleteNews(id) : call('deleteNews', { id }),
  async uploadImage(p) {
    const r = DEMO ? await demo.uploadImage(p) : await call('uploadImage', p);
    imgCache.set(r.id, p.dataUrl);
    kvSet('cache:' + r.id, p.dataUrl).catch(() => {});
    return r;
  },
  // persist=false ใช้กับรูปต้นฉบับความละเอียดสูง: ไม่เก็บลงเครื่อง และลบออกจากหน่วยความจำได้หลังส่งออก
  async getImage(id, persist = true) {
    if (!id) return null;
    if (imgCache.has(id)) return imgCache.get(id);
    let d = persist ? await kvGet('cache:' + id).catch(() => null) : null;
    if (!d) {
      d = DEMO ? await demo.getImage(id) : await call('getImage', { id });
      if (d && persist) kvSet('cache:' + id, d).catch(() => {});
    }
    if (d) imgCache.set(id, d);
    return d;
  },
  async uploadOriginal(p) { const r = DEMO ? await demo.uploadImage(p) : await call('uploadImage', { ...p, orig: true }); return r; },
  forgetImage: (id) => imgCache.delete(id),
  peekImage: (id) => imgCache.get(id),
  duplicateNews: (p) => DEMO ? demo.duplicateNews(p) : call('duplicateNews', p),
  savePoster: (p) => DEMO ? demo.savePoster(p) : call('savePoster', p),
  createReport: (p) => DEMO ? Promise.reject(new ApiError('โหมดเดโมสร้าง Google Sheet ไม่ได้ — ใช้ปุ่ม “คัดลอกตาราง” แทน')) : call('createReport', p),
  reportXlsx: (id) => call('reportXlsx', { id }),
  saveReportFile: (p) => DEMO ? Promise.resolve({ id: null }) : call('saveReportFile', p),
  deleteImage: (id) => DEMO ? demo.deleteImage(id) : call('deleteImage', { id }),
  saveTemplate: (t) => DEMO ? demo.saveTemplate(t) : call('saveTemplate', { template: t }),
  deleteTemplate: (id) => DEMO ? demo.deleteTemplate(id) : call('deleteTemplate', { id }),
  saveRules: (rules) => DEMO ? demo.saveRules(rules) : call('saveRules', { rules }),
  setFavorite: (p) => DEMO ? demo.setFavorite(p) : call('setFavorite', p),
  saveSettings: (settings) => DEMO ? demo.saveSettings(settings) : call('saveSettings', { settings }),
  uploadFont: (p) => DEMO ? demo.uploadFont(p) : call('uploadFont', p),
  getFont: (id) => DEMO ? demo.getFont(id) : call('getFont', { id }),
  saveExport: (p) => DEMO ? demo.saveExport(p) : call('saveExport', p),
  aiExtract: (p) => DEMO ? demo.aiExtract(p) : call('aiExtract', p),
  aiWrite: (p) => DEMO ? demo.aiWrite(p) : call('aiWrite', p),
  listUsers: () => DEMO ? Promise.resolve([{ email: 'demo@gmail.com', name: 'ผู้ใช้เดโม', role: 'admin', fixed: true }]) : call('listUsers'),
  setUserRole: (p) => DEMO ? Promise.reject(new ApiError('โหมดเดโมจัดการผู้ใช้ไม่ได้')) : call('setUserRole', p),
  removeUser: (email) => DEMO ? Promise.reject(new ApiError('โหมดเดโมจัดการผู้ใช้ไม่ได้')) : call('removeUser', { email })
};
