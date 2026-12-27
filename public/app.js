import { desktop, invoke, loadWorkspace, saveWorkspace, download, reply } from './platform.js'
import { messageCount, preview } from './library.js'
const $ = (s) => document.querySelector(s)
const modes = [
  [
    'Brainstorm',
    'Generate fresh ideas',
    0.8,
    'Explore distinct, surprising possibilities. Keep the core constraints and favor simplicity.',
    'M12 2v20M2 12h20M5 5l14 14M5 19 19 5',
  ],
  [
    'Critical evaluation',
    'Challenge assumptions',
    0.3,
    'Challenge the weakest assumption. Give a concrete counterexample and an inexpensive test.',
    'M12 2 22 20H2ZM12 9v4m0 3v.2',
  ],
  [
    'Feasibility',
    'Plan practical steps',
    0.4,
    'Assess resources and constraints. Label estimates, show calculations and propose the smallest useful experiment.',
    'M4 6l2 2 4-5M13 6h8M4 16l2 2 4-5M13 16h8',
  ],
]
const input = $('#prompt'),
  model = $('#model'),
  notice = $('#notice'),
  thread = $('#thread'),
  range = $('input[type=range]')
const footer = $('footer')
const savedLabel = desktop ? 'Saved locally on this Mac' : 'Saved automatically in this browser'
let data
try {
  data = await loadWorkspace()
} catch {
  notice.textContent = 'Cannot read conversation storage. Restart Flight Deck before editing.'
  footer.textContent = 'Storage unavailable'
  $('#send').disabled = true
  throw Error('Storage unavailable')
}
data ??= { chats: [], temps: modes.map((m) => m[2]) }
function fresh() {
  return { messages: [], mode: 0 }
}
let chat =
    data.chats.find((c) => c.id === data.active && c.id != null) ||
    data.newChat ||
    data.chats[0] ||
    fresh(),
  controller
input.value = chat.draft || ''
footer.textContent = savedLabel
let queue = Promise.resolve()
function save() {
  data.active = chat.id
  data.newChat = chat.messages.length ? undefined : chat
  const body = JSON.stringify(data)
  footer.textContent = 'Saving…'
  const task = queue.then(() => saveWorkspace(body))
  queue = task.catch(() => {})
  task.then(
    () => {
      if (queue === next) footer.textContent = savedLabel
    },
    () => {
      footer.textContent = 'Changes unsaved. Export your conversations before leaving.'
    },
  )
  const next = queue
  return task
}
function button(parent, label, click) {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = label
  b.onclick = click
  parent.append(b)
  return b
}
function historyList() {
  const nav = $('nav')
  nav.replaceChildren()
  const q = $('#search').value.toLowerCase()
  for (const c of data.chats) {
    if (!c.messages.some((m) => m.content.toLowerCase().includes(q))) continue
    const b = button(nav, c.messages[0].content, () => openChat(c))
    b.disabled = !!controller
    b.setAttribute('aria-current', String(c === chat))
  }
  if (!nav.children.length) nav.textContent = q ? 'No matches' : 'No conversations yet'
}
function openChat(c) {
  chat = c
  input.value = c.draft || ''
  $('#rail').classList.remove('open')
  notice.textContent = ''
  render()
  save()
  input.focus()
}
function render() {
  historyList()
  const empty = !chat.messages.length
  $('#welcome').hidden = !empty
  $('#export').hidden = $('#delete').hidden = empty
  thread.replaceChildren()
  for (const m of chat.messages) {
    const title = document.createElement('strong'),
      p = document.createElement('p')
    title.textContent = m.role === 'user' ? 'You' : m.label
    p.textContent = m.content || 'Thinking…'
    thread.append(title, p)
  }
  $('#modes').replaceChildren()
  modes.forEach(([name, desc, , , path], i) => {
    const b = button($('#modes'), name, () => {
      chat.mode = i
      save()
      render()
      $('#modes').children[i].focus()
    })
    b.setAttribute('aria-pressed', String(chat.mode === i))
    b.innerHTML =
      '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"><path d="' +
      path +
      '"/></svg><b>' +
      name +
      '</b><span>' +
      desc +
      '</span>'
  })
  $('#tune').textContent = '☷　Creativity · ' + data.temps[chat.mode].toFixed(1)
  for (const el of document.querySelectorAll('#new,#delete,#export,#model,#modes button'))
    el.disabled = !!controller
  $('#send').textContent = controller ? '■' : '↑'
  $('#send').ariaLabel = controller ? 'Stop generation' : 'Send message'
  thread.scrollTop = thread.scrollHeight
}
let connection
async function refresh() {
  let names
  try {
    names = desktop ? await invoke('models') : await (await fetch('/models')).json()
    connection = names ? 'empty' : 'stopped'
  } catch (err) {
    connection = err === 'missing' ? 'missing' : 'stopped'
  }
  model.replaceChildren()
  for (const name of names || []) model.add(new Option(name, name))
  if (names?.length)
    model.value = [data.model, 'gemma3:1b', names[0]].find((n) => names.includes(n))
  else model.add(new Option('No model', ''))
  $('#connection').hidden = !!names?.length
  $('#status').textContent = names?.length
    ? '●　Ollama connected'
    : names
      ? 'No local models'
      : 'Ollama unavailable'
  $('#help').textContent = names
    ? 'No local chat models. Download a model in Ollama, for example gemma3:1b, then retry.'
    : connection === 'missing'
      ? 'Install Ollama for Mac, open it, then retry.'
      : 'Start Ollama on this computer, then retry.'
  $('#launch').hidden = !desktop
  $('#launch').textContent =
    connection === 'missing' ? 'Download Ollama' : names ? 'Open Ollama' : 'Start Ollama'
  return !!names?.length
}
$('#retry').onclick = refresh
$('#launch').onclick = async () => {
  const install = connection === 'missing'
  try {
    $('#launch').disabled = true
    await invoke('launch', { install })
    if (!install)
      for (let i = 0; i < 10; i++) {
        await new Promise((resolve) => setTimeout(resolve, 600))
        if ((await refresh()) || connection === 'empty') break
      }
  } catch {
    $('#help').textContent = 'Open Ollama manually, then retry.'
  } finally {
    $('#launch').disabled = false
  }
}
model.onchange = () => {
  data.model = model.value
  save()
}
$('#refresh').onclick = refresh
$('#menu').onclick = () => $('#rail').classList.add('open')
$('#close').onclick = () => $('#rail').classList.remove('open')
$('#search').oninput = historyList
$('#new').onclick = () => {
  chat.draft = input.value
  openChat(fresh())
}
$('#delete').onclick = () => {
  if (confirm('Delete this conversation permanently?')) {
    data.chats = data.chats.filter((c) => c !== chat)
    openChat(data.chats[0] || fresh())
  }
}
$('#export').onclick = async () => {
  try {
    await download(
      'flight-deck-' + chat.id + '.md',
      chat.messages.map((m) => '## ' + (m.label || 'You') + '\n\n' + m.content).join('\n\n'),
    )
  } catch {
    notice.textContent = 'Could not export. Choose a writable location.'
  }
}
$('#backup').onclick = async () => {
  try {
    await download(
      'flight-deck.json',
      JSON.stringify({ format: 'flight-deck-1', chats: data.chats }),
    )
  } catch {
    $('#guide').textContent = 'Could not save the file. Try a different location.'
  }
}
$('#transfer').hidden = !desktop
if (desktop)
  $('#guide').textContent =
    'In the browser, choose Settings → Export conversations. Select that JSON file here. Existing chats and browser data stay intact.'
const file = $('#file'),
  summary = $('#preview'),
  apply = $('#import')
let incoming
file.onchange = async () => {
  apply.disabled = true
  incoming = null
  summary.textContent = ''
  const selected = file.files[0]
  if (!selected) return
  try {
    const result = preview(await selected.text(), data.chats)
    if (selected !== file.files[0]) return
    incoming = result.chats
    summary.textContent =
      incoming.length +
      ' new conversations · ' +
      messageCount(incoming) +
      ' messages · ' +
      result.duplicates +
      ' duplicates · ' +
      result.conflicts +
      ' conflicting IDs skipped.'
    apply.disabled = !incoming.length
  } catch {
    summary.textContent = 'Invalid file. Select a Flight Deck JSON export.'
  }
}
apply.onclick = async () => {
  if (!incoming?.length || controller) return
  file.disabled = apply.disabled = true
  const before = data.chats
  const additions = incoming
  const expected = messageCount(before) + messageCount(additions)
  try {
    await queue
    const merged = [...before, ...additions]
    const verified = await saveWorkspace(JSON.stringify({ ...data, chats: merged }))
    if (verified !== expected) throw Error()
    data.chats = merged
    historyList()
    summary.textContent =
      'Imported ' +
      additions.length +
      ' conversations. Verified ' +
      verified +
      ' total messages in SQLite.'
    file.value = ''
    incoming = null
  } catch {
    summary.textContent = 'Could not verify import. Reopen the app before retrying.'
  } finally {
    file.disabled = false
  }
}
$('#settings').onclick = $('#tune').onclick = () => {
  file.value = ''
  file.disabled = !!controller
  apply.disabled = true
  $('#backup').disabled = !!controller
  summary.textContent = controller ? 'Finish the reply before transferring chats.' : ''
  $('#current').textContent = modes[chat.mode][0]
  range.value = $('#value').textContent = data.temps[chat.mode]
  $('#extra').value = data.extra || ''
  $('dialog').showModal()
}
range.oninput = () => {
  data.temps[chat.mode] = Number(range.value)
  $('#value').textContent = range.value
  save()
  $('#tune').textContent = '☷　Creativity · ' + range.value
}
$('#extra').oninput = () => {
  data.extra = $('#extra').value
  save()
}
input.oninput = () => {
  chat.draft = input.value
  save()
}
input.onkeydown = (e) => {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault()
    if (!controller) $('#compose').requestSubmit()
  }
}
$('#compose').noValidate = true
$('#compose').onsubmit = async (e) => {
  e.preventDefault()
  if (controller) {
    controller.abort()
    return
  }
  const content = input.value.trim()
  if (!content) return
  if (!model.value) {
    notice.textContent = 'Start Ollama and refresh models in Settings.'
    return
  }
  const [name, , , instruction] = modes[chat.mode]
  const system =
    'You are an offline thinking partner. Skip praise. Separate facts from guesses. Ask about ambiguous references. Never invent sources or dates. Keep replies concise in plain text. ' +
    (data.extra || '') +
    ' Current mode: ' +
    instruction
  chat.id ??= Date.now()
  data.chats = [chat, ...data.chats.filter((c) => c !== chat)]
  chat.messages.push({ role: 'user', content })
  input.value = chat.draft = ''
  notice.textContent = ''
  save()
  const messages = [
    { role: 'system', content: system },
    ...chat.messages.slice(-16).map(({ role, content }) => ({ role, content })),
  ]
  const answer = { role: 'assistant', label: name + ' · ' + model.value, content: '' }
  chat.messages.push(answer)
  controller = new AbortController()
  render()
  try {
    await reply(
      { model: model.value, temperature: data.temps[chat.mode], messages },
      controller.signal,
      (text) => {
        answer.content += text
        const follow = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 60
        thread.lastChild.textContent = answer.content || 'Thinking…'
        if (follow) thread.scrollTop = thread.scrollHeight
        save()
      },
    )
    if (!answer.content) throw Error()
  } catch (err) {
    notice.textContent =
      controller.signal.aborted || err.name === 'AbortError'
        ? 'Generation stopped.'
        : 'Reply interrupted. Check Ollama or try a smaller model.'
    if (!answer.content) {
      chat.messages.pop()
      if (!input.value) input.value = chat.draft = chat.messages.pop().content
    }
    if (!chat.messages.length) data.chats.shift()
  } finally {
    controller = null
    render()
    save()
  }
}
render()
refresh()
