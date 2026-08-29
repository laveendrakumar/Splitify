import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const money = (v) => '₹' + Math.abs(Math.round(v)).toLocaleString('en-IN')

export default function AddExpense() {
  const { id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [group, setGroup] = useState(null)
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [paidBy, setPaidBy] = useState('')
  const [mode, setMode] = useState('equal')
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api.get(`/groups/${id}`).then((d) => {
      setGroup(d.group)
      setPaidBy(user.id)
      setRows(d.group.members.map((m) => ({ user: m._id, name: m.name, ratio: 1, percent: 0, amount: 0 })))
    }).catch((e) => setError(e.message))
  }, [id, user.id])

  const total = Math.round(Number(amount) || 0)

  const preview = useMemo(() => {
    if (!rows.length || !total) return rows.map(() => 0)
    if (mode === 'equal') {
      const base = Math.floor(total / rows.length)
      const left = total - base * rows.length
      return rows.map((_, i) => base + (i < left ? 1 : 0))
    }
    if (mode === 'ratio') {
      const sum = rows.reduce((t, r) => t + r.ratio, 0) || 1
      return rows.map((r) => Math.round((total * r.ratio) / sum))
    }
    if (mode === 'percent') return rows.map((r) => Math.round((total * r.percent) / 100))
    return rows.map((r) => Math.round(r.amount))
  }, [rows, mode, total])

  const allocated = preview.reduce((t, v) => t + v, 0)
  const left = total - allocated

  const bump = (i, key, delta) =>
    setRows(rows.map((r, x) => (x === i ? { ...r, [key]: Math.max(0, r[key] + delta) } : r)))

  const setVal = (i, key, value) =>
    setRows(rows.map((r, x) => (x === i ? { ...r, [key]: Math.max(0, Number(value) || 0) } : r)))

  const save = async () => {
    if (!description.trim()) return setError('Add a description')
    if (total < 1) return setError('Enter an amount')
    if (mode !== 'equal' && left !== 0) return setError(`Shares are off by ${money(left)}`)

    setBusy(true)
    setError('')
    try {
      await api.post('/expenses', {
        group: id,
        description: description.trim(),
        amount: total,
        paidBy,
        splitMode: mode,
        members: rows.map((r, i) => ({ user: r.user, ratio: r.ratio, percent: r.percent, amount: preview[i] }))
      })
      navigate(`/groups/${id}`)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  if (!group) return <p className="muted">{error || 'Loading…'}</p>

  return (
    <>
      <p className="h1">Add expense</p>
      <div className="card">
        {error && <p className="error">{error}</p>}

        <div className="field">
          <label htmlFor="amt">Amount</label>
          <input id="amt" type="number" min="1" value={amount} onChange={(e) => { setAmount(e.target.value); setError('') }} placeholder="2400" />
        </div>
        <div className="field">
          <label htmlFor="desc">Description</label>
          <input id="desc" value={description} onChange={(e) => { setDescription(e.target.value); setError('') }} placeholder="Dinner at Barbeque Nation" />
        </div>
        <div className="field">
          <label htmlFor="pb">Paid by</label>
          <select id="pb" value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {group.members.map((m) => <option key={m._id} value={m._id}>{m.name}</option>)}
          </select>
        </div>

        <label>Split</label>
        <div className="seg">
          {['equal', 'ratio', 'percent', 'amount'].map((m) => (
            <button key={m} className={mode === m ? 'on' : ''} onClick={() => { setMode(m); setError('') }}>
              {m === 'equal' ? 'Equally' : m === 'ratio' ? 'Ratio' : m === 'percent' ? 'Percent' : 'Amount'}
            </button>
          ))}
        </div>

        {rows.map((r, i) => (
          <div key={r.user} className="row">
            <span className="avatar">{r.name.slice(0, 1)}</span>
            <span style={{ flex: 1 }}>{r.name}</span>

            {mode === 'ratio' && (
              <span className="stepper">
                <button onClick={() => bump(i, 'ratio', -1)} aria-label={`Fewer shares for ${r.name}`}>−</button>
                <span style={{ minWidth: 26, textAlign: 'center' }}>{r.ratio}x</span>
                <button onClick={() => bump(i, 'ratio', 1)} aria-label={`More shares for ${r.name}`}>+</button>
              </span>
            )}
            {mode === 'percent' && (
              <input type="number" value={r.percent} onChange={(e) => setVal(i, 'percent', e.target.value)} style={{ width: 76 }} aria-label={`Percent for ${r.name}`} />
            )}
            {mode === 'amount' && (
              <input type="number" value={r.amount} onChange={(e) => setVal(i, 'amount', e.target.value)} style={{ width: 96 }} aria-label={`Amount for ${r.name}`} />
            )}

            <span style={{ minWidth: 80, textAlign: 'right', fontWeight: 500 }}>{money(preview[i])}</span>
          </div>
        ))}

        <div style={{ display: 'flex', justifyContent: 'space-between', margin: '12px 0' }}>
          <span className="dim">
            {mode === 'equal' ? `Split equally between ${rows.length}` : mode === 'percent' ? `${rows.reduce((t, r) => t + r.percent, 0)}% allocated` : 'Shares set'}
          </span>
          <span className={left === 0 ? 'pos' : 'warn'}>{money(left)} {left < 0 ? 'over' : 'left'}</span>
        </div>

        <button className="primary full" onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save expense'}</button>
      </div>
    </>
  )
}
