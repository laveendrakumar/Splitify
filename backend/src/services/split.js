export function buildShares(mode, amount, members) {
  if (!members.length) throw Object.assign(new Error('Pick at least one person'), { status: 400 })

  if (mode === 'equal') {
    const base = Math.floor(amount / members.length)
    let left = amount - base * members.length
    return members.map((m, i) => ({ user: m.user, amount: base + (i < left ? 1 : 0), ratio: 1, percent: 0 }))
  }

  if (mode === 'ratio') {
    const total = members.reduce((t, m) => t + (m.ratio || 0), 0)
    if (total <= 0) throw Object.assign(new Error('Shares must add up to more than zero'), { status: 400 })
    return distribute(amount, members, (m) => (m.ratio || 0) / total)
  }

  if (mode === 'percent') {
    const total = members.reduce((t, m) => t + (m.percent || 0), 0)
    if (Math.round(total) !== 100) throw Object.assign(new Error(`Percentages add up to ${total}%, not 100%`), { status: 400 })
    return distribute(amount, members, (m) => (m.percent || 0) / 100)
  }

  const sum = members.reduce((t, m) => t + (m.amount || 0), 0)
  if (sum !== amount) throw Object.assign(new Error(`Amounts add up to ${sum}, not ${amount}`), { status: 400 })
  return members.map((m) => ({ user: m.user, amount: m.amount, ratio: 1, percent: 0 }))
}

function distribute(amount, members, weight) {
  const raw = members.map((m) => amount * weight(m))
  const floored = raw.map(Math.floor)
  let left = amount - floored.reduce((t, v) => t + v, 0)

  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .sort((a, b) => b.frac - a.frac)

  for (const { i } of order) {
    if (left <= 0) break
    floored[i] += 1
    left -= 1
  }

  return members.map((m, i) => ({
    user: m.user,
    amount: floored[i],
    ratio: m.ratio || 1,
    percent: m.percent || 0
  }))
}
