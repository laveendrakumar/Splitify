export function netBalances(expenses, settlements) {
  const net = new Map()
  const add = (id, delta) => net.set(String(id), (net.get(String(id)) || 0) + delta)

  for (const e of expenses) {
    add(e.paidBy._id || e.paidBy, e.amount)
    for (const s of e.shares) add(s.user._id || s.user, -s.amount)
  }

  for (const s of settlements) {
    if (s.status !== 'paid') continue
    add(s.from._id || s.from, s.amount)
    add(s.to._id || s.to, -s.amount)
  }

  return net
}

export function simplify(net) {
  const owed = []
  const owes = []

  for (const [id, value] of net) {
    if (value > 0) owed.push({ id, value })
    else if (value < 0) owes.push({ id, value: -value })
  }

  owed.sort((a, b) => b.value - a.value)
  owes.sort((a, b) => b.value - a.value)

  const transfers = []
  let i = 0
  let j = 0

  while (i < owes.length && j < owed.length) {
    const pay = Math.min(owes[i].value, owed[j].value)
    if (pay > 0) transfers.push({ from: owes[i].id, to: owed[j].id, amount: pay })
    owes[i].value -= pay
    owed[j].value -= pay
    if (owes[i].value === 0) i += 1
    if (owed[j].value === 0) j += 1
  }

  return transfers
}
