# Finnova AI

Finnova AI is a personal finance dashboard built with React, Vite, Flask, and SQLAlchemy. It records income and expenses, calculates loan EMIs, tracks investments, and provides a built-in finance guidance assistant.

## Requirements

- Node.js 20.19+ or 22.12+
- Python 3.10+ (install from python.org and enable the PATH option; restart VS Code after installing)
- PostgreSQL 14+ for persistent PostgreSQL storage (optional for a quick local start)

## Run the app on Windows

Run the backend and frontend in **two separate VS Code terminals**. Keep both terminals open while using Finnova AI.

### 1. Start the backend

In the first terminal, go to the backend folder:

```powershell
cd "C:\Users\Saumy Yash\Downloads\Finnova-AI-main\Finnova-AI-main\backend"
```

One-time setup (skip if `backend/.venv` and its packages are already installed):

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

If `python` is not recognized, use the installed Python executable to create the environment:

```powershell
& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" -m venv .venv
```

To use PostgreSQL, install and start PostgreSQL, create a database called `finnova`, then edit `backend/.env` and uncomment/set `DATABASE_URL` to your local PostgreSQL connection, for example:

```text
DATABASE_URL=postgresql+psycopg://postgres:YOUR_PASSWORD@localhost:5432/finnova
```

If PostgreSQL is not configured, the backend defaults to a local SQLite database. The backend reads `backend/.env` when it starts. After setup, start Flask from the backend folder:

```powershell
.\.venv\Scripts\python.exe app.py
```

The terminal should show Flask running on `http://127.0.0.1:5001`. Tables are created automatically on first start. You can check the backend at `http://127.0.0.1:5001/api/health`; a healthy response contains `"status":"ok"`.

### 2. Start the frontend

Open a second terminal and go to the project root (the folder containing `package.json`):

```powershell
cd "C:\Users\Saumy Yash\Downloads\Finnova-AI-main\Finnova-AI-main"
npm.cmd install
npm.cmd run dev -- --host 127.0.0.1 --port 5174
```

Open `http://127.0.0.1:5174` in your browser (or the URL Vite prints). Vite forwards API requests to Flask on port 5001. Use this URL so you don't accidentally open an older dev server on port 5173.

## Features

- Monthly income, expense, balance, and savings rate dashboard
- Database-backed income and expense tracking with dates, categories, notes, and deletion
- Flask EMI endpoint with monthly payment, total interest, and total payment
- Investment records with invested amount, current value, and return calculations
- Built-in finance assistant that uses the current dashboard and portfolio totals
- PostgreSQL support through `DATABASE_URL`; SQLite fallback for a quick local run

The assistant currently uses local, rule-based guidance and does not send financial data to an external AI service. Connecting a hosted language model requires an API provider and credentials.

## API routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Backend health check |
| `GET` | `/api/dashboard` | Current-month income, expenses, balance, and savings rate |
| `GET`, `POST` | `/api/transactions` | List or create transactions |
| `DELETE` | `/api/transactions/<id>` | Delete a transaction |
| `GET`, `POST` | `/api/investments` | List or create investment records |
| `DELETE` | `/api/investments/<id>` | Delete an investment |
| `POST` | `/api/emi` | Calculate a loan repayment |
| `POST` | `/api/assistant` | Get built-in financial guidance |

## Development scripts

| Command | Purpose |
| --- | --- |
| `npm.cmd run dev` | Start the Vite development server |
| `npm.cmd run build` | Build the frontend into `dist/` |
| `npm.cmd run preview` | Preview the production frontend |
| `npm.cmd run lint` | Run ESLint |

## Development roadmap

| Step | Work | Status |
| --- | --- | --- |
| 1 | React + Vite frontend setup | Complete |
| 2 | Flask backend setup | Complete |
| 3 | EMI calculator connected to Flask API | Complete |
| 4 | PostgreSQL database configuration | Complete (connect a local PostgreSQL server through `DATABASE_URL`) |
| 5 | Income & expense tracking with database | Complete |
| 6 | Dashboard: balance, income, expenses | Complete |
| 7 | Investment tracking and portfolio insights | Complete |
| 8 | Finance assistant integration | Complete (built-in guidance; external LLM not configured) |
| 9 | Testing and final project preparation | Frontend lint/build and backend API smoke checks pass with SQLite; PostgreSQL server connection remains environment-dependent |

## Final checks

With frontend dependencies installed, from the project root:

```powershell
npm.cmd run lint
npm.cmd run build
```

With backend requirements installed, from `backend/`:

```powershell
.\.venv\Scripts\python.exe -m compileall app.py
```
`