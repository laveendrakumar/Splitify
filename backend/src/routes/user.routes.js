import { Router } from 'express'
import User from '../models/User.js'
import Expense from '../models/Expense.js'
import Settlement from '../models/Settlement.js'
import { protect, adminOnly } from '../middleware/auth.js'
import { netBalances } from '../services/balance.js'

const router = Router()

router.get('/', protect, async (req, res, next) => {
  try {
    const users = await User.find().sort('name')
    if (req.user.role !== 'admin') {
      return res.json(users.map((u) => ({ id: u._id, name: u.name, email: u.email })))
    }

    const [expenses, settlements] = await Promise.all([Expense.find(), Settlement.find()])
    const net = netBalances(expenses, settlements)

    res.json(
      users.map((u) => ({
        id: u._id,
        name: u.name,
        email: u.email,
        role: u.role,
        active: u.active,
        balance: net.get(String(u._id)) || 0
      }))
    )
  } catch (err) {
    next(err)
  }
})

router.patch('/:id/role', protect, adminOnly, async (req, res, next) => {
  try {
    const { role } = req.body
    if (!['user', 'admin'].includes(role)) return res.status(400).json({ message: 'Role must be user or admin' })
    if (String(req.user._id) === req.params.id) return res.status(400).json({ message: 'You cannot change your own role' })

    const user = await User.findByIdAndUpdate(req.params.id, { role }, { new: true })
    if (!user) return res.status(404).json({ message: 'No such user' })
    res.json({ id: user._id, role: user.role })
  } catch (err) {
    next(err)
  }
})

router.patch('/:id/active', protect, adminOnly, async (req, res, next) => {
  try {
    const user = await User.findByIdAndUpdate(req.params.id, { active: !!req.body.active }, { new: true })
    if (!user) return res.status(404).json({ message: 'No such user' })
    res.json({ id: user._id, active: user.active })
  } catch (err) {
    next(err)
  }
})

router.get('/stats', protect, adminOnly, async (req, res, next) => {
  try {
    const [users, expenses, settlements] = await Promise.all([
      User.countDocuments(),
      Expense.find(),
      Settlement.find()
    ])
    const net = netBalances(expenses, settlements)
    let unsettled = 0
    for (const v of net.values()) if (v > 0) unsettled += v

    res.json({ users, expenses: expenses.length, settlements: settlements.length, unsettled })
  } catch (err) {
    next(err)
  }
})

export default router
