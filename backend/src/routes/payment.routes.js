import { Router } from 'express'
import crypto from 'node:crypto'
import Razorpay from 'razorpay'
import Settlement from '../models/Settlement.js'
import { protect } from '../middleware/auth.js'

const router = Router()

const keyId = process.env.RAZORPAY_KEY_ID
const keySecret = process.env.RAZORPAY_KEY_SECRET
const client = keyId && keySecret ? new Razorpay({ key_id: keyId, key_secret: keySecret }) : null

router.post('/order', protect, async (req, res, next) => {
  try {
    if (!client) return res.status(503).json({ message: 'Payments are not configured on this server' })

    const { to, amount, group } = req.body
    if (!to || !amount || amount < 1) return res.status(400).json({ message: 'Pick a person and an amount' })

    const rupees = Math.round(amount)
    const order = await client.orders.create({
      amount: rupees * 100,
      currency: 'INR',
      receipt: `stl_${Date.now()}`
    })

    const settlement = await Settlement.create({
      from: req.user._id,
      to,
      group,
      amount: rupees,
      method: 'razorpay',
      status: 'pending',
      razorpayOrderId: order.id
    })

    res.status(201).json({
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId,
      settlementId: settlement._id
    })
  } catch (err) {
    next(err)
  }
})

router.post('/verify', protect, async (req, res, next) => {
  try {
    if (!client) return res.status(503).json({ message: 'Payments are not configured on this server' })

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature)
      return res.status(400).json({ message: 'Payment details are incomplete' })

    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex')

    const settlement = await Settlement.findOne({ razorpayOrderId: razorpay_order_id, from: req.user._id })
    if (!settlement) return res.status(404).json({ message: 'No matching payment found' })

    if (expected !== razorpay_signature) {
      settlement.status = 'failed'
      await settlement.save()
      return res.status(400).json({ message: 'Payment could not be verified' })
    }

    settlement.status = 'paid'
    settlement.razorpayPaymentId = razorpay_payment_id
    await settlement.save()

    res.json({ message: 'Payment verified', settlement })
  } catch (err) {
    next(err)
  }
})

router.post('/cancel', protect, async (req, res, next) => {
  try {
    await Settlement.findOneAndUpdate(
      { razorpayOrderId: req.body.orderId, from: req.user._id, status: 'pending' },
      { status: 'failed' }
    )
    res.json({ message: 'Payment cancelled' })
  } catch (err) {
    next(err)
  }
})

export default router
