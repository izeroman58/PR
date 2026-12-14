// รายการฟอนต์ไทย (Google Fonts, สัญญาอนุญาต OFL ใช้ได้ฟรีทั้งงานทั่วไปและเชิงพาณิชย์)
// cat: ทางการ | หัวเรื่อง | ลายมือ | อัปโหลด   loop: true = มีหัว
export const FONTS = [
  { family: 'Sarabun', cat: 'ทางการ', loop: true, w: '400;700' },
  { family: 'Noto Serif Thai', cat: 'ทางการ', loop: true, w: '400;700' },
  { family: 'Noto Sans Thai Looped', cat: 'ทางการ', loop: true, w: '400;700' },
  { family: 'IBM Plex Sans Thai Looped', cat: 'ทางการ', loop: true, w: '400;700' },
  { family: 'Trirong', cat: 'ทางการ', loop: true, w: '400;700' },
  { family: 'Taviraj', cat: 'ทางการ', loop: true, w: '400;700' },
  { family: 'Pridi', cat: 'ทางการ', loop: true, w: '400;700' },
  { family: 'Noto Sans Thai', cat: 'ทางการ', loop: false, w: '400;700' },
  { family: 'IBM Plex Sans Thai', cat: 'ทางการ', loop: false, w: '400;700' },
  { family: 'Anuphan', cat: 'ทางการ', loop: false, w: '400;700' },
  { family: 'Bai Jamjuree', cat: 'ทางการ', loop: false, w: '400;700' },
  { family: 'Kanit', cat: 'หัวเรื่อง', loop: false, w: '400;600;800' },
  { family: 'Prompt', cat: 'หัวเรื่อง', loop: false, w: '400;600;800' },
  { family: 'Mitr', cat: 'หัวเรื่อง', loop: false, w: '400;600' },
  { family: 'Chakra Petch', cat: 'หัวเรื่อง', loop: false, w: '400;700' },
  { family: 'Athiti', cat: 'หัวเรื่อง', loop: false, w: '400;700' },
  { family: 'Chonburi', cat: 'หัวเรื่อง', loop: true, w: '400' },
  { family: 'Charm', cat: 'ลายมือ', loop: true, w: '400;700' },
  { family: 'Charmonman', cat: 'ลายมือ', loop: true, w: '400;700' },
  { family: 'Srisakdi', cat: 'ลายมือ', loop: true, w: '400;700' },
  { family: 'Sriracha', cat: 'ลายมือ', loop: true, w: '400' },
  { family: 'Mali', cat: 'ลายมือ', loop: true, w: '400;700' },
  { family: 'KoHo', cat: 'ลายมือ', loop: true, w: '400;700' },
  { family: 'Kodchasan', cat: 'ลายมือ', loop: true, w: '400;700' }
];

const loaded = new Set();
const custom = []; // ฟอนต์ที่อัปโหลด {family, cat:'อัปโหลด', loop, id}

export function allFonts() { return [...custom, ...FONTS]; }

export function loadGoogleFont(family) {
  if (!family || loaded.has(family)) return;
  const f = FONTS.find(x => x.family === family);
  if (!f) return;
  loaded.add(family);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.crossOrigin = 'anonymous';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family).replace(/%20/g, '+')}:wght@${f.w}&display=swap`;
  document.head.appendChild(link);
}

// โหลดฟอนต์ที่อัปโหลดเอง (dataUrl ของไฟล์ TTF/OTF/WOFF2)
export async function registerCustomFont(meta, dataUrl) {
  if (custom.find(c => c.family === meta.family)) return;
  try {
    const buf = await (await fetch(dataUrl)).arrayBuffer();
    const face = new FontFace(meta.family, buf);
    await face.load();
    document.fonts.add(face);
    custom.push({ family: meta.family, cat: 'อัปโหลด', loop: !!meta.loop, id: meta.id, license: meta.license });
    loaded.add(meta.family);
  } catch (e) {
    console.warn('โหลดฟอนต์ไม่สำเร็จ', meta.family, e);
  }
}

export function fontsInDesign(design) {
  const s = new Set();
  (design.elements || []).forEach(e => e.style && e.style.font && s.add(e.style.font));
  return [...s];
}

export async function ensureFonts(families) {
  families.forEach(loadGoogleFont);
  try { await document.fonts.ready; } catch (e) { /* ignore */ }
}
