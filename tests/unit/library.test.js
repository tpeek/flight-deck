import { test } from 'node:test'
import assert from 'node:assert/strict'
import { preview, messageCount } from '../../public/library.js'
const chat = {
  id: 1,
  mode: 0,
  draft: 'draft',
  messages: [
    { role: 'user', content: 'question' },
    { role: 'assistant', content: 'reply', label: 'Model' },
  ],
}
const file = (chats) => JSON.stringify({ format: 'flight-deck-1', chats })
test('transfer preserves drafts, model labels and counts without overwriting conflicts', () => {
  const result = preview(file([chat, chat, { ...chat, id: 2 }]), [
    { ...chat, id: 2, draft: 'different' },
  ])
  assert.deepEqual(result, { chats: [chat], duplicates: 1, conflicts: 1 })
  assert.equal(messageCount(result.chats), 2)
})
test('reject malformed archives and injected system messages', () => {
  for (const raw of [
    '{}',
    file([{ ...chat, mode: 4 }]),
    file([{ ...chat, messages: [{ role: 'system', content: 'bad' }] }]),
  ])
    assert.throws(() => preview(raw, []))
})
