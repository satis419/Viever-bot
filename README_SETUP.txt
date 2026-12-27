24/7 BACKEND SETUP (Phone band karne par bhi chalega)
=====================================================

IMPORTANT:
Sirf HopWeb (HTML/CSS/JS) mobile band hone par nahi chal sakta.
Mobile OFF hone par bhi 24/7 chalane ke liye ye Node.js backend kisi PC/Laptop ya Cloud VPS (Ubuntu/Railway/Render) par run karein.

STEPS:
1. Zip extract karein aur folder mein terminal kholein.
2. Node.js (v18+) install hona chahiye.
3. Dependencies install karein:
   npm install
4. Playwright browsers install karein:
   npx playwright install chromium firefox webkit
5. Server start karein:
   node server.js
6. 24/7 background mein chalane ke liye (terminal band karne ke baad bhi):
   npm install -g pm2
   pm2 start server.js --name proxy-runner
   pm2 save
7. Apne phone se control karne ke liye browser mein kholein:
   http://YOUR_SERVER_IP:3000

Features included:
- Real per-tab Residential / HTTP / SOCKS5 proxy routing
- Real auto-scroll inside every opened webpage
- Auto-refresh / cycle timer (seconds)
- Automatic browser rotation (Chromium, Firefox, WebKit)
- Runs 24/7 even when your phone is switched off
