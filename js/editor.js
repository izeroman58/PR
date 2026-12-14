// ตัวแก้ไขหน้า: เลือก ลาก ย่อขยาย แก้ข้อความ ครอปรูป ย้อนกลับ
import { renderDesign, fitTexts, imgBox, clampPan } from './render.js';
import { clone, uid } from './util.js';

export class Editor {
  constructor(host, opts) {
    this.host = host;
    this.o = opts; // {getImg, need, onChange, onSelect, onDropPhoto}
    this.design = null;
    this.sel = null;
    this.crop = false;
    this.zoom = 1;
    this.hist = []; this.hi = -1;
    host.innerHTML = '<div class="vp"><div class="pw"></div></div>';
    this.vp = host.querySelector('.vp');
    this.pw = host.querySelector('.pw');
    this.ptrs = new Map();
    this.bind();
    this.ro = new ResizeObserver(() => this.fit());
    this.ro.observe(this.vp);
  }

  load(design) {
    this.design = design;
    this.sel = null; this.crop = false;
    this.hist = [clone(design)]; this.hi = 0;
    this.render();
    this.o.onSelect && this.o.onSelect(null);
  }

  el(id = this.sel) { return this.design && this.design.elements.find(e => e.id === id); }

  ctx() { return { edit: true, getImg: this.o.getImg, need: this.o.need }; }

  render() {
    if (!this.design) { this.pw.innerHTML = ''; return; }
    const page = renderDesign(this.design, this.ctx());
    this.pw.innerHTML = '';
    this.pw.appendChild(page);
    this.page = page;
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

  drawSel() {
    const ov = this.overlay;
    if (!ov) return;
    const el = this.el();
    if (!el) { ov.style.display = 'none'; return; }
    const k = 1 / (this.scale || 1);
    Object.assign(ov.style, {
      display: 'block', left: el.x + 'px', top: el.y + 'px', width: el.w + 'px', height: el.h + 'px',
      transform: el.rot ? `rotate(${el.rot}deg)` : '', borderWidth: 2 * k + 'px'
    });
    ov.classList.toggle('crop', this.crop);
    ov.innerHTML = el.lock ? '' : ['nw', 'ne', 'sw', 'se'].map(h => `<i class="hd ${h}" data-h="${h}" style="width:${16 * k}px;height:${16 * k}px;margin:${-8 * k}px"></i>`).join('');
  }

  select(id) {
    if (this.editing) this.endEdit();
    this.sel = id;
    if (!id || this.el(id)?.type !== 'image') this.crop = false;
    this.drawSel();
    this.o.onSelect && this.o.onSelect(this.el());
  }

  commit(rerender = true) {
    this.hist = this.hist.slice(0, this.hi + 1);
    this.hist.push(clone(this.design));
    if (this.hist.length > 60) this.hist.shift();
    this.hi = this.hist.length - 1;
    if (rerender) this.render();
    this.o.onChange && this.o.onChange();
    this.o.onSelect && this.o.onSelect(this.el());
  }

  undo() { if (this.hi > 0) { this.hi--; this.restore(); } }
  redo() { if (this.hi < this.hist.length - 1) { this.hi++; this.restore(); } }
  restore() {
    const d = clone(this.hist[this.hi]);
    Object.keys(this.design).forEach(k => delete this.design[k]);
    Object.assign(this.design, d);
    if (!this.el()) this.sel = null;
    this.render();
    this.o.onChange && this.o.onChange();
    this.o.onSelect && this.o.onSelect(this.el());
  }

  update(fn, id = this.sel) {
    const el = this.el(id);
    if (!el) return;
    fn(el);
    if (el.type === 'image') clampPan(el);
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
    this.sel = el.id;
    this.commit();
  }

  remove() {
    if (!this.sel) return;
    this.design.elements = this.design.elements.filter(e => e.id !== this.sel);
    this.sel = null; this.commit();
  }

  duplicate() {
    const el = this.el(); if (!el) return;
    const c = clone(el); c.id = uid('e'); c.x += 20; c.y += 20; c.lock = false;
    this.design.elements.push(c); this.sel = c.id; this.commit();
  }

  order(dir) {
    const a = this.design.elements, i = a.findIndex(e => e.id === this.sel);
    if (i < 0) return;
    const [e] = a.splice(i, 1);
    if (dir === 'front') a.push(e); else if (dir === 'back') a.unshift(e);
    else if (dir === 'up') a.splice(Math.min(a.length, i + 1), 0, e); else a.splice(Math.max(0, i - 1), 0, e);
    this.commit();
  }

  setCrop(on) { this.crop = !!on && this.el()?.type === 'image'; this.drawSel(); this.o.onSelect && this.o.onSelect(this.el()); }

  // ---------- การแก้ข้อความ ----------
  startEdit(id) {
    const el = this.el(id);
    if (!el || el.type !== 'text' || el.lock) return;
    const tt = this.page.querySelector(`.el[data-id="${CSS.escape(id)}"] .tt`);
    if (!tt) return;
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
  }

  // ---------- เมาส์และนิ้ว ----------
  bind() {
    const pw = this.pw;
    pw.addEventListener('pointerdown', e => this.down(e));
    window.addEventListener('pointermove', e => this.move(e));
    window.addEventListener('pointerup', e => this.up(e));
    window.addEventListener('pointercancel', e => this.up(e));
    pw.addEventListener('dblclick', e => {
      const n = e.target.closest('.el'); if (!n) return;
      const el = this.el(n.dataset.id);
      if (el?.type === 'text') this.startEdit(el.id);
      if (el?.type === 'image' && el.img) { this.select(el.id); this.setCrop(true); }
    });
    pw.addEventListener('dragover', e => { if (e.dataTransfer.types.includes('text/x-photo')) { e.preventDefault(); this.hoverDrop(e); } });
    pw.addEventListener('dragleave', () => this.hoverDrop(null));
    pw.addEventListener('drop', e => {
      const pid = e.dataTransfer.getData('text/x-photo');
      this.hoverDrop(null);
      if (!pid) return;
      e.preventDefault();
      const n = this.imageAt(e.clientX, e.clientY);
      if (n) this.o.onDropPhoto && this.o.onDropPhoto(n.dataset.id, pid);
    });
    pw.addEventListener('wheel', e => {
      const el = this.el();
      if (this.crop && el?.img) { e.preventDefault(); el.img.z = Math.max(1, Math.min(5, (el.img.z || 1) * (e.deltaY < 0 ? 1.06 : 0.94))); clampPan(el); this.liveImg(el); this.wheelT && clearTimeout(this.wheelT); this.wheelT = setTimeout(() => this.commit(), 300); }
    }, { passive: false });
    document.addEventListener('keydown', e => this.key(e));
  }

  imageAt(x, y) {
    return document.elementsFromPoint(x, y).map(n => n.closest && n.closest('.el-image')).find(n => n && this.pw.contains(n));
  }
  hoverDrop(e) {
    this.pw.querySelectorAll('.drop-on').forEach(n => n.classList.remove('drop-on'));
    if (e) { const n = this.imageAt(e.clientX, e.clientY); if (n) n.classList.add('drop-on'); }
  }

  down(e) {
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
    if (!n) { if (this.editing) this.endEdit(); this.select(null); return; }
    const id = n.dataset.id, el = this.el(id);
    if (!el) return;
    const wasSel = this.sel === id;
    if (!wasSel) this.select(id);
    if (el.lock) return;
    e.preventDefault();
    if (this.crop && el.type === 'image' && el.img) {
      this.drag = { mode: 'pan', id, sx: e.clientX, sy: e.clientY, o: { ox: el.img.ox || 0, oy: el.img.oy || 0 }, moved: false };
    } else {
      this.drag = { mode: 'move', id, sx: e.clientX, sy: e.clientY, o: { x: el.x, y: el.y }, moved: false, wasSel };
    }
  }

  move(e) {
    if (this.ptrs.has(e.pointerId)) this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const d = this.drag; if (!d) return;
    const el = this.el(d.id); if (!el) return;
    const k = 1 / this.scale;
    const dx = (e.clientX - d.sx) * k, dy = (e.clientY - d.sy) * k;
    if (Math.abs(dx) + Math.abs(dy) > 3 * k) d.moved = true;
    if (!d.moved) return;
    if (d.mode === 'move') {
      el.x = Math.round(d.o.x + dx); el.y = Math.round(d.o.y + dy);
      this.liveBox(el);
    } else if (d.mode === 'resize') {
      let { x, y, w, h } = d.o;
      if (d.h.includes('e')) w += dx; if (d.h.includes('s')) h += dy;
      if (d.h.includes('w')) { x += dx; w -= dx; } if (d.h.includes('n')) { y += dy; h -= dy; }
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
    const d = this.drag; if (!d) return;
    if (d.mode === 'pan' && this.ptrs.size > 0) return;
    this.drag = null;
    if (d.moved) this.commit();
    else if (d.mode === 'move' && d.wasSel) {
      const el = this.el(d.id);
      if (el?.type === 'text') this.startEdit(el.id);
      else if (el?.type === 'image' && el.img) this.setCrop(!this.crop);
    }
  }

  liveBox(el) {
    const n = this.page.querySelector(`.el[data-id="${CSS.escape(el.id)}"]`);
    if (n) Object.assign(n.style, { left: el.x + 'px', top: el.y + 'px', width: el.w + 'px', height: el.h + 'px' });
    if (el.type === 'image') this.liveImg(el);
    this.drawSel();
  }

  liveImg(el) {
    const im = this.page.querySelector(`.el[data-id="${CSS.escape(el.id)}"] img`);
    const b = imgBox(el);
    if (im && b) Object.assign(im.style, { left: b.left + 'px', top: b.top + 'px', width: b.W + 'px', height: b.H + 'px' });
  }

  key(e) {
    if (!this.design || !this.host.offsetParent) return;
    const t = e.target;
    if (t.isContentEditable || /INPUT|TEXTAREA|SELECT/.test(t.tagName)) return;
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? this.redo() : this.undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); this.redo(); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); this.duplicate(); return; }
    const el = this.el(); if (!el) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); this.remove(); return; }
    if (e.key === 'Escape') { this.select(null); return; }
    if (e.key === 'Enter' && el.type === 'text') { e.preventDefault(); this.startEdit(el.id); return; }
    const step = e.shiftKey ? 10 : 1;
    const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (mv && !el.lock) { e.preventDefault(); el.x += mv[0]; el.y += mv[1]; this.liveBox(el); clearTimeout(this.kt); this.kt = setTimeout(() => this.commit(false), 400); }
  }
}
