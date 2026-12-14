# สตูดิโอข่าว — คู่มือติดตั้ง

เว็บแอปเขียนข่าว จัดหน้า และทำภาพปกข่าว ใช้ได้บนมือถือ แท็บเล็ต และคอมพิวเตอร์

- **หน้าเว็บ** อยู่บน GitHub Pages (ฟรี)
- **ข้อมูลและรูป** อยู่ใน Google Drive + Google Sheets ของบัญชีที่ติดตั้ง (บัญชีที่มีพื้นที่ 400 GB)
- **ตัวกลาง** คือ Google Apps Script (ฟรี) ซึ่งตรวจสอบการเข้าสู่ระบบด้วยอีเมล @rmuti.ac.th
- **AI** ใช้ Gemini แบบฟรี (ไม่บังคับ) และ OCR ภาษาไทยของ Google Drive

ทุกขั้นตอนทำผ่านหน้าเว็บ ไม่ต้องใช้ command line ใช้เวลาประมาณ 45–60 นาที

---

## โครงสร้างไฟล์

```
news-studio/
├─ index.html              หน้าเว็บหลัก
├─ app.css                 หน้าตาเว็บ
├─ manifest.webmanifest    ให้ติดตั้งเป็นแอปบนมือถือได้
├─ icons/                  ไอคอนแอป
├─ assets/templates/       ภาพกรอบ/พื้นหลังของเทมเพลตตั้งต้น
├─ js/
│  ├─ config.js            ★ ไฟล์เดียวที่ต้องแก้ (ใส่ URL และ Client ID)
│  ├─ app.js               หน้าจอทั้งหมด
│  ├─ editor.js            ตัวจัดหน้า ลาก ย่อขยาย ครอป
│  ├─ render.js            วาดหน้าข่าว
│  ├─ templates.js         เทมเพลตตั้งต้น 6 แบบ (รวมภาพปกส้มและโปสเตอร์ลายไทยม่วงของวิทยาเขตสุรินทร์)
│  ├─ content.js           ใส่ข้อมูลข่าวลงเทมเพลต กฎช่วงเวลา เขียนข่าวจากแบบฟอร์ม
│  ├─ fonts.js             รายชื่อฟอนต์ไทย 24 แบบ
│  ├─ api.js  util.js      ส่วนเชื่อมต่อและเครื่องมือ
│  └─ vendor/              ไลบรารีส่งออกภาพ (modern-screenshot) และ PDF (jsPDF)
└─ apps-script/
   ├─ Code.gs              ★ โค้ดหลังบ้าน วางใน Apps Script
   └─ appsscript.json      ★ การตั้งค่า Apps Script
```

---

## ขั้นที่ 0 — ลองโหมดเดโมก่อน (ไม่บังคับ)

ถ้า `API_URL` ใน `js/config.js` ยังว่าง เว็บจะเข้า **โหมดเดโม** อัตโนมัติ: ไม่ต้องเข้าสู่ระบบ ข้อมูลเก็บในเบราว์เซอร์เครื่องนั้นเท่านั้น และใช้ AI ไม่ได้ (ใช้ “เขียนจากแบบฟอร์ม” แทน)

ทำขั้นที่ 1 เสร็จก็เปิดลองเดโมได้ทันที

---

## ขั้นที่ 1 — นำหน้าเว็บขึ้น GitHub Pages

1. สมัครหรือเข้าสู่ระบบที่ **github.com**
2. มุมขวาบน กด **+ → New repository**
   - Repository name: `news-studio`
   - เลือก **Public** (GitHub Pages ฟรีต้องเป็น Public; ในโค้ดไม่มีรหัสลับใด ๆ)
   - กด **Create repository**
3. ในหน้า repository ใหม่ กดลิงก์ **uploading an existing file**
4. แตกไฟล์ zip แล้ว**ลากทุกอย่างที่อยู่ในโฟลเดอร์ `news-studio`** (index.html, app.css, js, icons, …) ไปวาง แล้วกด **Commit changes**
   - ต้องเห็น `index.html` อยู่ชั้นนอกสุดของ repository ไม่ใช่อยู่ในโฟลเดอร์ย่อย
5. ไปที่ **Settings → Pages**
   - Source: **Deploy from a branch**
   - Branch: **main** / **(root)** → **Save**
6. รอ 1–2 นาที รีเฟรชหน้า จะเห็นลิงก์ เช่น `https://ชื่อผู้ใช้.github.io/news-studio/`

> เปิดลิงก์นี้ จะเห็นแถบ “โหมดเดโม” แปลว่าหน้าเว็บทำงานแล้ว

จด **origin** ไว้ใช้ขั้นต่อไป: `https://ชื่อผู้ใช้.github.io` (ไม่มี /news-studio ต่อท้าย)

---

## ขั้นที่ 2 — สร้าง Google Client ID สำหรับปุ่ม “เข้าสู่ระบบด้วย Google”

ทำด้วยบัญชี Google ที่จะเก็บข้อมูล (บัญชี 400 GB)

1. เปิด **console.cloud.google.com** → ด้านบนกดเลือกโปรเจกต์ → **New Project** → ตั้งชื่อ `news-studio` → **Create** แล้วเลือกโปรเจกต์นี้
2. เมนู **APIs & Services → OAuth consent screen** (หรือ **Google Auth Platform**) → **Get started**
   - App name: `สตูดิโอข่าว`, User support email: อีเมลของคุณ
   - Audience: **External**
   - Contact information: อีเมลของคุณ → **Create**
3. ไปที่ **Audience** → กด **Publish app** → **Confirm** (สถานะเป็น *In production*)
   - แอปขอแค่ชื่อและอีเมล จึงไม่ต้องส่งให้ Google ตรวจสอบ
4. ไปที่ **Clients** (หรือ **Credentials → Create credentials → OAuth client ID**)
   - Application type: **Web application**
   - Name: `news-studio-web`
   - **Authorized JavaScript origins** → Add URI: `https://ชื่อผู้ใช้.github.io`
   - กด **Create**
5. คัดลอก **Client ID** (ลงท้ายด้วย `.apps.googleusercontent.com`) เก็บไว้

---

## ขั้นที่ 3 — ขอคีย์ AI Gemini แบบฟรี (ไม่บังคับ แต่แนะนำ)

1. เปิด **aistudio.google.com** เข้าสู่ระบบด้วยบัญชีเดียวกัน
2. กด **Get API key → Create API key** → เลือกโปรเจกต์ `news-studio`
3. คัดลอกคีย์เก็บไว้ **ห้ามใส่คีย์นี้ในไฟล์บน GitHub เด็ดขาด** (จะใส่ใน Apps Script ในขั้นต่อไป)

ข้อควรรู้:
- แบบฟรีมีโควตาต่อนาทีและต่อวัน พอสำหรับงานประชาสัมพันธ์ทั่วไป ถ้าเกินระบบจะแจ้งให้รอแล้วลองใหม่
- ข้อมูลที่ส่งเข้าแบบฟรี Google อาจนำไปปรับปรุงบริการ **อย่าแนบเอกสารที่มีเลขบัตรประชาชน เบอร์โทรส่วนตัว หรือข้อมูลลับ**
- ถ้าไม่ใส่คีย์ ปุ่ม “อ่านไฟล์ด้วย AI” จะใช้ OCR ของ Google Drive อ่านข้อความมาใส่ช่อง “รายละเอียดเพิ่มเติม” ให้แทน และใช้ “เขียนจากแบบฟอร์ม” เขียนข่าวได้

---

## ขั้นที่ 4 — ติดตั้งหลังบ้านด้วย Google Apps Script

1. เปิด **script.google.com** (บัญชี 400 GB) → **New project** → ตั้งชื่อ `สตูดิโอข่าว API`
2. แสดงไฟล์ตั้งค่า: เมนูซ้าย ⚙️ **Project Settings** → ติ๊ก **Show "appsscript.json" manifest file in editor**
3. กลับมาหน้า **Editor** (ไอคอน `<>`)
   - เปิด `appsscript.json` → ลบของเดิมทั้งหมด → วางเนื้อหาจากไฟล์ `apps-script/appsscript.json`
   - เปิด `Code.gs` → ลบของเดิมทั้งหมด → วางเนื้อหาจากไฟล์ `apps-script/Code.gs`
   - กด 💾 บันทึก (Ctrl+S)
4. ตั้งค่าตัวแปร: ⚙️ **Project Settings → Script Properties → Add script property** ใส่ทีละรายการ

   | Property | Value |
   |---|---|
   | `CLIENT_ID` | Client ID จากขั้นที่ 2 |
   | `ADMIN_EMAILS` | อีเมลผู้ดูแล เช่น `ชื่อ@rmuti.ac.th` (หลายคนคั่นด้วย `,`) |
   | `ALLOWED_DOMAIN` | `rmuti.ac.th` |
   | `GEMINI_API_KEY` | คีย์จากขั้นที่ 3 (ถ้ามี) |

   กด **Save script properties**
5. กลับหน้า Editor เลือกฟังก์ชัน **`setup`** ในแถบด้านบน → กด **▶ Run**
   - จะมีหน้าต่างขออนุญาต → **Review permissions** → เลือกบัญชี
   - ถ้าขึ้น “Google hasn’t verified this app” ให้กด **Advanced → Go to สตูดิโอข่าว API (unsafe)** → **Allow**
     (เป็นแอปของคุณเอง จึงปลอดภัย)
   - ดู **Execution log** จะเห็นลิงก์โฟลเดอร์ `สตูดิโอข่าว` และไฟล์ `สตูดิโอข่าว — ฐานข้อมูล` ใน Drive
6. (ถ้าใส่คีย์ Gemini) เลือกฟังก์ชัน **`testGemini`** → **Run** ใน log ควรเห็น `{"ok":true,...}`
7. เผยแพร่: มุมขวาบน **Deploy → New deployment**
   - ⚙️ Select type: **Web app**
   - Description: `v1`
   - Execute as: **Me**
   - Who has access: **Anyone** (ต้องเป็น *Anyone* เท่านั้น ระบบตรวจสิทธิ์จากการเข้าสู่ระบบ @rmuti.ac.th เอง)
   - กด **Deploy** → คัดลอก **Web app URL** (ลงท้ายด้วย `/exec`)

---

## ขั้นที่ 5 — เชื่อมหน้าเว็บกับหลังบ้าน

1. ใน GitHub เปิดไฟล์ `js/config.js` → กดไอคอน ✏️ (Edit)
2. ใส่ค่า

   ```js
   export const CONFIG = {
     API_URL: 'https://script.google.com/macros/s/xxxxxxxx/exec',
     GOOGLE_CLIENT_ID: 'xxxxxxxx.apps.googleusercontent.com',
     ALLOWED_DOMAIN: 'rmuti.ac.th',
     APP_NAME: 'สตูดิโอข่าว'
   };
   ```
3. กด **Commit changes** รอ 1–2 นาที แล้วเปิดเว็บใหม่ (กด Ctrl+Shift+R ถ้ายังเห็นโหมดเดโม)

---

## ขั้นที่ 6 — เข้าใช้งานครั้งแรก

1. เปิดเว็บ → **เข้าสู่ระบบด้วย Google** ด้วยอีเมลที่อยู่ใน `ADMIN_EMAILS`
2. ไปที่แท็บ **ตั้งค่า**
   - ใส่ชื่อหน่วยงาน บรรทัดที่ 2 คำขวัญ ข้อมูลติดต่อ เครดิต → **บันทึก**
   - อัปโหลดโลโก้ (PNG พื้นใส)
3. แท็บ **เทมเพลตและกฎ**: กด **+ สร้างเทมเพลตจากภาพพื้นหลัง** เพื่อเพิ่มดีไซน์ใหม่
   - ภาพปก: ใช้ PNG/WebP ที่ส่วนบนโปร่งใส (แบบภาพปกส้มของวิทยาเขต) ระบบวางรูปข่าวไว้ใต้กรอบให้อัตโนมัติ
   - หน้าข่าว/โปสเตอร์: ใช้ภาพพื้นหลังแนวตั้ง ระบบใส่ช่องหัวข่าว วันที่ รูป และเนื้อข่าวให้ แล้วปรับตำแหน่งต่อในหน้า “จัดหน้า” ได้
   แล้ว ติดดาวเทมเพลตที่ใช้บ่อย ตั้งค่าเริ่มต้น และเพิ่มกฎ เช่น “1–15 สิงหาคม ทุกปี ใช้เทมเพลตวันแม่”
4. ลองสร้างข่าว: **สร้างข่าวใหม่** → แนบหนังสือเชิญ → **อ่านไฟล์ด้วย AI** → ตรวจข้อมูล → **เขียนด้วย AI** → **ใส่ข้อความลงหน้าข่าวและปก** → แท็บ **รูปภาพ** เพิ่มรูป → **จัดลงช่องอัตโนมัติ** → **ส่งออก**

ติดตั้งเป็นแอปบนมือถือ: เปิดเว็บใน Chrome (Android) หรือ Safari (iPhone) → เมนู **เพิ่มไปยังหน้าจอหลัก**

---

## ผู้ใช้และสิทธิ์

**ผู้ใช้ใหม่** ต้องมีบัญชี Google ของอีเมลมหาวิทยาลัยก่อน (เพราะอีเมล rmuti.ac.th ไม่ใช่ Google Workspace):
1. ไปที่ **accounts.google.com/signup**
2. กรอกชื่อ → ในหน้าเลือก Gmail กด **ใช้อีเมลที่มีอยู่ (Use your existing email)** → ใส่ `ชื่อ@rmuti.ac.th`
3. ยืนยันรหัสที่ส่งไปยังอีเมลมหาวิทยาลัย

เมื่อเข้าสู่ระบบครั้งแรก ระบบเพิ่มชื่อในแท็บ `users` ของ Google Sheets ให้อัตโนมัติ เป็นบทบาท `reporter`

| บทบาท | ทำอะไรได้ |
|---|---|
| `reporter` ผู้ส่งข่าว | สร้างและแก้ข่าวของตัวเอง ส่งสถานะ “รอตรวจ” |
| `editor` บรรณาธิการ | แก้ทุกข่าว อนุมัติ จัดการเทมเพลต กฎ และฟอนต์ |
| `admin` ผู้ดูแล | ทุกอย่าง และแก้ข้อมูลหน่วยงาน โลโก้ |
| `blocked` | ระงับการใช้งาน |

เปลี่ยนบทบาท: เปิดไฟล์ `สตูดิโอข่าว — ฐานข้อมูล` → แท็บ `users` → แก้คอลัมน์ `role`
อนุญาตอีเมลนอกโดเมน (เช่น นักศึกษาฝึกงานใช้ Gmail): เพิ่มแถวในแท็บ `users` เอง

---

## การอัปเดตระบบ (ไม่ต้องใช้ command line)

**หน้าเว็บ**: แก้ไฟล์บน GitHub ด้วยปุ่ม ✏️ หรืออัปโหลดไฟล์ใหม่ทับ (**Add file → Upload files**) → Commit → เว็บอัปเดตใน 1–2 นาที
ถ้าชอบโปรแกรมบนเครื่อง ใช้ **GitHub Desktop** ลากไฟล์แล้วกด Commit + Push ได้

**หลังบ้าน** (เมื่อได้ Code.gs ใหม่):
1. วางโค้ดใหม่ใน Apps Script → บันทึก
2. **Deploy → Manage deployments** → กด ✏️ ที่ deployment เดิม
3. Version: **New version** → **Deploy**
URL `/exec` เดิมใช้ต่อได้ ไม่ต้องแก้ config.js

ย้อนกลับ: GitHub มีประวัติทุกครั้งที่ Commit (**History**) และ Apps Script เลือก version เก่าใน Manage deployments ได้

---

## ข้อมูลเก็บที่ไหน

```
Google Drive (บัญชีที่ติดตั้ง)
└─ สตูดิโอข่าว/
   ├─ สตูดิโอข่าว — ฐานข้อมูล   (Google Sheets: users, news, templates, favorites, settings, fonts, audit)
   ├─ ข่าว/2026/12/1214 ชื่อข่าว/
   │   ├─ news.json            เนื้อข่าวและการจัดหน้า
   │   ├─ รูป/                 รูปที่อัปโหลด (ย่อเหลือด้านยาว 2000 px)
   │   └─ ไฟล์ส่งออก/          PNG / JPG / PDF ที่ส่งออก
   ├─ เทมเพลต/  ฟอนต์/  แบรนด์/
   └─ สำรอง/                   สำเนาฐานข้อมูลอัตโนมัติทุกวันอาทิตย์ (เก็บ 12 ชุด)
```

ข่าวหนึ่งเรื่อง (รูป 10–15 รูป + ไฟล์ส่งออก) ใช้พื้นที่ประมาณ 10–20 MB พื้นที่ว่างกว่า 300 GB จึงพอใช้ได้หลายปี

---

## ความปลอดภัย

- เปิด **การยืนยันตัวตนแบบ 2 ขั้นตอน** ให้บัญชี Google ที่เก็บข้อมูล
- แชร์โฟลเดอร์ `สตูดิโอข่าว` สิทธิ์ **ผู้แก้ไข** ให้ผู้ดูแลคนที่ 2 กันกรณีเข้าบัญชีหลักไม่ได้
- คีย์ Gemini เก็บใน Script Properties เท่านั้น ไฟล์บน GitHub ไม่มีรหัสลับ (Client ID เปิดเผยได้ตามปกติ)
- Apps Script เข้าถึงได้เฉพาะไฟล์ในโฟลเดอร์ `สตูดิโอข่าว`
- ทุกการลบ บันทึกเทมเพลต และส่งออก ถูกบันทึกในแท็บ `audit`
- ฟอนต์ที่อัปโหลดต้องมีสิทธิ์ใช้งาน (เช่น ฟอนต์แห่งชาติ 13 ฟอนต์ ฟอนต์ Google Fonts)

---

## แก้ปัญหา

| อาการ | วิธีแก้ |
|---|---|
| ยังเห็น “โหมดเดโม” | ตรวจ `API_URL` ใน config.js แล้วกด Ctrl+Shift+R |
| ปุ่ม Google ไม่ขึ้น หรือขึ้น “origin_mismatch” | ใส่ `https://ชื่อผู้ใช้.github.io` ใน Authorized JavaScript origins ให้ตรง (ไม่มี / ท้าย) รอ 5 นาที |
| “Client ID ไม่ตรงกับที่ตั้งไว้” | `CLIENT_ID` ใน Script Properties กับ config.js ต้องเหมือนกันทุกตัวอักษร |
| “อีเมลนี้ไม่มีสิทธิ์ใช้งาน” | เข้าด้วยบัญชี @rmuti.ac.th หรือให้ผู้ดูแลเพิ่มอีเมลในแท็บ users |
| “Apps Script ตอบกลับผิดรูปแบบ” | Deploy ใหม่ ตรวจว่า Who has access = **Anyone** และใช้ URL ที่ลงท้าย `/exec` |
| “ยังไม่ได้รัน setup()” | กลับไปทำขั้นที่ 4 ข้อ 5 |
| แก้ Code.gs แล้วไม่เปลี่ยน | ต้อง Deploy → Manage deployments → New version ทุกครั้ง |
| “ใช้ AI ฟรีครบโควตาชั่วคราว” | รอ 1 นาทีแล้วลองใหม่ หรือใช้ “เขียนจากแบบฟอร์ม” |
| AI ใช้ไม่ได้เพราะชื่อรุ่นเปลี่ยน | ใส่ Script Property `GEMINI_MODEL` เป็นชื่อรุ่นที่ AI Studio แสดง เช่น `gemini-flash-latest` |
| อ่าน PDF ไม่ได้ (ไม่มีคีย์ AI) | ตรวจว่าใน Editor มี **Services → Drive API** แล้ว (appsscript.json เพิ่มให้แล้ว) |
| ส่งออกภาพบนมือถือช้าหรือค้าง | เลือกความละเอียด “มาตรฐาน” หรือส่งออกจากคอมพิวเตอร์สำหรับงานพิมพ์ |

---

## สัญญาอนุญาตของส่วนประกอบ

- modern-screenshot (MIT) — `js/vendor/LICENSE-modern-screenshot`
- jsPDF (MIT) — `js/vendor/LICENSE-jspdf`
- ฟอนต์จาก Google Fonts (SIL Open Font License)
