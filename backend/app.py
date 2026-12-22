import os
from datetime import date, datetime
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS
from dotenv import load_dotenv
from flask_sqlalchemy import SQLAlchemy
from sqlalchemy import extract

load_dotenv(Path(__file__).with_name(".env"))
app = Flask(__name__)
database_url = os.getenv("DATABASE_URL", "sqlite:///finnova.db")
if database_url.startswith("postgres://"):
    database_url = database_url.replace("postgres://", "postgresql://", 1)
app.config["SQLALCHEMY_DATABASE_URI"] = database_url
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
db = SQLAlchemy(app)
CORS(app, resources={r"/api/*": {"origins": os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")}})


class Transaction(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    type = db.Column(db.String(10), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    category = db.Column(db.String(60), nullable=False)
    note = db.Column(db.String(200), nullable=False, default="")
    date = db.Column(db.Date, nullable=False, default=date.today)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def as_dict(self):
        return {"id": self.id, "type": self.type, "amount": self.amount,
                "category": self.category, "note": self.note, "date": self.date.isoformat()}


class Investment(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    asset_type = db.Column(db.String(40), nullable=False)
    amount = db.Column(db.Float, nullable=False)
    current_value = db.Column(db.Float, nullable=False)
    created_at = db.Column(db.DateTime, nullable=False, default=datetime.utcnow)

    def as_dict(self):
        return {"id": self.id, "name": self.name, "asset_type": self.asset_type,
                "amount": self.amount, "current_value": self.current_value}


def json_error(message, status=400):
    return jsonify({"error": message}), status


def positive_number(data, key, *, allow_zero=False):
    try:
        value = float(data[key])
    except (KeyError, TypeError, ValueError):
        return None
    if value != value or value in (float("inf"), float("-inf")):
        return None
    if value < 0 or (value == 0 and not allow_zero):
        return None
    return value


@app.get("/api/health")
def health():
    return jsonify({"status": "ok", "database": "connected"})


@app.get("/api/dashboard")
def dashboard():
    today = date.today()
    rows = Transaction.query.filter(
        extract("year", Transaction.date) == today.year,
        extract("month", Transaction.date) == today.month,
    ).all()
    income = sum(row.amount for row in rows if row.type == "income")
    expenses = sum(row.amount for row in rows if row.type == "expense")
    return jsonify({"income": round(income, 2), "expenses": round(expenses, 2),
                    "balance": round(income - expenses, 2),
                    "savings_rate": round((income - expenses) / income * 100) if income else 0})


@app.route("/api/transactions", methods=["GET", "POST"])
def transactions():
    if request.method == "GET":
        rows = Transaction.query.order_by(Transaction.date.desc(), Transaction.id.desc()).all()
        return jsonify([row.as_dict() for row in rows])
    data = request.get_json(silent=True) or {}
    kind = data.get("type")
    category = str(data.get("category", "")).strip()
    if kind not in ("income", "expense"):
        return json_error("Type must be income or expense.")
    amount = positive_number(data, "amount")
    if amount is None:
        return json_error("Enter an amount greater than zero.")
    if not category or len(category) > 60:
        return json_error("Category is required and must be under 60 characters.")
    try:
        entry_date = date.fromisoformat(data.get("date", date.today().isoformat()))
    except (TypeError, ValueError):
        return json_error("Enter a valid date.")
    row = Transaction(type=kind, amount=amount, category=category,
                      note=str(data.get("note", ""))[:200], date=entry_date)
    db.session.add(row)
    db.session.commit()
    return jsonify(row.as_dict()), 201


@app.delete("/api/transactions/<int:entry_id>")
def delete_transaction(entry_id):
    row = db.session.get(Transaction, entry_id)
    if not row:
        return json_error("Transaction not found.", 404)
    db.session.delete(row)
    db.session.commit()
    return jsonify({"deleted": True})


@app.route("/api/investments", methods=["GET", "POST"])
def investments():
    if request.method == "GET":
        return jsonify([row.as_dict() for row in Investment.query.order_by(Investment.created_at.desc()).all()])
    data = request.get_json(silent=True) or {}
    name = str(data.get("name", "")).strip()
    asset_type = str(data.get("asset_type", "Other")).strip()
    amount = positive_number(data, "amount")
    current_value = positive_number(data, "current_value", allow_zero=True)
    if not name or len(name) > 100:
        return json_error("Investment name is required and must be under 100 characters.")
    if not asset_type or len(asset_type) > 40:
        return json_error("Enter a valid investment type.")
    if amount is None or current_value is None:
        return json_error("Enter valid invested and current values.")
    row = Investment(name=name, asset_type=asset_type, amount=amount, current_value=current_value)
    db.session.add(row)
    db.session.commit()
    return jsonify(row.as_dict()), 201


@app.delete("/api/investments/<int:investment_id>")
def delete_investment(investment_id):
    row = db.session.get(Investment, investment_id)
    if not row:
        return json_error("Investment not found.", 404)
    db.session.delete(row)
    db.session.commit()
    return jsonify({"deleted": True})


@app.post("/api/emi")
def calculate_emi():
    data = request.get_json(silent=True) or {}
    principal = positive_number(data, "principal")
    annual_rate = positive_number(data, "annual_rate", allow_zero=True)
    years = positive_number(data, "years")
    if principal is None or annual_rate is None or years is None:
        return json_error("Enter a positive loan amount and tenure, and a non-negative interest rate.")
    months = round(years * 12)
    if months < 1 or months > 1200:
        return json_error("Loan tenure must be between one month and 100 years.")
    monthly_rate = annual_rate / 1200
    emi = principal / months if monthly_rate == 0 else principal * monthly_rate / (1 - (1 + monthly_rate) ** -months)
    total_payment = emi * months
    return jsonify({"monthly_emi": round(emi, 2), "total_interest": round(total_payment - principal, 2),
                    "total_payment": round(total_payment, 2), "months": months})


@app.post("/api/assistant")
def assistant():
    data = request.get_json(silent=True) or {}
    question = str(data.get("question", "")).strip()
    if not question:
        return json_error("Ask a question to get started.")
    if len(question) > 500:
        return json_error("Keep your question under 500 characters.")
    summary = data.get("summary") or {}
    income = float(summary.get("income", 0) or 0)
    expenses = float(summary.get("expenses", 0) or 0)
    balance = float(summary.get("balance", income - expenses) or 0)
    savings_rate = float(summary.get("savings_rate", 0) or 0)
    investments = data.get("investments") or []
    portfolio = sum(float(item.get("current_value", 0) or 0) for item in investments)
    invested = sum(float(item.get("amount", 0) or 0) for item in investments)
    q = question.lower()
    if any(word in q for word in ("portfolio", "investment", "invest")):
        answer = (f"Your tracked portfolio is currently {portfolio:,.2f} rupees against {invested:,.2f} rupees invested. "
                  f"That is an unrealized change of {portfolio - invested:,.2f} rupees. Review fees, time horizon, and diversification before making changes.")
    elif any(word in q for word in ("budget", "expense", "spend", "track")):
        answer = (f"This month you have recorded {income:,.2f} rupees of income and {expenses:,.2f} rupees of expenses, leaving {balance:,.2f} rupees. "
                  "Review your largest categories weekly and set a realistic limit for discretionary spending.")
    elif any(word in q for word in ("save", "saving", "savings")):
        answer = (f"Your recorded savings rate this month is {savings_rate:.0f}%. A practical first step is to schedule a small automatic transfer after payday, "
                  "then build an emergency fund around your own income stability and essential costs.")
    else:
        answer = (f"Based on this month's records, your income is {income:,.2f} rupees, expenses are {expenses:,.2f} rupees, and the recorded balance is {balance:,.2f} rupees. "
                  "Pick one goal, track the related spending for a month, and review progress before changing your plan.")
    return jsonify({"answer": answer, "mode": "built-in-guidance"})


with app.app_context():
    db.create_all()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", "5001")), debug=os.getenv("FLASK_DEBUG") == "1")
