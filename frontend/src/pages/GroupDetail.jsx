import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const money = (v) => '₹' + Math.abs(Math.round(v)).toLocaleString('en-IN')

export default function GroupDetail() {
  const { id } = useParams()
  const { user } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/groups/${id}`).then(setData).catch((e) => setError(e.message))
  }, [id])

  if (error) return <p className="error">{error}</p>
  if (!data) return <p className="muted">Loading…</p>

  const mine = data.balances.find((b) => String(b.id) === String(user.id))?.balance || 0

  return (
    <>
      <p className="h1">{data.group.name}</p>
      <p className="dim" style={{ marginTop: 0 }}>{data.group.members.length} members · {data.expenses.length} expenses</p>

      <div className="card">
        <p className="metric-label">Your balance in this group</p>
        <p className="h1" style={{ marginBottom: 12 }}>
          <span className={mine < 0 ? 'neg' : mine > 0 ? 'pos' : ''}>{mine < 0 ? '−' : ''}{money(mine)}</span>
        </p>
        <Link to={`/groups/${id}/add`}><button className="primary">Add expense</button></Link>
      </div>

      <div className="card">
        <p className="h2">Members</p>
        {data.balances.map((b) => (
          <div key={b.id} className="row">
            <span style={{ flex: 1 }}>{b.name}{String(b.id) === String(user.id) ? ' (you)' : ''}</span>
            <span className={b.balance < 0 ? 'neg' : b.balance > 0 ? 'pos' : 'muted'}>
              {b.balance === 0 ? 'settled' : `${b.balance < 0 ? 'owes' : 'gets'} ${money(b.balance)}`}
            </span>
          </div>
        ))}
      </div>

      {data.transfers.length > 0 && (
        <div className="card">
          <p className="h2">Simplified settlement</p>
          {data.transfers.map((t, i) => {
            const from = data.balances.find((b) => String(b.id) === String(t.from))?.name || 'Someone'
            const to = data.balances.find((b) => String(b.id) === String(t.to))?.name || 'Someone'
            return (
              <div key={i} className="row">
                <span style={{ flex: 1 }}>{from} <i className="ti ti-arrow-right dim" aria-hidden="true" /> {to}</span>
                <span>{money(t.amount)}</span>
              </div>
            )
          })}
        </div>
      )}

      <div className="card">
        <p className="h2">Expenses</p>
        {data.expenses.length === 0 && <p className="empty">No expenses yet. Add the first one.</p>}
        {data.expenses.map((e) => {
          const share = e.shares.find((s) => String(s.user?._id || s.user) === String(user.id))?.amount || 0
          const paidByMe = String(e.paidBy?._id || e.paidBy) === String(user.id)
          const delta = paidByMe ? e.amount - share : -share
          return (
            <div key={e._id} className="row">
              <span className="avatar"><i className="ti ti-receipt" aria-hidden="true" /></span>
              <span style={{ flex: 1 }}>
                {e.description}
                <span className="sub">{e.paidBy?.name || 'Someone'} paid {money(e.amount)} · {e.splitMode}</span>
              </span>
              <span className={delta < 0 ? 'neg' : 'pos'}>{delta < 0 ? 'you owe' : 'you get'} {money(delta)}</span>
            </div>
          )
        })}
      </div>
    </>
  )
}
