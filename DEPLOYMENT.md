# Deployment Guide - InvFlow Pro

This document provides step-by-step instructions to push the code to a GitHub repository, build/publish Docker images, and deploy both the backend and frontend to free hosting platforms.

---

## 1. Version Control Setup (GitHub)

1. Create a new repository on [GitHub](https://github.com) named `inventory-order-management`.
2. Initialize git in the root folder of this project:
   ```bash
   git init
   git add .
   git commit -m "Initial commit: full-stack inventory & order management system"
   git branch -M main
   git remote add origin https://github.com/YOUR_GITHUB_USERNAME/inventory-order-management.git
   git push -u origin main
   ```

---

## 2. Docker Hub Image Publication

To publish your containerized backend to Docker Hub:

1. Log in to Docker Hub via CLI:
   ```bash
   docker login
   ```
2. Build the backend image (replace `YOUR_DOCKER_USERNAME` with your actual username):
   ```bash
   docker build -t YOUR_DOCKER_USERNAME/invflow-backend:latest ./backend
   ```
3. Push the image to Docker Hub:
   ```bash
   docker push YOUR_DOCKER_USERNAME/invflow-backend:latest
   ```

---

## 3. Backend Deployment (Render or Railway)

### Option A: Deploying on Render (Free Web Service)
1. Sign up/log in to [Render](https://render.com).
2. Create a new **PostgreSQL Database** service:
   - Name: `invflow-db`
   - Region: Choose closest to you (e.g., Oregon or Frankfurt)
   - Plan: Free
   - Copy the **Internal Database URL** (for database connections) and the **External Database URL**.
3. Create a new **Web Service**:
   - Choose "Build and deploy from a Git repository" or "Deploy an existing image from a registry".
   - If deploying from Git repository, select your connected GitHub repo.
     - **Runtime**: `Python`
     - **Build Command**: `pip install -r requirements.txt` (or choose Docker runtime if deploying as a container)
     - **Start Command**: `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - If deploying from Docker Registry (Docker Hub):
     - Registry Image URL: `YOUR_DOCKER_USERNAME/invflow-backend:latest`
4. Configure **Environment Variables**:
   - `DATABASE_URL`: Paste the Render PostgreSQL Database URL (Internal URL if web service is in the same Render region, else External URL).
5. Click **Deploy Web Service** and copy the public URL once deployed (e.g., `https://invflow-backend.onrender.com`).

---

## 4. Frontend Deployment (Vercel or Netlify)

### Option A: Deploying on Vercel (Recommended)
1. Sign up/log in to [Vercel](https://vercel.com).
2. Click **Add New** > **Project** and import your GitHub repository.
3. Configure the Project Settings:
   - **Framework Preset**: `Vite`
   - **Root Directory**: `frontend`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add **Environment Variables**:
   - Key: `VITE_API_URL`
   - Value: Paste your deployed Backend URL (e.g., `https://invflow-backend.onrender.com`). Make sure there is **no trailing slash** at the end.
5. Click **Deploy**. Vercel will build and serve your app. Copy the live URL (e.g., `https://invflow-frontend.vercel.app`).
