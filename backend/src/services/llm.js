const PROVIDER = (process.env.LLM_PROVIDER || 'anthropic').toLowerCase()

const SYSTEM = `You turn a user's message in an expense splitting app into structured JSON. You never take actions yourself.

Reply with JSON only. No prose, no markdown fences.

Shape:
{
  "intent": "create_group" | "check_balance" | "list_groups" | "help" | "unknown",
  "fields": {
    "groupName": string or null,
    "amount": number or null,
    "description": string or null,
    "splitMode": "equal" | "ratio" | "percent" | "amount" | null,
    "memberNames": array of strings
  },
  "reply": string
}

Rules:
- Only fill a field if the user actually stated it. Never invent a name, an amount, or a group.
- memberNames must come from the provided list of known users. Match loosely on first name. Leave the array empty if nobody is named.
- amount is a plain number of rupees, no symbols or separators.
- splitMode: "equal" for equally or evenly, "ratio" for shares or ratios, "percent" for percentages, "amount" for exact amounts.
- reply is one short friendly sentence, under 20 words, that acknowledges the request. Do not claim anything was created; the app does that afterwards.
- If the message is unrelated to expenses, groups, or balances, use intent "unknown" and let reply steer them back.`

const FALLBACK = {
  intent: 'unknown',
  fields: { groupName: null, amount: null, description: null, splitMode: null, memberNames: [] },
  reply: 'I can create a group and split an expense, or tell you where your balances stand.'
}

function extractJson(text) {
  const cleaned = String(text || '').replace(/```json|```/g, '').trim()
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  if (start === -1 || end === -1) return null
  try {
    return JSON.parse(cleaned.slice(start, end + 1))
  } catch {
    return null
  }
}

async function callAnthropic(prompt) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01'
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'claude-sonnet-4-6',
      max_tokens: 400,
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }]
    })
  })

  if (!res.ok) throw new Error(`Anthropic returned ${res.status}`)
  const data = await res.json()
  return data.content?.map((b) => b.text || '').join('') || ''
}

async function callGroq(prompt) {
  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${process.env.GROQ_API_KEY}`
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'llama-3.3-70b-versatile',
      max_tokens: 400,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: prompt }
      ]
    })
  })

  if (!res.ok) throw new Error(`Groq returned ${res.status}`)
  const data = await res.json()
  return data.choices?.[0]?.message?.content || ''
}

export function llmConfigured() {
  return PROVIDER === 'groq' ? !!process.env.GROQ_API_KEY : !!process.env.ANTHROPIC_API_KEY
}

export async function parseIntent(message, knownUsers = []) {
  if (!llmConfigured()) return FALLBACK

  const prompt = `Known users in this workspace: ${knownUsers.length ? knownUsers.join(', ') : 'none yet'}

User message: ${message}`

  const raw = PROVIDER === 'groq' ? await callGroq(prompt) : await callAnthropic(prompt)
  const parsed = extractJson(raw)
  if (!parsed) return FALLBACK

  const allowed = ['create_group', 'check_balance', 'list_groups', 'help', 'unknown']
  const modes = ['equal', 'ratio', 'percent', 'amount']
  const f = parsed.fields || {}

  const names = Array.isArray(f.memberNames)
    ? f.memberNames.filter((n) => knownUsers.some((k) => k.toLowerCase() === String(n).toLowerCase()))
    : []

  const amount = Number(f.amount)

  return {
    intent: allowed.includes(parsed.intent) ? parsed.intent : 'unknown',
    fields: {
      groupName: f.groupName ? String(f.groupName).slice(0, 60) : null,
      amount: Number.isFinite(amount) && amount > 0 ? Math.round(amount) : null,
      description: f.description ? String(f.description).slice(0, 120) : null,
      splitMode: modes.includes(f.splitMode) ? f.splitMode : null,
      memberNames: names.slice(0, 20)
    },
    reply: String(parsed.reply || FALLBACK.reply).slice(0, 200)
  }
}
