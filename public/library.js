export function messageCount(chats) {
  return chats.reduce((sum, c) => sum + c.messages.length, 0)
}
export function preview(raw, current) {
  const file = JSON.parse(raw)
  if (file?.format !== 'flight-deck-1' || !Array.isArray(file.chats)) throw Error()
  const byId = new Map(current.map((c) => [c.id, c]))
  const chats = []
  let duplicates = 0,
    conflicts = 0
  for (const c of file.chats) {
    if (
      !Number.isSafeInteger(c?.id) ||
      ![0, 1, 2].includes(c.mode) ||
      !Array.isArray(c.messages) ||
      !c.messages.length ||
      typeof (c.draft ?? '') !== 'string'
    )
      throw Error()
    const messages = c.messages.map((m) => {
      if (
        !['user', 'assistant'].includes(m?.role) ||
        typeof m.content !== 'string' ||
        typeof (m.label ?? '') !== 'string'
      )
        throw Error()
      return { role: m.role, content: m.content, ...(m.label ? { label: m.label } : {}) }
    })
    if (messages[0].role !== 'user') throw Error()
    const old = byId.get(c.id)
    if (old) {
      if (
        JSON.stringify(old.messages) === JSON.stringify(messages) &&
        (old.draft || '') === (c.draft || '')
      )
        duplicates++
      else conflicts++
      continue
    }
    const chat = { id: c.id, mode: c.mode, draft: c.draft || '', messages }
    chats.push(chat)
    byId.set(c.id, chat)
  }
  return { chats, duplicates, conflicts }
}
