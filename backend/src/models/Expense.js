import mongoose from 'mongoose'

const shareSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    ratio: { type: Number, default: 1 },
    percent: { type: Number, default: 0 }
  },
  { _id: false }
)

const expenseSchema = new mongoose.Schema(
  {
    group: { type: mongoose.Schema.Types.ObjectId, ref: 'Group', required: true },
    description: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 1 },
    category: { type: String, default: 'general' },
    paidBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    splitMode: { type: String, enum: ['equal', 'ratio', 'percent', 'amount'], default: 'equal' },
    shares: [shareSchema],
    date: { type: Date, default: Date.now },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }
  },
  { timestamps: true }
)

expenseSchema.index({ group: 1, date: -1 })

export default mongoose.model('Expense', expenseSchema)
