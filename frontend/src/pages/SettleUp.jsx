import { useEffect, useState } from 'react'
import { api } from '../api/client'

const money = (v) => '₹' + Math.abs(Math.round(v)).toLocaleString('en-IN')

export default function SettleUp() {
  const [data, setData] = useState(null)
  const [people, setPeople] = useState([])
  const [error, setError] = useState('')
  const [note, setNote] = useState('')

  const load = () =>
    Promise.all([api.get('/settlements/suggestions'), api.get('/users')])
      .then(([s, u]) => { setData(s); setPeople(u) })
      .catch((e) => setError(e.message))

  useEffect(() => { load() }, [])

  const nameOf = (id) => people.find((p) => String(p.id) === String(id))?.name || 'Someone'

  const recordCash = async (t) => {
    try {
      await api.post('/settlements', { to: t.to, amount: t.amount, method: 'cash' })
      setNote(`Recorded ${money(t.amount)} to ${nameOf(t.to)}`)
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  const payOnline = async (t) => {
    setError('')
    try {
      const order = await api.post('/payments/order', { to: t.to, amount: t.amount })

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        order_id: order.orderId,
        name: 'Splitly',
        description: `Settling with ${nameOf(t.to)}`,
        handler: async (response) => {
          try {
            await api.post('/payments/verify', response)
            setNote('Payment verified. Balances updated.')
            load()
          } catch (e) {
            setError(e.message)
          }
        },
        modal: {
          ondismiss: () => api.post('/payments/cancel', { orderId: order.orderId }).catch(() => {})
        },
        theme: { color: '#0F6E56' }
      })

      rzp.on('payment.failed', () => setError('Your bank declined the payment. Nothing was charged.'))
      rzp.open()
    } catch (e) {
      setError(e.message)
    }
  }

  if (error && !data) return <p className="error">{error}</p>
  if (!data) return <p className="muted">Loading…</p>

  return (
    <>
      <p className="h1">Settle up</p>
      {error && <p className="error">{error}</p>}
      {note && <p className="pos" style={{ fontSize: 13 }}>{note}</p>}

      <div className="card">
        <p className="metric-label">Your overall balance</p>
        <p className="h1" style={{ marginBottom: 0 }}>
          <span className={data.balance < 0 ? 'neg' : data.balance > 0 ? 'pos' : ''}>
            {data.balance < 0 ? '−' : ''}{money(data.balance)}
          </span>
        </p>
      </div>

      <div className="card">
        <p className="h2">You pay</p>
        {data.youPay.length === 0 && <p className="empty">Nothing to pay. You are square with everyone.</p>}
        {data.youPay.map((t, i) => (
          <div key={i} className="row">
            <span className="avatar">{nameOf(t.to).slice(0, 1)}</span>
            <span style={{ flex: 1 }}>{nameOf(t.to)}</span>
            <span className="neg" style={{ fontWeight: 500 }}>{money(t.amount)}</span>
            <button onClick={() => recordCash(t)} style={{ height: 32, fontSize: 13 }}>Cash</button>
            <button className="primary" onClick={() => payOnline(t)} style={{ height: 32, fontSize: 13 }}>Pay online</button>
          </div>
        ))}
        <p className="dim" style={{ marginBottom: 0 }}>Recording a payment updates balances. It does not move money by itself.</p>
      </div>

      <div className="card">
        <p className="h2">You receive</p>
        {data.youReceive.length === 0 && <p className="empty">Nobody owes you right now.</p>}
        {data.youReceive.map((t, i) => (
          <div key={i} className="row">
            <span className="avatar">{nameOf(t.from).slice(0, 1)}</span>
            <span style={{ flex: 1 }}>{nameOf(t.from)}</span>
            <span className="pos" style={{ fontWeight: 500 }}>{money(t.amount)}</span>
          </div>
        ))}
      </div>
    </>
  )
}
