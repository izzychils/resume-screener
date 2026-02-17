# 🚀 How to Push This Project to GitHub

Follow these steps **exactly** in your terminal (PowerShell or Command Prompt).

---

## Step 1: Create a GitHub Repository

1. Go to [github.com/new](https://github.com/new)
2. Fill in:
   - **Repository name**: `resume-screener`
   - **Description**: `AI-Powered Resume Screening System`
   - **Visibility**: Private (recommended — it contains API config)
   - **DO NOT** check "Add a README" or ".gitignore" (we already have them)
3. Click **"Create repository"**
4. Copy the repository URL — it will look like:
   ```
   https://github.com/YOUR_USERNAME/resume-screener.git
   ```

---

## Step 2: Initialize Git (One-Time Setup)

Open a terminal in the project root folder (`resume screener` folder):

```powershell
cd "C:\Users\OS\Desktop\resume screener"
```

Initialize the git repository:

```powershell
git init
```

---

## Step 3: Verify .gitignore

Make sure your `.env` file (with API keys) will NOT be pushed. Run:

```powershell
git status
```

You should **NOT** see `Resume_Screener/.env` in the list. If you do, the `.gitignore` isn't working — double check the `.gitignore` file exists at the root.

---

## Step 4: Stage All Files

```powershell
git add .
```

Then verify what's staged:

```powershell
git status
```

**Important**: Make sure these are NOT listed:
- `.env` (contains your real API keys)
- `node_modules/` (frontend dependencies)
- `.venv/` (Python virtual environment)
- `__pycache__/` (Python cache)

If any of those appear, the `.gitignore` may need adjusting.

---

## Step 5: Make Your First Commit

```powershell
git commit -m "Initial commit: AI Resume Screening System"
```

---

## Step 6: Connect to GitHub

Replace `YOUR_USERNAME` with your actual GitHub username:

```powershell
git remote add origin https://github.com/YOUR_USERNAME/resume-screener.git
```

---

## Step 7: Push to GitHub

```powershell
git branch -M main
git push -u origin main
```

If prompted, log in with your GitHub credentials or Personal Access Token.

---

## Step 8: Verify

Go to `https://github.com/YOUR_USERNAME/resume-screener` in your browser. You should see all your files with the README displayed on the main page.

---

## 🔄 Future Updates

After making changes, push updates with:

```powershell
git add .
git commit -m "describe your changes here"
git push
```

---

## 📤 Sharing With Your Friend

Once pushed to GitHub, share the repo URL with your friend. They should:

1. Clone the repo:
   ```bash
   git clone https://github.com/YOUR_USERNAME/resume-screener.git
   ```
2. Follow the setup instructions in `README.md`
3. Create their own `.env` file with their own API keys (using `.env.example` as a template)

---

## ⚠️ Security Reminder

- **NEVER commit your `.env` file** — it contains real API keys
- The `.gitignore` file is already configured to exclude it
- Your friend should create their own API keys for Appwrite, Google, and Qdrant
- If you accidentally push secrets, rotate your API keys immediately
