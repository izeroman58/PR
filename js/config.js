// ตั้งค่าระบบ — แก้ไฟล์นี้บน GitHub หลังทำขั้นตอนใน README.md
// ถ้า API_URL ว่าง ระบบจะทำงานแบบ "เดโม" เก็บข้อมูลไว้ในเครื่องที่เปิดเท่านั้น
export const CONFIG = {
  // URL ของ Apps Script Web App (ลงท้ายด้วย /exec) จากขั้นที่ 4 ข้อ 4.6 (ต้องขึ้นต้นด้วย https://script.google.com/macros/s/)
  API_URL: 'https://script.google.com/macros/s/AKfycby8mOgeM4AVtI8RLYMK2nxknLAH6sT3jGjqxYUhEhIMWDwxgocy1ne9GOjk2qGD7tUE/exec',

  // OAuth Client ID จาก Google Cloud (ลงท้ายด้วย .apps.googleusercontent.com) จากขั้นที่ 2
  GOOGLE_CLIENT_ID: '764001182018-875deomenrqpm5mp9h0mrshrof1k40c5.apps.googleusercontent.com',

  // โดเมนอีเมลที่อนุญาต (ต้องตรงกับ ALLOWED_DOMAIN ใน Apps Script)
  ALLOWED_DOMAIN: 'rmuti.ac.th',

  APP_NAME: 'สตูดิโอข่าว'
};
