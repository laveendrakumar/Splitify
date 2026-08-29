import jwt from 'jsonwebtoken'
import User from '../models/User.js'

export async function protect(req, res, next) {
  try {
    const header = req.headers.authorization || ''
    if (!header.startsWith('Bearer ')) return res.status(401).json({ message: 'Sign in to continue' })

    const decoded = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET)
    const user = await User.findById(decoded.id)
    if (!user || !user.active) return res.status(401).json({ message: 'Account not available' })

    req.user = user
    next()
  } catch {
    res.status(401).json({ message: 'Your session expired. Sign in again' })
  }
}

export function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin') return res.status(403).json({ message: 'Admins only' })
  next()
}
