import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { useAuth } from '../context/AuthContext'

const money = (v) => '₹' + Math.abs(Math.round(v)).toLocaleString('en-IN')

export default function Dashboard() {
  const { user } = useAuth()
  const [groups, setGroups] = useState([])
  const [people, setPeople] = useState([])
  const [name, setName] = useState('')
  const [picked, setPicked] = useState([])
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  const load = () =>
    Promise.all([api.get('/groups'), api.get('/users')])
      .then(([g, u]) => { setGroups(g); setPeople(u) })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))

  useEffect(() => { load() }, [])

  const create = async () => {
    if (!name.trim()) return setError('Give the group a name')
    try {
      await api.post('/groups', { name: name.trim(), members: picked })
      setName('')
      setPicked([])
      setError('')
      load()
    } catch (e) {
      setError(e.message)
    }
  }

  const owed = groups.reduce((t, g) => t + Math.max(0, g.yourBalance), 0)
  const owes = groups.reduce((t, g) => t + Math.min(0, g.yourBalance), 0)

  if (loading) return <p className="muted">Loading…</p>

  return (
    <>
      <p className="h1">Hello, {user.name.split(' ')[0]}</p>

      <div className="metrics" style={{ marginBottom: 16 }}>
        <div className="metric"><p className="metric-label">You owe</p><p className="metric-value neg">{money(owes)}</p></div>
        <div className="metric"><p className="metric-label">You are owed</p><p className="metric-value pos">{money(owed)}</p></div>
        <div className="metric"><p className="metric-label">Your groups</p><p className="metric-value">{groups.length}</p></div>
      </div>

      <div className="card">
        <p className="h2">Groups</p>
        {groups.length === 0 && <p className="empty">No groups yet. Create one below to start splitting.</p>}
        {groups.map((g) => (
          <Link key={g.id} to={`/groups/${g.id}`} className="row">
            <span className="avatar"><i className="ti ti-users" aria-hidden="true" /></span>
            <span style={{ flex: 1 }}>{g.name}<span className="sub">{g.members.length} members</span></span>
            <span className={g.yourBalance < 0 ? 'neg' : g.yourBalance > 0 ? 'pos' : 'muted'}>
              {g.yourBalance === 0 ? 'settled' : `${g.yourBalance < 0 ? 'you owe' : 'you get'} ${money(g.yourBalance)}`}
            </span>
            <i className="ti ti-chevron-right dim" aria-hidden="true" />
          </Link>
        ))}
      </div>

      <div className="card">
        <p className="h2">New group</p>
        {error && <p className="error">{error}</p>}
        <div className="field">
          <label htmlFor="gn">Group name</label>
          <input id="gn" value={name} onChange={(e) => { setName(e.target.value); setError('') }} placeholder="Goa trip" />
        </div>
        <label>Members</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
          {people.filter((p) => p.id !== user.id).map((p) => {
            const on = picked.includes(p.id)
            return (
              <button
                key={p.id}
                className={on ? 'primary' : ''}
                style={{ height: 32, fontSize: 13 }}
                onClick={() => setPicked(on ? picked.filter((x) => x !== p.id) : [...picked, p.id])}
              >
                {p.name}
              </button>
            )
          })}
          {people.length <= 1 && <span className="dim">Only you so far. Other people appear here once they sign up.</span>}
        </div>
        <button className="primary" onClick={create}>Create group</button>
      </div>
    </>
  )
}
