import mongoose from 'mongoose'

const settlementSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group' },
    from: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    to: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 1 },
    method: { type: String, enum: ['razorpay', 'upi', 'cash', 'bank'], default: 'cash' },
    status: { type: String, enum: ['pending', 'paid', 'failed'], default: 'paid' },
    razorpayOrderId: String,
    razorpayPaymentId: String
  },
  { timestamps: true }
)

export default mongoose.model('Settlement', settlementSchema)
