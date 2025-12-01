# 🍽️ LunchSync - Deployment Guide

This version is optimized for **Vercel** deployment.

---

## 🚀 Quick Deployment Steps

### Option 1: Deploy Backend to Vercel

1. **Create a new Vercel project** for the backend:
   ```bash
   cd backend
   vercel
   ```

2. **Set environment variables** in Vercel Dashboard:
   - `MONGODB_URI`: `mongodb+srv://finconsultingtech_db_user:moKD5cPTkRaOSOCZ@cluster0.n0dtsml.mongodb.net/grouplunch?retryWrites=true&w=majority&appName=Cluster0`
   - `JWT_SECRET`: `lunchsync_jwt_secret_key_2024`

3. **Note your backend URL** (e.g., `https://lunchsync-api.vercel.app`)

### Option 2: Deploy Backend to Railway/Render (Recommended)

Vercel serverless functions have cold start issues with MongoDB. For better performance:

**Railway:**
1. Go to [railway.app](https://railway.app)
2. Create new project → Deploy from GitHub
3. Add environment variables
4. Get your backend URL

**Render:**
1. Go to [render.com](https://render.com)
2. Create new Web Service
3. Connect your repo → Select backend folder
4. Add environment variables
5. Get your backend URL

---

### Deploy Frontend to Vercel

1. **Update API URL** in `frontend/src/App.jsx`:
   ```javascript
   const API_BASE_URL = 'https://YOUR-BACKEND-URL.vercel.app/api';
   ```

2. **Or use environment variable** - Create `.env` in frontend:
   ```
   REACT_APP_API_URL=https://YOUR-BACKEND-URL/api
   ```

3. **Deploy to Vercel:**
   ```bash
   cd frontend
   vercel
   ```

---

## 📁 Project Structure

```
lunchsync-vercel/
├── backend/
│   ├── api/
│   │   └── index.js      # Main serverless API
│   ├── package.json
│   └── vercel.json       # Vercel config
└── frontend/
    ├── src/
    │   ├── App.jsx       # React app
    │   └── index.js
    ├── public/
    │   └── index.html
    └── package.json
```

---

## 🔧 Troubleshooting

### Error: FUNCTION_INVOCATION_FAILED

**Common causes:**

1. **MongoDB Connection Timeout**
   - Check if your IP is whitelisted in Atlas (Network Access)
   - Add `0.0.0.0/0` to allow all IPs (for Vercel's dynamic IPs)

2. **Missing Environment Variables**
   - Ensure MONGODB_URI and JWT_SECRET are set in Vercel

3. **Cold Start Issues**
   - First request may timeout
   - Consider using Railway/Render instead of Vercel for backend

### How to whitelist IPs in MongoDB Atlas:

1. Go to [MongoDB Atlas](https://cloud.mongodb.com)
2. Select your cluster
3. Click **Network Access** in sidebar
4. Click **Add IP Address**
5. Click **Allow Access from Anywhere** (adds 0.0.0.0/0)
6. Click **Confirm**

---

## 🧪 Test API Locally First

```bash
# Terminal 1 - Backend
cd backend
npm install
npm start
# Visit http://localhost:5000/api/health

# Terminal 2 - Frontend
cd frontend
npm install
npm start
# Visit http://localhost:3000
```

---

## 📡 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/health` | Health check |
| POST | `/api/auth/register` | Register user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/users/profile` | Update profile |
| GET | `/api/groups` | List groups |
| POST | `/api/groups` | Create group |
| POST | `/api/restaurants/find` | Find restaurant |

---

## 🔐 Environment Variables

### Backend (Required)
```
MONGODB_URI=mongodb+srv://finconsultingtech_db_user:moKD5cPTkRaOSOCZ@cluster0.n0dtsml.mongodb.net/grouplunch?retryWrites=true&w=majority&appName=Cluster0
JWT_SECRET=lunchsync_jwt_secret_key_2024
```

### Frontend (Optional)
```
REACT_APP_API_URL=https://your-backend-url.vercel.app/api
```

---

## 💡 Recommended Deployment Architecture

For production:

```
Frontend (Vercel) → Backend (Railway/Render) → MongoDB Atlas
```

This avoids Vercel's serverless cold start issues with database connections.

---

Need help? Check the error logs in your Vercel/Railway dashboard!
