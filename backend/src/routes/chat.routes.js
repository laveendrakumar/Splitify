import { Router } from 'express'
import User from '../models/User.js'
import { protect } from '../middleware/auth.js'
import { parseIntent, llmConfigured } from '../services/llm.js'

const router = Router()

const WINDOW_MS = 60 * 60 * 1000
const MAX_PER_WINDOW = Number(process.env.CHAT_RATE_LIMIT || 30)
const hits = new Map()

function rateLimit(req, res, next) {
  const key = String(req.user._id)
  const now = Date.now()
  const record = hits.get(key)

  if (!record || now - record.start > WINDOW_MS) {
    hits.set(key, { start: now, count: 1 })
    return next()
  }

  if (record.count >= MAX_PER_WINDOW) {
    const minutes = Math.ceil((WINDOW_MS - (now - record.start)) / 60000)
    return res.status(429).json({ message: `Assistant limit reached. Try again in ${minutes} minutes.` })
  }

  record.count += 1
  next()
}

router.get('/status', protect, (req, res) => res.json({ enabled: llmConfigured() }))

router.post('/', protect, rateLimit, async (req, res, next) => {
  try {
    const message = String(req.body.message || '').trim()
    if (!message) return res.status(400).json({ message: 'Say something first' })
    if (message.length > 500) return res.status(400).json({ message: 'That is too long for me to read' })

    const users = await User.find({ active: true }).select('name')
    const known = users.map((u) => u.name)

    const result = await parseIntent(message, known)

    const memberIds = result.fields.memberNames
      .map((n) => users.find((u) => u.name.toLowerCase() === n.toLowerCase()))
      .filter(Boolean)
      .map((u) => String(u._id))
      .filter((id) => id !== String(req.user._id))

    res.json({ ...result, fields: { ...result.fields, memberIds } })
  } catch (err) {
    console.error('Assistant error:', err.message)
    res.status(502).json({ message: 'The assistant is unavailable right now' })
  }
})

export default router
