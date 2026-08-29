import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function Login() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to="/" replace />

  const submit = async () => {
    if (!email || !password) return setError('Enter your email and password')
    setBusy(true)
    setError('')
    try {
      await login(email, password)
      navigate('/')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="auth">
      <div className="card">
        <p className="h1">Sign in</p>
        <p className="dim" style={{ marginTop: 0, marginBottom: 18 }}>Pick up where your balances left off.</p>

        {error && <p className="error">{error}</p>}

        <div className="field">
          <label htmlFor="email">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => { setEmail(e.target.value); setError('') }} placeholder="name@company.com" />
        </div>
        <div className="field">
          <label htmlFor="pw">Password</label>
          <input id="pw" type="password" value={password} onChange={(e) => { setPassword(e.target.value); setError('') }} onKeyDown={(e) => e.key === 'Enter' && submit()} />
        </div>

        <button className="primary full" onClick={submit} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        <p className="dim" style={{ textAlign: 'center', marginBottom: 0 }}>
          New here? <Link to="/signup" style={{ color: 'var(--accent)' }}>Create an account</Link>
        </p>
      </div>
    </div>
  )
}
