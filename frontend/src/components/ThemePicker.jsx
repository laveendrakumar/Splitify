import { useEffect, useRef, useState } from 'react'
import { themes } from '../themes'

export default function ThemePicker() {
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'ledger')
  const [open, setOpen] = useState(false)
  const wrap = useRef(null)

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    localStorage.setItem('theme', theme)
  }, [theme])

  useEffect(() => {
    const close = (e) => {
      if (wrap.current && !wrap.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('click', close)
    return () => document.removeEventListener('click', close)
  }, [])

  return (
    <div className="theme-wrap" ref={wrap}>
      <button className="theme-btn" onClick={() => setOpen((o) => !o)} aria-label="Change theme" aria-expanded={open}>
        <i className="ti ti-palette" aria-hidden="true" />
      </button>

      {open && (
        <div className="theme-menu" role="menu">
          {themes.map((t) => (
            <button
              key={t.id}
              className="theme-item"
              onClick={() => {
                setTheme(t.id)
                setOpen(false)
              }}
            >
              <span className="dot" style={{ background: t.swatch }} />
              {t.name}
              {theme === t.id && <i className="ti ti-check" style={{ marginLeft: 'auto' }} aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
