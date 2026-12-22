import { useEffect, useMemo, useState } from 'react'
import './App.css'

const api = async (path, options = {}) => {
  const response = await fetch(`/api${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options.headers },
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || 'Request failed. Is the Flask server running?')
  return data
}

const money = (amount) => `₹${Number(amount || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`
const today = () => new Date().toISOString().slice(0, 10)
const navItems = [
  ['dashboard', '◫', 'Dashboard'],
  ['transactions', '↕', 'Transactions'],
  ['emi', '₹', 'EMI Calculator'],
  ['investments', '◈', 'Investments'],
  ['assistant', '✦', 'AI Assistant'],
]

function App() {
  const [page, setPage] = useState('dashboard')
  const [summary, setSummary] = useState({ income: 0, expenses: 0, balance: 0, savings_rate: 0 })
  const [transactions, setTransactions] = useState([])
  const [investments, setInvestments] = useState([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(true)
  const [form, setForm] = useState({ type: 'expense', amount: '', category: '', note: '', date: today() })
  const [investmentForm, setInvestmentForm] = useState({ name: '', asset_type: 'Mutual fund', amount: '', current_value: '' })
  const [emi, setEmi] = useState({ principal: '', annual_rate: '8.5', years: '5' })
  const [emiResult, setEmiResult] = useState(null)
  const [question, setQuestion] = useState('')
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)

  async function refresh() {
    setLoading(true)
    try {
      const [summaryData, transactionData, investmentData] = await Promise.all([
        api('/dashboard'), api('/transactions'), api('/investments'),
      ])
      setSummary(summaryData)
      setTransactions(transactionData)
      setInvestments(investmentData)
      setMessage('')
    } catch (error) {
      setMessage(`${error.message} Start the backend with the README instructions.`)
    } finally { setLoading(false) }
  }

  useEffect(() => {
    let cancelled = false
    async function loadInitialData() {
      try {
        const [summaryData, transactionData, investmentData] = await Promise.all([
          api('/dashboard'), api('/transactions'), api('/investments'),
        ])
        if (cancelled) return
        setSummary(summaryData)
        setTransactions(transactionData)
        setInvestments(investmentData)
        setMessage('')
      } catch (error) {
        if (!cancelled) setMessage(`${error.message} Start the backend with the README instructions.`)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }
    loadInitialData()
    return () => { cancelled = true }
  }, [])

  const portfolio = useMemo(() => investments.reduce((sum, item) => sum + Number(item.current_value), 0), [investments])
  const invested = useMemo(() => investments.reduce((sum, item) => sum + Number(item.amount), 0), [investments])

  async function addTransaction(event) {
    event.preventDefault()
    setBusy(true)
    try {
      await api('/transactions', { method: 'POST', body: JSON.stringify({ ...form, amount: Number(form.amount) }) })
      setForm({ type: 'expense', amount: '', category: '', note: '', date: today() })
      await refresh()
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  async function removeTransaction(id) {
    try { await api(`/transactions/${id}`, { method: 'DELETE' }); await refresh() }
    catch (error) { setMessage(error.message) }
  }

  async function addInvestment(event) {
    event.preventDefault()
    setBusy(true)
    try {
      await api('/investments', { method: 'POST', body: JSON.stringify({ ...investmentForm, amount: Number(investmentForm.amount), current_value: Number(investmentForm.current_value || investmentForm.amount) }) })
      setInvestmentForm({ name: '', asset_type: 'Mutual fund', amount: '', current_value: '' })
      await refresh()
    } catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  async function removeInvestment(id) {
    try { await api(`/investments/${id}`, { method: 'DELETE' }); await refresh() }
    catch (error) { setMessage(error.message) }
  }

  async function calculateEmi(event) {
    event.preventDefault(); setBusy(true); setEmiResult(null)
    try { setEmiResult(await api('/emi', { method: 'POST', body: JSON.stringify({ principal: Number(emi.principal), annual_rate: Number(emi.annual_rate), years: Number(emi.years) }) })) }
    catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  async function askAssistant(event) {
    event.preventDefault(); setBusy(true); setAnswer('')
    try { const data = await api('/assistant', { method: 'POST', body: JSON.stringify({ question, summary, investments }) }); setAnswer(data.answer) }
    catch (error) { setMessage(error.message) } finally { setBusy(false) }
  }

  return <div className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#dashboard" onClick={() => setPage('dashboard')}><span className="brand-mark">f</span><span>finnova<span className="brand-ai"> AI</span><small>PERSONAL FINANCE</small></span></a>
      <p className="nav-label">WORKSPACE</p>
      <nav>{navItems.map(([id, icon, title]) => <button key={id} className={`nav-item ${page === id ? 'selected' : ''}`} onClick={() => { setPage(id); setMessage('') }}><span>{icon}</span>{title}{id === 'assistant' && <i>NEW</i>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="secure-icon">✓</div><p><b>Your data, your control</b><br />Stored in your local database</p><small>FINNOVA AI · v1.0</small></div>
    </aside>

    <main className="main-content">
      <header className="topbar"><div><p className="eyebrow">PERSONAL FINANCE PLATFORM</p><h1>{navItems.find(([id]) => id === page)?.[2] || 'Dashboard'}</h1></div><div className="topbar-right"><span className="today-label">{new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium' }).format(new Date())}</span><div className="avatar">SY</div></div></header>
      {message && <div className="notice" role="alert"><span>{message}</span><button onClick={() => setMessage('')} aria-label="Dismiss">×</button></div>}

      {page === 'dashboard' && <>
        <section className="hero-card"><div><span className="hero-kicker">YOUR MONEY, IN FOCUS</span><h2>A clearer view of your finances.</h2><p>Track cash flow, plan repayments, and keep your goals moving forward.</p></div><div className="hero-orbit"><span>₹</span></div></section>
        <section className="stats-grid">
          <Stat title="Monthly income" value={money(summary.income)} icon="↗" tone="green" note="This month" />
          <Stat title="Monthly expenses" value={money(summary.expenses)} icon="↘" tone="orange" note="This month" />
          <Stat title="Available balance" value={money(summary.balance)} icon="₹" tone="purple" note={`${summary.savings_rate}% savings rate`} />
          <Stat title="Investment value" value={money(portfolio)} icon="◈" tone="blue" note={`${money(portfolio - invested)} total returns`} />
        </section>
        <div className="dashboard-grid">
          <section className="card transactions-card"><div className="section-head"><div><h3>Recent activity</h3><p>Your latest income and expenses</p></div><button className="text-button" onClick={() => setPage('transactions')}>View all →</button></div>
            <TransactionList items={transactions.slice(0, 5)} onDelete={removeTransaction} />
            {!transactions.length && !loading && <EmptyState text="Add your first transaction to see your cash flow here." />}
          </section>
          <section className="card insights-card"><div className="section-head"><div><h3>Portfolio snapshot</h3><p>Your tracked investments</p></div><button className="icon-button" onClick={() => setPage('investments')}>↗</button></div>
            <div className="portfolio-total">{money(portfolio)}<small>current value</small></div>
            <div className="progress-track"><span style={{ width: `${portfolio ? Math.min(100, Math.max(5, invested / portfolio * 100)) : 0}%` }} /></div>
            <div className="portfolio-meta"><span>Invested <b>{money(invested)}</b></span><span>Returns <b className={portfolio >= invested ? 'positive' : 'negative'}>{money(portfolio - invested)}</b></span></div>
            <button className="secondary-button full" onClick={() => setPage('assistant')}>Get a financial insight <span>✦</span></button>
          </section>
        </div>
      </>}

      {page === 'transactions' && <div className="page-grid"><section className="card form-card"><div className="section-head"><div><h3>Add a transaction</h3><p>Record money in or money out</p></div></div><form onSubmit={addTransaction} className="form-stack">
        <label>Transaction type<div className="segmented"><button type="button" className={form.type === 'expense' ? 'active' : ''} onClick={() => setForm({ ...form, type: 'expense' })}>Expense</button><button type="button" className={form.type === 'income' ? 'active' : ''} onClick={() => setForm({ ...form, type: 'income' })}>Income</button></div></label>
        <label>Amount (₹)<input required type="number" min="0.01" step="0.01" placeholder="e.g. 2,500" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></label>
        <label>Category<input required maxLength="60" placeholder="e.g. Groceries, Salary" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })} /></label>
        <label>Date<input required type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></label>
        <label>Note <span className="optional">Optional</span><input maxLength="200" placeholder="Add a short note" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></label>
        <button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Save transaction'}</button>
      </form></section><section className="card"><div className="section-head"><div><h3>Transaction history</h3><p>{transactions.length} recorded entries</p></div></div><TransactionList items={transactions} onDelete={removeTransaction} /><EmptyState text={!transactions.length ? 'Your transactions will appear here.' : ''} /></section></div>}

      {page === 'emi' && <section className="card calculator-card"><div className="section-head"><div><h3>Plan a loan repayment</h3><p>Estimate your monthly payment using the Finnova API.</p></div><span className="card-icon">₹</span></div><form onSubmit={calculateEmi} className="emi-form"><label>Loan amount (₹)<input required type="number" min="1" step="any" placeholder="500000" value={emi.principal} onChange={e => setEmi({ ...emi, principal: e.target.value })} /></label><label>Annual interest rate (%)<input required type="number" min="0" step="0.01" value={emi.annual_rate} onChange={e => setEmi({ ...emi, annual_rate: e.target.value })} /></label><label>Loan tenure (years)<input required type="number" min="0.1" step="0.1" value={emi.years} onChange={e => setEmi({ ...emi, years: e.target.value })} /></label><button className="primary-button" disabled={busy}>{busy ? 'Calculating…' : 'Calculate monthly EMI →'}</button></form>
        {emiResult && <div className="emi-output"><div><small>MONTHLY EMI</small><strong>{money(emiResult.monthly_emi)}</strong></div><div><small>TOTAL INTEREST</small><strong>{money(emiResult.total_interest)}</strong></div><div><small>TOTAL PAYMENT</small><strong>{money(emiResult.total_payment)}</strong></div></div>}
      </section>}

      {page === 'investments' && <div className="page-grid"><section className="card form-card"><div className="section-head"><div><h3>Track an investment</h3><p>Keep an eye on your portfolio</p></div></div><form onSubmit={addInvestment} className="form-stack"><label>Investment name<input required maxLength="100" placeholder="e.g. Nifty 50 Index Fund" value={investmentForm.name} onChange={e => setInvestmentForm({ ...investmentForm, name: e.target.value })} /></label><label>Asset type<select value={investmentForm.asset_type} onChange={e => setInvestmentForm({ ...investmentForm, asset_type: e.target.value })}><option>Mutual fund</option><option>Stocks</option><option>Fixed deposit</option><option>ETF</option><option>Gold</option><option>Other</option></select></label><label>Amount invested (₹)<input required type="number" min="0.01" step="any" value={investmentForm.amount} onChange={e => setInvestmentForm({ ...investmentForm, amount: e.target.value })} /></label><label>Current value (₹)<input type="number" min="0" step="any" placeholder="Defaults to invested amount" value={investmentForm.current_value} onChange={e => setInvestmentForm({ ...investmentForm, current_value: e.target.value })} /></label><button className="primary-button" disabled={busy}>{busy ? 'Saving…' : 'Add to portfolio'}</button></form></section><section className="card"><div className="section-head"><div><h3>Portfolio insights</h3><p>{investments.length} tracked investments</p></div></div><div className="portfolio-banner"><small>PORTFOLIO VALUE</small><strong>{money(portfolio)}</strong><span>Invested {money(invested)} · Returns <b className={portfolio >= invested ? 'positive' : 'negative'}>{money(portfolio - invested)}</b></span></div><div className="investment-list">{investments.map(item => <div className="investment-row" key={item.id}><div className="asset-icon">◈</div><div className="asset-name"><b>{item.name}</b><small>{item.asset_type} · Invested {money(item.amount)}</small></div><div className="asset-value"><b>{money(item.current_value)}</b><small className={item.current_value >= item.amount ? 'positive' : 'negative'}>{item.amount ? `${((item.current_value - item.amount) / item.amount * 100).toFixed(1)}%` : '—'}</small></div><button className="delete-button" onClick={() => removeInvestment(item.id)} aria-label={`Delete ${item.name}`}>×</button></div>)}{!investments.length && <EmptyState text="Add an investment to start tracking portfolio value and returns." />}</div></section></div>}

      {page === 'assistant' && <div className="assistant-layout"><section className="assistant-intro"><div className="assistant-spark">✦</div><p className="eyebrow">FINNOVA MONEY COACH</p><h2>Small steps. Stronger finances.</h2><p>Ask a question about budgeting, savings, or your recorded portfolio. The built-in assistant uses your dashboard totals to give practical, general guidance.</p><div className="prompt-chips">{['How can I improve my savings?', 'Summarize my portfolio', 'What should I track this month?'].map(text => <button key={text} onClick={() => setQuestion(text)}>{text} <span>↗</span></button>)}</div></section><section className="card chat-card"><div className="chat-heading"><div className="assistant-avatar">✦</div><div><b>Finnova Assistant</b><small>Personal finance guidance · General information</small></div><span className="online-dot" /></div><div className="chat-body">{answer ? <><div className="chat-bubble user-bubble">{question}</div><div className="chat-bubble assistant-bubble">{answer}</div></> : <div className="chat-empty"><span>✦</span><b>What would you like to work on?</b><p>Try asking about your budget, savings, or tracked investments.</p></div>}</div><form className="chat-form" onSubmit={askAssistant}><input required maxLength="500" placeholder="Ask a finance question…" value={question} onChange={e => setQuestion(e.target.value)} /><button disabled={busy} aria-label="Send question">{busy ? '…' : '↑'}</button></form><small className="chat-disclaimer">General educational guidance only. Not a substitute for a qualified financial adviser.</small></section></div>}

      <footer className="app-footer"><span>Finnova AI</span> · Your personal finance workspace <button onClick={refresh}>↻ Refresh data</button></footer>
    </main>
  </div>
}

function Stat({ title, value, icon, tone, note }) { return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><p>{title}</p><strong>{value}</strong><small>{note}</small></div> }
function EmptyState({ text }) { return text ? <div className="empty-state"><span>◌</span><p>{text}</p></div> : null }
function TransactionList({ items, onDelete }) { return <div className="transaction-list">{items.map(item => <div className="transaction-row" key={item.id}><div className={`transaction-icon ${item.type}`}>{item.type === 'income' ? '↗' : '↘'}</div><div className="transaction-name"><b>{item.category}</b><small>{item.note || item.date}</small></div><div className={`transaction-amount ${item.type}`}>{item.type === 'income' ? '+' : '−'}{money(item.amount)}</div>{onDelete && <button className="delete-button" onClick={() => onDelete(item.id)} aria-label={`Delete ${item.category}`}>×</button>}</div>)}</div> }

export default App
