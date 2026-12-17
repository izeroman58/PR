// ตัวแก้ไขหน้า: เลือก (ทีละชิ้น/หลายชิ้น) ลาก ย่อขยาย แก้ข้อความ ครอปรูป จัดกลุ่ม จัดแนว คัดลอก/วาง ย้อนกลับ
import { renderDesign, fitTexts, imgBox, clampPan } from './render.js';
import { clone, uid } from './util.js';

const CLIP_KEY = 'ns-clip';
export const CLIP_MARK = '[ทำข่าว RMUTI: วัตถุที่คัดลอก]';
const HIST_MAX = 100;

export class Editor {
  constructor(host, opts) {
    this.host = host;
    this.o = opts; // {getImg, need, onChange, onSelect, onDropPhoto, onDropFiles, onDropUrl, onPasteImage, onHist, onMode, toast}
    this.design = null;
    this.sel = null;          // ชิ้นหลัก (ใช้แสดงแผงคุณสมบัติ)
    this.sels = new Set();    // ทุกชิ้นที่เลือก
    this.crop = false;
    this.zoom = 1;
    this.multiMode = false;   // โหมดเลือกหลายชิ้นบนมือถือ (กดค้าง)
    this.hists = new WeakMap();
    this.H = { hist: [], hi: -1 };
    host.innerHTML = '<div class="vp"><div class="pw"></div></div>';
    this.vp = host.querySelector('.vp');
    this.pw = host.querySelector('.pw');
    this.ptrs = new Map();
    this.bind();
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.vp);
  }

  // ---------- โหลด / ประวัติ (แยกต่อหน้า) ----------
  load(design) {
    this.design = design;
    this.sel = null; this.sels.clear(); this.crop = false;
    let h = this.hists.get(design);
    if (!h) { h = { hist: [clone(design)], hi: 0 }; this.hists.set(design, h); }
    this.H = h;
    this.render();
    this.emitSel();
    this.emitHist();
  }
  get canUndo() { return this.H.hi > 0; }
  get canRedo() { return this.H.hi < this.H.hist.length - 1; }
  emitHist() { this.o.onHist && this.o.onHist(this.canUndo, this.canRedo); }
  emitSel() { this.o.onSelect && this.o.onSelect(this.el()); }

  el(id = this.sel) { return this.design && this.design.elements.find(e => e.id === id); }
  selected() { return this.design ? this.design.elements.filter(e => this.sels.has(e.id)) : []; }
  movable() { return this.selected().filter(e => !e.lock); }
  get count() { return this.sels.size; }

  ctx() { return { edit: true, getImg: this.o.getImg, need: this.o.need }; }

  render() {
    if (!this.design) { this.pw.innerHTML = ''; return; }
    [...this.sels].forEach(id => { if (!this.el(id)) this.sels.delete(id); });
    if (this.sel && !this.el(this.sel)) this.sel = [...this.sels][0] || null;
    const page = renderDesign(this.design, this.ctx());
    this.pw.innerHTML = '';
    this.pw.appendChild(page);
    this.page = page;
    this.guides = document.createElement('div');
    this.guides.className = 'guides';
    page.appendChild(this.guides);
    this.overlay = document.createElement('div');
    this.overlay.className = 'selbox';
    page.appendChild(this.overlay);
    this.fit();
    fitTexts(page, this.design);
    document.fonts && document.fonts.ready.then(() => { if (this.page === page) fitTexts(page, this.design); });
    this.drawSel();
  }

  fit() {
    if (!this.design || !this.page) return;
    const r = this.vp.getBoundingClientRect();
    const pad = r.width < 600 ? 16 : 40;
    const base = Math.min((r.width - pad) / this.design.w, (r.height - pad) / this.design.h);
    this.scale = Math.max(0.05, base * this.zoom);
    this.page.style.transform = `scale(${this.scale})`;
    this.pw.style.width = this.design.w * this.scale + 'px';
    this.pw.style.height = this.design.h * this.scale + 'px';
    this.drawSel();
  }

  setZoom(z) { this.zoom = Math.max(0.5, Math.min(4, z)); this.fit(); }

  bbox(els) {
    if (!els.length) return null;
    const x = Math.min(...els.map(e => e.x)), y = Math.min(...els.map(e => e.y));
    const r = Math.max(...els.map(e => e.x + e.w)), b = Math.max(...els.map(e => e.y + e.h));
    return { x, y, w: r - x, h: b - y };
  }

  drawSel() {
    const ov = this.overlay;
    if (!ov) return;
    const k = 1 / (this.scale || 1);
    const els = this.selected();
    this.page.querySelectorAll('.el.insel').forEach(n => n.classList.remove('insel'));
    if (!els.length) { ov.style.display = 'none'; return; }
    ov.classList.toggle('crop', this.crop);
    ov.classList.toggle('multi', els.length > 1);
    if (els.length === 1) {
      const el = els[0];
      Object.assign(ov.style, {
        display: 'block', left: el.x + 'px', top: el.y + 'px', width: el.w + 'px', height: el.h + 'px',
        transform: el.rot ? `rotate(${el.rot}deg)` : '', borderWidth: 2 * k + 'px'
      });
      ov.innerHTML = el.lock ? `<em class="lk" style="font-size:${14 * k}px">🔒</em>` : ['nw', 'ne', 'sw', 'se'].map(h => `<i class="hd ${h}" data-h="${h}" style="width:${16 * k}px;height:${16 * k}px;margin:${-8 * k}px"></i>`).join('');
      return;
    }
    // หลายชิ้น: กรอบรวม + เส้นบาง ๆ รอบแต่ละชิ้น
    const b = this.bbox(els);
    Object.assign(ov.style, { display: 'block', left: b.x + 'px', top: b.y + 'px', width: b.w + 'px', height: b.h + 'px', transform: '', borderWidth: 2 * k + 'px' });
    ov.innerHTML = els.map(e => `<b class="mb${e.lock ? ' lk' : ''}" style="left:${e.x - b.x}px;top:${e.y - b.y}px;width:${e.w}px;height:${e.h}px;border-width:${1.5 * k}px"></b>`).join('') +
      `<span class="cnt" style="font-size:${13 * k}px;padding:${2 * k}px ${8 * k}px;top:${-26 * k}px">${els.length} ชิ้น${this.isGroup() ? ' · กลุ่ม' : ''}</span>`;
  }

  // ขยายการเลือกให้ครอบทั้งกลุ่ม
  withGroup(id) {
    const el = this.el(id);
    if (!el || !el.g) return [id];
    return this.design.elements.filter(e => e.g === el.g).map(e => e.id);
  }
  isGroup() {
    const els = this.selected();
    return els.length > 1 && els[0].g && els.every(e => e.g === els[0].g) && this.design.elements.filter(e => e.g === els[0].g).length === els.length;
  }

  select(id, mode) {
    if (this.editing) this.endEdit();
    if (!id) { this.sels.clear(); this.sel = null; }
    else if (mode === 'toggle') {
      const ids = this.withGroup(id);
      if (this.sels.has(id)) { ids.forEach(i => this.sels.delete(i)); if (ids.includes(this.sel)) this.sel = [...this.sels][0] || null; }
      else { ids.forEach(i => this.sels.add(i)); this.sel = id; }
    } else if (mode === 'add') { this.withGroup(id).forEach(i => this.sels.add(i)); this.sel = id; }
    else { this.sels = new Set(this.withGroup(id)); this.sel = id; }
    if (this.sels.size !== 1 || this.el()?.type !== 'image') this.crop = false;
    this.drawSel();
    this.emitSel();
  }
  selectIds(ids) {
    if (this.editing) this.endEdit();
    const all = new Set();
    ids.forEach(id => this.withGroup(id).forEach(i => all.add(i)));
    this.sels = all; this.sel = ids[0] || null; this.crop = false;
    this.drawSel(); this.emitSel();
  }
  selectAll() { this.selectIds(this.design.elements.filter(e => !e.deco && !e.hidden && !e.lock).map(e => e.id)); }

  setMultiMode(on) {
    this.multiMode = !!on;
    this.o.onMode && this.o.onMode(this.multiMode);
  }

  commit(rerender = true) {
    const H = this.H;
    H.hist = H.hist.slice(0, H.hi + 1);
    H.hist.push(clone(this.design));
    if (H.hist.length > HIST_MAX) H.hist.shift();
    H.hi = H.hist.length - 1;
    if (rerender) this.render(); else this.drawSel();
    this.o.onChange && this.o.onChange();
    this.emitSel();
    this.emitHist();
  }
  // แก้ขั้นล่าสุดโดยไม่เพิ่มขั้นย้อนกลับ (เช่น ยืดกรอบข้อความหลังเปลี่ยนขนาด)
  amend() {
    this.H.hist[this.H.hi] = clone(this.design);
    this.o.onChange && this.o.onChange();
    this.drawSel(); this.emitSel();
  }

  undo() { if (this.canUndo) { this.H.hi--; this.restore(); } }
  redo() { if (this.canRedo) { this.H.hi++; this.restore(); } }
  restore() {
    if (this.editing) { this.editing.tt.blur(); this.editing = null; }
    const d = clone(this.H.hist[this.H.hi]);
    Object.keys(this.design).forEach(k => delete this.design[k]);
    Object.assign(this.design, d);
    this.render();
    this.o.onChange && this.o.onChange();
    this.emitSel();
    this.emitHist();
  }
  // เปลี่ยนทั้งหน้า (เช่น เปลี่ยนเทมเพลต) แบบย้อนกลับได้
  replace(nd) {
    Object.keys(this.design).forEach(k => delete this.design[k]);
    Object.assign(this.design, clone(nd));
    this.sels.clear(); this.sel = null; this.crop = false;
    this.commit();
  }

  update(fn, id) {
    const els = id ? [this.el(id)].filter(Boolean) : this.selected();
    if (!els.length) return;
    els.forEach(el => { fn(el); if (el.type === 'image') clampPan(el); });
    this.commit();
  }

  updatePage(fn) { fn(this.design); this.commit(); }

  add(type) {
    const d = this.design;
    const w = Math.round(d.w * 0.5), h = type === 'text' ? Math.round(d.h * 0.06) : Math.round(d.h * 0.2);
    const el = { id: uid('e'), type, x: Math.round((d.w - w) / 2), y: Math.round((d.h - h) / 2), w, h, s: {} };
    if (type === 'text') { el.text = 'พิมพ์ข้อความ'; el.s = { font: 'Sarabun', size: Math.round(d.w / 30), color: '#1b1d21', autoFit: true }; }
    if (type === 'image') { el.img = null; el.ph = 'ใส่รูป'; }
    if (type === 'shape') { el.s = { fill: '#f26b1d', radius: 12 }; }
    d.elements.push(el);
    this.sels = new Set([el.id]); this.sel = el.id;
    this.commit();
    return el;
  }
  addText(text, pt) {
    const el = this.add('text');
    el.text = text.slice(0, 3000);
    if (pt) { el.x = Math.round(pt.x - el.w / 2); el.y = Math.round(pt.y - el.h / 2); }
    this.amend(); this.render();
    if (this.growText(el.id)) this.amend();
  }
  // วางรูปใหม่ ณ จุดที่ปล่อย (กว้าง 40% ของหน้า ตามสัดส่วนรูป)
  addImageAt(pt, photo) {
    const d = this.design;
    const w = Math.round(d.w * 0.4), h = Math.round(w * (photo.h / photo.w || 0.66));
    const cx = pt ? pt.x : d.w / 2, cy = pt ? pt.y : d.h / 2;
    const el = { id: uid('e'), type: 'image', x: Math.round(Math.max(0, Math.min(d.w - w, cx - w / 2))), y: Math.round(Math.max(0, Math.min(d.h - h, cy - h / 2))), w, h, s: {}, img: { id: photo.id, w: photo.w, h: photo.h, ox: 0, oy: 0, z: 1 } };
    d.elements.push(el);
    this.sels = new Set([el.id]); this.sel = el.id;
    this.commit();
  }

  remove() {
    const els = this.selected();
    if (!els.length) return;
    const locked = els.filter(e => e.lock).length;
    const ids = new Set(els.filter(e => !e.lock).map(e => e.id));
    if (!ids.size) { this.say('ชิ้นที่เลือกถูกล็อกอยู่ ปลดล็อกก่อนจึงลบได้'); return; }
    this.design.elements = this.design.elements.filter(e => !ids.has(e.id));
    this.sels.clear(); this.sel = null; this.commit();
    if (locked) this.say(`ข้ามชิ้นที่ล็อกไว้ ${locked} ชิ้น`);
  }

  // ทำซ้ำ / คัดลอก / วาง (กลุ่มที่ทำซ้ำได้รหัสกลุ่มใหม่)
  cloneEls(src, dx, dy) {
    const gmap = {};
    return src.map(e => {
      const c = clone(e); c.id = uid('e'); c.x += dx; c.y += dy; c.lock = false;
      if (c.g) c.g = gmap[c.g] || (gmap[c.g] = uid('g'));
      return c;
    });
  }
  duplicate() {
    const src = this.selected(); if (!src.length) return;
    const cs = this.cloneEls(src, 20, 20);
    this.design.elements.push(...cs);
    this.sels = new Set(cs.map(c => c.id)); this.sel = cs[0].id; this.commit();
  }
  copy() {
    const src = this.selected(); if (!src.length) return false;
    try { localStorage.setItem(CLIP_KEY, JSON.stringify({ t: Date.now(), els: src })); } catch (e) { this.clipMem = src; }
    this.say(`คัดลอก ${src.length} ชิ้นแล้ว`);
    return true;
  }
  cut() { if (this.copy()) this.remove(); }
  hasClip() { try { return !!localStorage.getItem(CLIP_KEY) || !!this.clipMem; } catch (e) { return !!this.clipMem; } }
  paste() {
    let els;
    try { els = JSON.parse(localStorage.getItem(CLIP_KEY) || 'null')?.els; } catch (e) { }
    els = els || this.clipMem;
    if (!els || !els.length) { this.say('ยังไม่ได้คัดลอกอะไร'); return; }
    // ถ้าวางในหน้าเดิมให้เยื้องไปเล็กน้อย ถ้าวางข้ามหน้าให้วางตำแหน่งเดิม แต่ไม่ให้หลุดหน้า
    const same = els.some(e => this.design.elements.some(x => x.x === e.x && x.y === e.y && x.w === e.w));
    const off = same ? 20 : 0;
    const cs = this.cloneEls(els, off, off).map(c => {
      c.x = Math.max(-c.w / 2, Math.min(this.design.w - c.w / 2, c.x)); c.y = Math.max(-c.h / 2, Math.min(this.design.h - c.h / 2, c.y));
      return c;
    });
    cs.forEach(c => { if (c.img && c.img.id) this.o.need && this.o.need(c.img.id); });
    this.design.elements.push(...cs);
    this.sels = new Set(cs.map(c => c.id)); this.sel = cs[0].id; this.commit();
    try { localStorage.setItem(CLIP_KEY, JSON.stringify({ t: Date.now(), els: els.map(e => ({ ...e, x: e.x + off, y: e.y + off })) })); } catch (e) { }
  }

  group() {
    const els = this.selected();
    if (els.length < 2) { this.say('เลือกอย่างน้อย 2 ชิ้นก่อนจัดกลุ่ม'); return; }
    const g = uid('g'); els.forEach(e => { e.g = g; }); this.commit(false);
    this.say('จัดกลุ่มแล้ว คลิกชิ้นใดก็เลือกทั้งกลุ่ม');
  }
  ungroup() {
    const els = this.selected().filter(e => e.g);
    if (!els.length) { this.say('ไม่มีกลุ่มในชิ้นที่เลือก'); return; }
    els.forEach(e => { delete e.g; }); this.commit(false);
    this.say('แยกกลุ่มแล้ว');
  }
  toggleLock() {
    const els = this.selected(); if (!els.length) return;
    const lock = !els.every(e => e.lock);
    els.forEach(e => { e.lock = lock; });
    this.commit();
  }

  // ลำดับชั้น ใช้ได้ทั้งชิ้นเดียวและหลายชิ้น
  order(dir) {
    const a = this.design.elements;
    const ids = this.sels; if (!ids.size) return;
    const pick = a.filter(e => ids.has(e.id)), rest = a.filter(e => !ids.has(e.id));
    if (dir === 'front') this.design.elements = rest.concat(pick);
    else if (dir === 'back') this.design.elements = pick.concat(rest);
    else {
      const idx = a.map((e, i) => ids.has(e.id) ? i : -1).filter(i => i >= 0);
      if (dir === 'up') { for (let j = idx.length - 1; j >= 0; j--) { const i = idx[j]; if (i < a.length - 1 && !ids.has(a[i + 1].id)) [a[i], a[i + 1]] = [a[i + 1], a[i]]; } }
      else { for (const i of idx) { if (i > 0 && !ids.has(a[i - 1].id)) [a[i], a[i - 1]] = [a[i - 1], a[i]]; } }
    }
    this.commit();
  }

  // จัดแนว: หลายชิ้น = เทียบกรอบรวม, ชิ้นเดียวหรือกลุ่มเดียว = เทียบหน้า
  align(kind) {
    const els = this.movable(); if (!els.length) return;
    const unit = els.length === 1 || this.isGroup();
    const ref = unit ? { x: 0, y: 0, w: this.design.w, h: this.design.h } : this.bbox(els);
    const move = (e, dx, dy) => { e.x = Math.round(e.x + dx); e.y = Math.round(e.y + dy); };
    if (unit) {
      const b = this.bbox(els);
      const dx = { left: ref.x - b.x, center: ref.x + (ref.w - b.w) / 2 - b.x, right: ref.x + ref.w - b.w - b.x }[kind] || 0;
      const dy = { top: ref.y - b.y, middle: ref.y + (ref.h - b.h) / 2 - b.y, bottom: ref.y + ref.h - b.h - b.y }[kind] || 0;
      els.forEach(e => move(e, dx, dy));
    } else {
      els.forEach(e => {
        const dx = { left: ref.x - e.x, center: ref.x + (ref.w - e.w) / 2 - e.x, right: ref.x + ref.w - e.w - e.x }[kind] || 0;
        const dy = { top: ref.y - e.y, middle: ref.y + (ref.h - e.h) / 2 - e.y, bottom: ref.y + ref.h - e.h - e.y }[kind] || 0;
        move(e, dx, dy);
      });
    }
    this.commit();
  }
  distribute(axis) {
    const els = this.movable();
    if (els.length < 3) { this.say('เลือกอย่างน้อย 3 ชิ้นเพื่อกระจายระยะเท่ากัน'); return; }
    const P = axis === 'h' ? 'x' : 'y', S = axis === 'h' ? 'w' : 'h';
    els.sort((a, b) => a[P] - b[P]);
    const first = els[0], last = els[els.length - 1];
    const total = els.reduce((s, e) => s + e[S], 0);
    const gap = (last[P] + last[S] - first[P] - total) / (els.length - 1);
    let pos = first[P];
    els.forEach(e => { e[P] = Math.round(pos); pos += e[S] + gap; });
    this.commit();
  }

  setCrop(on) { this.crop = !!on && this.sels.size === 1 && this.el()?.type === 'image'; this.drawSel(); this.emitSel(); }

  // ยืดกรอบข้อความให้พอดีเนื้อหา (ใช้เมื่อปิดการย่ออัตโนมัติ)
  growText(id = this.sel) {
    const el = this.el(id);
    if (!el || el.type !== 'text' || (el.s && el.s.autoFit) || !this.page) return false;
    const n = this.page.querySelector(`.el[data-id="${CSS.escape(el.id)}"] .tx`);
    if (!n) return false;
    const cs = getComputedStyle(n);
    const need = Math.ceil(n.firstChild.scrollHeight + parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + 2);
    if (need <= el.h) return false;
    el.h = need;
    this.liveBox(el);
    return true;
  }
  // ขนาดตัวอักษรที่แสดงจริง (หลังย่ออัตโนมัติ)
  shownSize(id = this.sel) {
    const n = this.page && this.page.querySelector(`.el[data-id="${CSS.escape(id || '')}"] .tx`);
    return n ? Math.round(parseFloat(n.style.fontSize)) : null;
  }

  say(m) { this.o.toast && this.o.toast(m); }

  // ---------- การแก้ข้อความ ----------
  startEdit(id) {
    const el = this.el(id);
    if (!el || el.type !== 'text' || el.lock) return;
    const tt = this.page.querySelector(`.el[data-id="${CSS.escape(id)}"] .tt`);
    if (!tt) return;
    this.sels = new Set([id]); this.sel = id; this.drawSel();
    this.editing = { id, tt };
    if (tt.classList.contains('empty')) { tt.textContent = ''; tt.classList.remove('empty'); }
    try { tt.contentEditable = 'plaintext-only'; } catch (e) { tt.contentEditable = 'true'; }
    if (tt.contentEditable !== 'plaintext-only') tt.contentEditable = 'true';
    tt.closest('.el').classList.add('editing');
    tt.focus();
    const r = document.createRange(); r.selectNodeContents(tt);
    const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    tt.addEventListener('blur', () => this.endEdit(), { once: true });
    tt.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); tt.blur(); } e.stopPropagation(); });
  }

  endEdit() {
    const ed = this.editing; if (!ed) return;
    this.editing = null;
    const el = this.el(ed.id);
    if (el) { el.text = ed.tt.innerText.replace(/\n+$/, ''); }
    this.commit();
    if (el && this.growText(el.id)) this.amend();
  }

  // ---------- พิกัด ----------
  toPage(cx, cy) {
    const r = this.page.getBoundingClientRect();
    return { x: (cx - r.left) / this.scale, y: (cy - r.top) / this.scale };
  }

  // ---------- เมาส์และนิ้ว ----------
  bind() {
    const vp = this.vp, pw = this.pw;
    vp.addEventListener('pointerdown', e => this.down(e));
    window.addEventListener('pointermove', e => this.move(e));
    window.addEventListener('pointerup', e => this.up(e));
    window.addEventListener('pointercancel', e => this.up(e));
    pw.addEventListener('dblclick', e => {
      const n = e.target.closest('.el'); if (!n) return;
      const el = this.el(n.dataset.id);
      if (el?.type === 'text') this.startEdit(el.id);
      if (el?.type === 'image' && el.img) { this.select(el.id); this.setCrop(true); }
    });
    // ลากวาง: รูปจากแผงรูปภาพ, ไฟล์จากเครื่อง, หรือรูปจากเว็บอื่น
    const accepts = dt => dt && [...dt.types].some(t => t === 'text/x-photo' || t === 'Files' || t === 'text/uri-list' || t === 'text/html');
    vp.addEventListener('dragover', e => { if (accepts(e.dataTransfer)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; this.hoverDrop(e); } });
    vp.addEventListener('dragleave', e => { if (!vp.contains(e.relatedTarget)) this.hoverDrop(null); });
    vp.addEventListener('drop', e => {
      const dt = e.dataTransfer;
      this.hoverDrop(null);
      if (!accepts(dt) || !this.design) return;
      e.preventDefault();
      const slot = this.slotAt(e.clientX, e.clientY);
      const pt = this.toPage(e.clientX, e.clientY);
      const pid = dt.getData('text/x-photo');
      if (pid) { if (slot) this.o.onDropPhoto && this.o.onDropPhoto(slot, pid); else this.o.onDropPhoto && this.o.onDropPhoto(null, pid, pt); return; }
      const files = [...(dt.files || [])].filter(f => /^image\//.test(f.type));
      if (files.length) { this.o.onDropFiles && this.o.onDropFiles(files, slot, pt); return; }
      if (dt.files && dt.files.length) { this.say('รองรับเฉพาะไฟล์รูป JPG หรือ PNG'); return; }
      let url = (dt.getData('text/uri-list') || '').split('\n').find(l => l && !l.startsWith('#'));
      const html = dt.getData('text/html');
      const m = html && /<img[^>]+src=["']([^"']+)["']/i.exec(html);
      if (m) url = m[1].replace(/&amp;/g, '&');
      if (url) this.o.onDropUrl && this.o.onDropUrl(url, slot, pt);
    });
    pw.addEventListener('wheel', e => {
      const el = this.el();
      if (this.crop && el?.img) { e.preventDefault(); el.img.z = Math.max(1, Math.min(5, (el.img.z || 1) * (e.deltaY < 0 ? 1.06 : 0.94))); clampPan(el); this.liveImg(el); this.wheelT && clearTimeout(this.wheelT); this.wheelT = setTimeout(() => this.commit(), 300); }
    }, { passive: false });
    vp.addEventListener('contextmenu', e => this.ctxMenu(e));
    document.addEventListener('keydown', e => this.key(e));
    document.addEventListener('copy', e => this.onCopy(e, false));
    document.addEventListener('cut', e => this.onCopy(e, true));
    document.addEventListener('paste', e => this.onPaste(e));
  }

  active() { return this.design && this.host.offsetParent && !document.querySelector('.modal-wrap'); }
  typing(t) { return t && (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName)); }

  // ช่องรูปที่อยู่ใต้ตำแหน่งนี้ (ข้ามภาพตกแต่งของเทมเพลต)
  slotAt(x, y) {
    const n = document.elementsFromPoint(x, y).map(n => n.closest && n.closest('.el-image')).find(n => n && this.pw.contains(n));
    if (!n) return null;
    const el = this.el(n.dataset.id);
    return el && !el.src && !el.deco ? el.id : null;
  }
  hoverDrop(e) {
    this.pw.querySelectorAll('.drop-on').forEach(n => n.classList.remove('drop-on'));
    this.vp.classList.toggle('dropping', !!e);
    if (e) { const id = this.slotAt(e.clientX, e.clientY); const n = id && this.pw.querySelector(`.el[data-id="${CSS.escape(id)}"]`); if (n) n.classList.add('drop-on'); }
  }

  down(e) {
    this.closeMenu();
    if (!this.design || !this.page) return;
    if (e.button === 2) return;
    if (this.editing && e.target.closest('.editing')) return;
    const h = e.target.closest('.hd');
    const n = e.target.closest('.el');
    this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.drag && this.drag.mode === 'pan' && this.ptrs.size === 2) {
      const [a, b] = [...this.ptrs.values()];
      this.drag.pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), z: this.el(this.drag.id).img.z || 1 };
      return;
    }
    if (h) {
      const el = this.el();
      this.drag = { mode: 'resize', h: h.dataset.h, id: el.id, sx: e.clientX, sy: e.clientY, o: { x: el.x, y: el.y, w: el.w, h: el.h }, moved: false };
      e.preventDefault(); return;
    }
    const touch = e.pointerType !== 'mouse';
    if (!n || !this.pw.contains(n)) {
      if (this.editing) this.endEdit();
      // เมาส์: ลากบนพื้นที่ว่างเพื่อตีกรอบเลือก
      if (!touch && e.button === 0) {
        this.drag = { mode: 'marq', sx: e.clientX, sy: e.clientY, add: e.shiftKey || e.ctrlKey || e.metaKey, moved: false };
        e.preventDefault();
      } else if (this.multiMode) this.setMultiMode(false);
      if (!(e.shiftKey || e.ctrlKey || e.metaKey)) this.select(null);
      return;
    }
    const id = n.dataset.id, el = this.el(id);
    if (!el) return;
    const toggleKey = e.shiftKey || e.ctrlKey || e.metaKey;
    const inSel = this.sels.has(id);
    const wasSel = inSel && this.sels.size === 1;
    let toggleOnClick = false;
    if (toggleKey || this.multiMode) {
      if (!inSel) this.select(id, 'add'); else toggleOnClick = true;
    } else if (!inSel) this.select(id);
    else if (this.sel !== id) { this.sel = id; this.emitSel(); }
    // มือถือ: กดค้างเพื่อเข้าโหมดเลือกหลายชิ้น
    if (touch && !this.multiMode) {
      clearTimeout(this.lpT);
      this.lpT = setTimeout(() => {
        if (this.drag && !this.drag.moved && this.drag.id === id) {
          this.drag = null;
          this.setMultiMode(true);
          this.select(id, 'add');
          navigator.vibrate && navigator.vibrate(30);
        }
      }, 480);
    }
    const els = this.movable();
    if (!els.length && !(this.crop && el.img)) { if (touch) this.drag = { mode: 'none', id, sx: e.clientX, sy: e.clientY, moved: false }; return; }
    e.preventDefault();
    if (this.crop && el.type === 'image' && el.img) {
      this.drag = { mode: 'pan', id, sx: e.clientX, sy: e.clientY, o: { ox: el.img.ox || 0, oy: el.img.oy || 0 }, moved: false };
    } else {
      this.drag = { mode: 'move', id, sx: e.clientX, sy: e.clientY, o: els.map(x => ({ id: x.id, x: x.x, y: x.y })), moved: false, wasSel, toggleOnClick, noSnap: e.altKey };
    }
  }

  move(e) {
    if (this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = this.drag; if (!d) return;
    const k = 1 / this.scale;
    const dx = (e.clientX - d.sx) * k, dy = (e.clientY - d.sy) * k;
    if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 4) { if (!d.moved) clearTimeout(this.lpT); d.moved = true; }
    if (!d.moved) return;
    if (d.mode === 'marq') { this.drawMarq(d, e); return; }
    if (d.mode === 'none') return;
    if (d.mode === 'move') {
      const els = d.o.map(o => ({ o, el: this.el(o.id) })).filter(x => x.el);
      let mx = dx, my = dy;
      if (!d.noSnap && !e.altKey) { const s = this.snap(els.map(({ o, el }) => ({ x: o.x + dx, y: o.y + dy, w: el.w, h: el.h })), new Set(d.o.map(o => o.id))); mx += s.dx; my += s.dy; }
      else this.drawGuides([]);
      els.forEach(({ o, el }) => { el.x = Math.round(o.x + mx); el.y = Math.round(o.y + my); this.liveBox(el, true); });
      this.drawSel();
      return;
    }
    const el = this.el(d.id); if (!el) return;
    if (d.mode === 'resize') {
      let { x, y, w, h } = d.o;
      if (d.h.includes('e')) w += dx; if (d.h.includes('s')) h += dy;
      if (d.h.includes('w')) { x += dx; w -= dx; } if (d.h.includes('n')) { y += dy; h -= dy; }
      // Shift = คงสัดส่วน
      if (e.shiftKey && d.o.w && d.o.h) { const r = d.o.w / d.o.h; if (w / h > r) w = h * r; else h = w / r; if (d.h.includes('w')) x = d.o.x + d.o.w - w; if (d.h.includes('n')) y = d.o.y + d.o.h - h; }
      el.x = Math.round(x); el.y = Math.round(y); el.w = Math.round(Math.max(20, w)); el.h = Math.round(Math.max(20, h));
      if (el.type === 'image') clampPan(el);
      this.liveBox(el);
    } else if (d.mode === 'pan') {
      if (d.pinch && this.ptrs.size >= 2) {
        const [a, b] = [...this.ptrs.values()];
        el.img.z = Math.max(1, Math.min(5, d.pinch.z * Math.hypot(a.x - b.x, a.y - b.y) / d.pinch.d));
      } else {
        el.img.ox = d.o.ox + dx; el.img.oy = d.o.oy + dy;
      }
      clampPan(el);
      this.liveImg(el);
    }
  }

  up(e) {
    this.ptrs.delete(e.pointerId);
    clearTimeout(this.lpT);
    const d = this.drag; if (!d) return;
    if (d.mode === 'pan' && this.ptrs.size > 0) return;
    this.drag = null;
    this.drawGuides([]);
    if (d.mode === 'marq') { this.endMarq(d, e); return; }
    if (d.mode === 'none') return;
    if (d.moved) this.commit();
    else if (d.mode === 'move') {
      if (d.toggleOnClick) { this.select(d.id, 'toggle'); if (this.multiMode && !this.sels.size) this.setMultiMode(false); return; }
      if (d.wasSel && !this.multiMode) {
        const el = this.el(d.id);
        if (el?.type === 'text') this.startEdit(el.id);
        else if (el?.type === 'image' && el.img) this.setCrop(!this.crop);
      }
    }
  }

  // ---------- กรอบเลือกด้วยเมาส์ ----------
  drawMarq(d, e) {
    if (!this.marq) { this.marq = document.createElement('div'); this.marq.className = 'marq'; document.body.appendChild(this.marq); }
    const x = Math.min(d.sx, e.clientX), y = Math.min(d.sy, e.clientY);
    Object.assign(this.marq.style, { left: x + 'px', top: y + 'px', width: Math.abs(e.clientX - d.sx) + 'px', height: Math.abs(e.clientY - d.sy) + 'px' });
  }
  endMarq(d, e) {
    if (this.marq) { this.marq.remove(); this.marq = null; }
    if (!d.moved) return;
    const a = this.toPage(d.sx, d.sy), b = this.toPage(e.clientX, e.clientY);
    const r = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), x2: Math.max(a.x, b.x), y2: Math.max(a.y, b.y) };
    const hit = this.design.elements.filter(el => !el.deco && !el.hidden && !el.lock && el.x < r.x2 && el.x + el.w > r.x && el.y < r.y2 && el.y + el.h > r.y).map(el => el.id);
    if (d.add) hit.forEach(id => this.sels.add(id));
    this.selectIds(d.add ? [...this.sels] : hit);
  }

  // ---------- เส้นช่วยจัดแนว ----------
  snap(boxes, skip) {
    const b = this.bbox(boxes);
    const th = 7 / this.scale;
    const D = this.design;
    const xs = [0, D.w / 2, D.w], ys = [0, D.h / 2, D.h];
    D.elements.forEach(o => {
      if (skip.has(o.id) || o.hidden || o.deco) return;
      xs.push(o.x, o.x + o.w / 2, o.x + o.w); ys.push(o.y, o.y + o.h / 2, o.y + o.h);
    });
    const best = (edges, cands) => {
      let m = null;
      edges.forEach(v => cands.forEach(c => { const dd = c - v; if (Math.abs(dd) < th && (!m || Math.abs(dd) < Math.abs(m.d))) m = { d: dd, at: c }; }));
      return m;
    };
    const sx = best([b.x, b.x + b.w / 2, b.x + b.w], xs);
    const sy = best([b.y, b.y + b.h / 2, b.y + b.h], ys);
    const lines = [];
    if (sx) lines.push({ v: true, at: sx.at });
    if (sy) lines.push({ v: false, at: sy.at });
    this.drawGuides(lines);
    return { dx: sx ? sx.d : 0, dy: sy ? sy.d : 0 };
  }
  drawGuides(lines) {
    if (!this.guides) return;
    const k = Math.max(1, 1 / (this.scale || 1));
    this.guides.innerHTML = lines.map(l => l.v
      ? `<i style="left:${l.at - k / 2}px;top:0;width:${k}px;height:100%"></i>`
      : `<i style="top:${l.at - k / 2}px;left:0;height:${k}px;width:100%"></i>`).join('');
  }

  liveBox(el, noSel) {
    const n = this.page.querySelector(`.el[data-id="${CSS.escape(el.id)}"]`);
    if (n) Object.assign(n.style, { left: el.x + 'px', top: el.y + 'px', width: el.w + 'px', height: el.h + 'px' });
    if (el.type === 'image') this.liveImg(el);
    if (!noSel) this.drawSel();
  }

  liveImg(el) {
    const im = this.page.querySelector(`.el[data-id="${CSS.escape(el.id)}"] img`);
    const b = imgBox(el);
    if (im && b && !el.src) Object.assign(im.style, { left: b.left + 'px', top: b.top + 'px', width: b.W + 'px', height: b.H + 'px' });
  }

  // ---------- คัดลอก / วาง ผ่านคลิปบอร์ดของระบบ ----------
  onCopy(e, isCut) {
    if (!this.active() || this.typing(e.target) || !this.sels.size) return;
    const s = getSelection(); if (s && String(s).length) return;
    if (isCut) this.cut(); else this.copy();
    e.clipboardData && e.clipboardData.setData('text/plain', CLIP_MARK);
    e.preventDefault();
    this.copiedByEvent = true;
  }
  onPaste(e) {
    if (!this.active() || this.typing(e.target)) return;
    const cd = e.clipboardData;
    const file = cd && [...cd.items || []].map(i => i.kind === 'file' && /^image\//.test(i.type) ? i.getAsFile() : null).find(Boolean);
    e.preventDefault();
    if (file) { const el = this.el(); const slot = this.sels.size === 1 && el?.type === 'image' && !el.src && !el.deco ? el.id : null; this.o.onPasteImage && this.o.onPasteImage(file, slot); return; }
    const text = cd ? cd.getData('text/plain') : '';
    if (!text || text === CLIP_MARK || (this.hasClip() && !text.trim())) { this.paste(); return; }
    this.addText(text.trim());
    this.say('วางข้อความเป็นกล่องข้อความใหม่');
  }

  // ---------- เมนูคลิกขวา ----------
  ctxMenu(e) {
    if (!this.design || this.editing) return;
    e.preventDefault();
    const n = e.target.closest('.el');
    if (n && this.pw.contains(n) && !this.sels.has(n.dataset.id)) this.select(n.dataset.id);
    if (!n && !this.sels.size) this.select(null);
    const has = this.sels.size > 0, many = this.sels.size > 1, grouped = this.selected().some(x => x.g);
    const locked = has && this.selected().every(x => x.lock);
    const items = has ? [
      ['copy', 'คัดลอก', 'Ctrl+C'], ['cut', 'ตัด', 'Ctrl+X'], ['paste', 'วาง', 'Ctrl+V'], ['dup', 'ทำซ้ำ', 'Ctrl+D'], ['del', 'ลบ', 'Delete'], '-',
      many ? ['group', 'จัดกลุ่ม', 'Ctrl+G'] : null, grouped ? ['ungroup', 'แยกกลุ่ม', 'Ctrl+Shift+G'] : null,
      ['lock', locked ? 'ปลดล็อก' : 'ล็อก', 'Ctrl+L'], '-', ['front', 'นำไปหน้าสุด', 'Ctrl+]'], ['back', 'ส่งไปหลังสุด', 'Ctrl+['], '-',
      ['center', 'กึ่งกลางแนวนอน', ''], ['middle', 'กึ่งกลางแนวตั้ง', '']
    ] : [['paste', 'วาง', 'Ctrl+V'], ['all', 'เลือกทั้งหมด', 'Ctrl+A']];
    this.closeMenu();
    const m = document.createElement('div');
    m.className = 'ctxmenu';
    m.innerHTML = items.filter(Boolean).map(it => it === '-' ? '<hr>' : `<button data-a="${it[0]}" ${it[0] === 'paste' && !this.hasClip() ? 'disabled' : ''}><span>${it[1]}</span><kbd>${it[2]}</kbd></button>`).join('');
    document.body.appendChild(m);
    const r = m.getBoundingClientRect();
    m.style.left = Math.min(e.clientX, innerWidth - r.width - 8) + 'px';
    m.style.top = Math.min(e.clientY, innerHeight - r.height - 8) + 'px';
    m.onclick = ev => { const b = ev.target.closest('button'); if (!b) return; this.closeMenu(); this.run(b.dataset.a); };
    this.menu = m;
    setTimeout(() => document.addEventListener('pointerdown', this._cm = ev => { if (!m.contains(ev.target)) this.closeMenu(); }), 0);
  }
  closeMenu() { if (this.menu) { this.menu.remove(); this.menu = null; document.removeEventListener('pointerdown', this._cm); } }

  run(a) {
    ({
      copy: () => this.copy(), cut: () => this.cut(), paste: () => this.paste(), dup: () => this.duplicate(), del: () => this.remove(),
      group: () => this.group(), ungroup: () => this.ungroup(), lock: () => this.toggleLock(), front: () => this.order('front'), back: () => this.order('back'),
      all: () => this.selectAll(), left: () => this.align('left'), center: () => this.align('center'), right: () => this.align('right'),
      top: () => this.align('top'), middle: () => this.align('middle'), bottom: () => this.align('bottom'), dh: () => this.distribute('h'), dv: () => this.distribute('v')
    })[a]?.();
  }

  // ---------- คีย์ลัด ----------
  key(e) {
    if (!this.active()) return;
    if (this.typing(e.target)) return;
    const mod = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
    if (e.key === '?' || (e.key === '/' && e.shiftKey)) { e.preventDefault(); this.o.onHelp && this.o.onHelp(); return; }
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
    if (mod && k === 'y') { e.preventDefault(); this.redo(); return; }
    if (mod && k === 'a') { e.preventDefault(); this.selectAll(); return; }
    // Ctrl+C/X/V: ใช้เหตุการณ์ copy/cut/paste ของเบราว์เซอร์ (รองรับรูปจากคลิปบอร์ด) — ที่นี่เป็นสำรองกรณีเบราว์เซอร์ไม่ส่งเหตุการณ์
    if (mod && (k === 'c' || k === 'x')) { this.copiedByEvent = false; setTimeout(() => { if (!this.copiedByEvent && this.sels.size) k === 'x' ? this.cut() : this.copy(); }, 0); return; }
    if (mod && k === 'v') return;
    if (e.key === 'Escape') { this.closeMenu(); if (this.crop) this.setCrop(false); else { this.select(null); this.setMultiMode(false); } return; }
    if (!this.sels.size) return;
    if (mod && k === 'd') { e.preventDefault(); this.duplicate(); return; }
    if (mod && k === 'g') { e.preventDefault(); e.shiftKey ? this.ungroup() : this.group(); return; }
    if (mod && k === 'l') { e.preventDefault(); this.toggleLock(); return; }
    if (mod && e.key === ']') { e.preventDefault(); this.order(e.shiftKey ? 'up' : 'front'); return; }
    if (mod && e.key === '[') { e.preventDefault(); this.order(e.shiftKey ? 'down' : 'back'); return; }
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.remove(); return; }
    const el = this.el();
    if (e.key === 'Enter' && el?.type === 'text' && this.sels.size === 1) { e.preventDefault(); this.startEdit(el.id); return; }
    const step = e.shiftKey ? 10 : 1;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv) {
      e.preventDefault();
      const els = this.movable(); if (!els.length) return;
      els.forEach(x => { x.x += mv[0]; x.y += mv[1]; this.liveBox(x, true); });
      this.drawSel();
      clearTimeout(this.kt); this.kt = setTimeout(() => this.commit(false), 400);
    }
  }
}
