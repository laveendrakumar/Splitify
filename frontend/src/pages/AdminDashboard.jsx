import { useEffect, useState } from 'react'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const money = (v) => '₹' + Math.abs(Math.round(v)).toLocaleString('en-IN')

export default function AdminDashboard() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)
  const [users, setUsers] = useState([])
  const [expenses, setExpenses] = useState([])
  const [error, setError] = useState('')

  const load = () =>
    Promise.all([api.get('/users/stats'), api.get('/users'), api.get('/expenses')])
      .then(([s, u, e]) => { setStats(s); setUsers(u); setExpenses(e) })
      .catch((e) => setError(e.message))

  useEffect(() => { load() }, [])

  const setRole = async (id, role) => {
    try {
      await api.patch(`/users/${id}/role`, { role })
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  if (error && !stats) return <p className="error">{error}</p>
  if (!stats) return <p className="muted">Loading…</p>

  return (
    <>
      <p className="h1">Admin <span className="badge">everything</span></p>
      {error && <p className="error">{error}</p>}

      <div className="metrics" style={{ marginBottom: 16 }}>
        <div className="metric"><p className="metric-label">Users</p><p className="metric-value">{stats.users}</p></div>
        <div className="metric"><p className="metric-label">Expenses</p><p className="metric-value">{stats.expenses}</p></div>
        <div className="metric"><p className="metric-label">Settlements</p><p className="metric-value">{stats.settlements}</p></div>
        <div className="metric"><p className="metric-label">Unsettled</p><p className="metric-value warn">{money(stats.unsettled)}</p></div>
      </div>

      <div className="card">
        <p className="h2">Users</p>
        {users.map((u) => (
          <div key={u.id} className="row">
            <span className="avatar">{u.name.slice(0, 1)}</span>
            <span style={{ flex: 1 }}>{u.name}<span className="sub">{u.email}</span></span>
            <span className="badge">{u.role}</span>
            <span className={u.balance < 0 ? 'neg' : u.balance > 0 ? 'pos' : 'muted'} style={{ minWidth: 86, textAlign: 'right' }}>
              {u.balance === 0 ? 'settled' : `${u.balance < 0 ? 'owes' : 'gets'} ${money(u.balance)}`}
            </span>
            {u.id !== user.id && (
              <button style={{ height: 30, fontSize: 12 }} onClick={() => setRole(u.id, u.role === 'admin' ? 'user' : 'admin')}>
                {u.role === 'admin' ? 'Demote' : 'Promote'}
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="card">
        <p className="h2">All expenses</p>
        {expenses.length === 0 && <p className="empty">No expenses in the system yet.</p>}
        {expenses.slice(0, 25).map((e) => (
          <div key={e._id} className="row">
            <span style={{ flex: 1 }}>{e.description}<span className="sub">{e.group?.name} · {e.paidBy?.name} · {e.splitMode}</span></span>
            <span style={{ fontWeight: 500 }}>{money(e.amount)}</span>
          </div>
        ))}
      </div>
    </>
  )
}
