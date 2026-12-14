// ตั้งค่าระบบ — แก้ไฟล์นี้บน GitHub หลังทำขั้นตอนใน README.md
// ถ้า API_URL ว่าง ระบบจะทำงานแบบ "เดโม" เก็บข้อมูลไว้ในเครื่องที่เปิดเท่านั้น
export const CONFIG = {
  // URL ของ Apps Script Web App (ลงท้ายด้วย /exec) จากขั้นตอนที่ 5
  API_URL: '',

  // OAuth Client ID จาก Google Cloud (ลงท้ายด้วย .apps.googleusercontent.com) จากขั้นตอนที่ 3
  GOOGLE_CLIENT_ID: '',

  // โดเมนอีเมลที่อนุญาต (ต้องตรงกับ ALLOWED_DOMAIN ใน Apps Script)
  ALLOWED_DOMAIN: 'rmuti.ac.th',

  APP_NAME: 'สตูดิโอข่าว'
};
