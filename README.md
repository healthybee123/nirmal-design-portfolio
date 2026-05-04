# dsigner.nirmal — Backend Setup Guide

## 📁 File Structure
```
your-project/
├── index.html          ← Your portfolio (frontend)
├── style.css
├── asset/
├── server.js           ← Express backend ✅
├── package.json        ✅
├── .env                ← You create this (from .env.example)
├── .env.example        ✅
└── .gitignore          ← Add .env here!
```

---

## 🚀 Step-by-Step Setup

### 1. Install Node.js
Download from https://nodejs.org (LTS version)

### 2. Install Dependencies
Open terminal in your project folder and run:
```bash
npm install
```

### 3. Set Up MongoDB Atlas (Free)
1. Go to https://cloud.mongodb.com → Sign up free
2. Create a **free cluster** (M0)
3. Click **Connect** → **Drivers** → Copy the connection string
4. Replace `<password>` with your DB user password

### 4. Set Up Gmail App Password
1. Go to https://myaccount.google.com/security
2. Turn on **2-Step Verification** (required)
3. Search **"App passwords"** → Create one → Select **Mail**
4. Copy the 16-character password (spaces don't matter)

### 5. Create Your .env File
```bash
cp .env.example .env
```
Then open `.env` and fill in:
```
PORT=5000
MONGO_URI=mongodb+srv://youruser:yourpass@cluster0.xxxxx.mongodb.net/portfolio
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=xxxx xxxx xxxx xxxx
ALLOWED_ORIGIN=*
```

### 6. Update Frontend URL
In `index.html`, find this line inside the contact form script:
```js
const response = await fetch('http://localhost:5000/api/contact', {
```
- **Development** → keep `http://localhost:5000`
- **Production** → change to your deployed backend URL, e.g.:
  `https://dsigner-nirmal-api.onrender.com/api/contact`

### 7. Run the Server
```bash
# Development (auto-restarts on changes)
npm run dev

# Production
npm start
```

You should see:
```
🚀 Server running on http://localhost:5000
✅ MongoDB connected
✅ Email transporter ready
```

---

## 🌐 Deploy to Production (Free — Render.com)

1. Push your code to GitHub (make sure `.env` is in `.gitignore`!)
2. Go to https://render.com → New → **Web Service**
3. Connect your GitHub repo
4. Set **Start Command**: `node server.js`
5. Add all your environment variables in the **Environment** tab
6. Deploy! Copy the URL and update `index.html`

---

## 📊 View Submissions in MongoDB

Go to your cluster → **Browse Collections** → `portfolio` → `contacts`

Each document looks like:
```json
{
  "_id": "...",
  "name": "John Doe",
  "email": "john@gmail.com",
  "project": "5 Thumbnail Package",
  "details": "I run a tech channel...",
  "status": "new",
  "ipAddress": "...",
  "createdAt": "2026-04-28T..."
}
```

---

## ⚠️ Important: .gitignore
Create a `.gitignore` file with:
```
node_modules/
.env
```

Never upload your `.env` to GitHub — it contains your passwords!
