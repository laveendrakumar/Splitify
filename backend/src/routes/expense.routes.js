import { Router } from 'express'
import Expense from '../models/Expense.js'
import Group from '../models/Group.js'
import { protect } from '../middleware/auth.js'
import { buildShares } from '../services/split.js'

const router = Router()

router.get('/', protect, async (req, res, next) => {
  try {
    const filter = {}
    if (req.query.group) filter.group = req.query.group

    if (req.user.role !== 'admin') {
      const mine = await Group.find({ members: req.user._id }).select('_id')
      const ids = mine.map((g) => String(g._id))
      if (filter.group && !ids.includes(String(filter.group)))
        return res.status(403).json({ message: 'You are not in this group' })
      if (!filter.group) filter.group = { $in: ids }
    }

    const expenses = await Expense.find(filter)
      .populate('paidBy', 'name')
      .populate('group', 'name icon')
      .populate('shares.user', 'name')
      .sort('-date')
      .limit(200)

    res.json(expenses)
  } catch (err) {
    next(err)
  }
})

router.post('/', protect, async (req, res, next) => {
  try {
    const { group, description, amount, category, paidBy, splitMode = 'equal', members = [], date } = req.body

    if (!group || !description || !amount) return res.status(400).json({ message: 'Group, description and amount are required' })
    if (amount < 1) return res.status(400).json({ message: 'Amount must be at least 1' })

    const doc = await Group.findById(group)
    if (!doc) return res.status(404).json({ message: 'No such group' })
    if (req.user.role !== 'admin' && !doc.members.some((m) => String(m) === String(req.user._id)))
      return res.status(403).json({ message: 'You are not in this group' })

    const shares = buildShares(splitMode, Math.round(amount), members)

    const expense = await Expense.create({
      group,
      description,
      amount: Math.round(amount),
      category,
      paidBy: paidBy || req.user._id,
      splitMode,
      shares,
      date: date || Date.now(),
      createdBy: req.user._id
    })

    res.status(201).json(await expense.populate('paidBy', 'name'))
  } catch (err) {
    next(err)
  }
})

router.get('/:id', protect, async (req, res, next) => {
  try {
    const expense = await Expense.findById(req.params.id)
      .populate('paidBy', 'name')
      .populate('shares.user', 'name')
      .populate('group', 'name members')
    if (!expense) return res.status(404).json({ message: 'No such expense' })

    const inGroup = expense.group.members.some((m) => String(m) === String(req.user._id))
    if (req.user.role !== 'admin' && !inGroup) return res.status(403).json({ message: 'You are not in this group' })

    res.json(expense)
  } catch (err) {
    next(err)
  }
})

router.delete('/:id', protect, async (req, res, next) => {
  try {
    const expense = await Expense.findById(req.params.id)
    if (!expense) return res.status(404).json({ message: 'No such expense' })
    if (req.user.role !== 'admin' && String(expense.createdBy) !== String(req.user._id))
      return res.status(403).json({ message: 'Only the person who added this, or an admin, can delete it' })

    await expense.deleteOne()
    res.json({ message: 'Expense deleted' })
  } catch (err) {
    next(err)
  }
})

export default router
