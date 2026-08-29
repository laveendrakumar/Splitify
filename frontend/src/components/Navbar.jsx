import { NavLink, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ThemePicker from './ThemePicker'

export default function Navbar() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const cls = ({ isActive }) => (isActive ? 'nav-link active' : 'nav-link')

  return (
    <nav className="nav">
      <div className="nav-in">
        <span className="logo">Splitly</span>
        {user && <NavLink to="/" className={cls} end>Dashboard</NavLink>}
        {user && <NavLink to="/settle" className={cls}>Settle up</NavLink>}
        {user?.role === 'admin' && <NavLink to="/admin" className={cls}>Admin</NavLink>}
        <span className="spacer" />
        <ThemePicker />
        {user && (
          <button
            onClick={() => {
              logout()
              navigate('/login')
            }}
            aria-label="Sign out"
            style={{ width: 36, padding: 0 }}
          >
            <i className="ti ti-logout" aria-hidden="true" />
          </button>
        )}
      </div>
    </nav>
  )
}
