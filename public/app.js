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
const data = JSON.parse(localStorage.flightDeck || 'null') || {
  chats: [],
  temps: modes.map((m) => m[2]),
}
let chat = data.chats[0] || fresh(),
  controller
function fresh() {
  return { messages: [], mode: 0 }
}
function save() {
  try {
    localStorage.flightDeck = JSON.stringify(data)
  } catch {
    notice.textContent = 'Storage full. Export your conversation before leaving.'
    $('footer').textContent = 'Changes unsaved'
  }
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
async function refresh() {
  let names
  try {
    names = await (await fetch('/models')).json()
  } catch {
    names = null
  }
  model.replaceChildren()
  for (const name of names || []) model.add(new Option(name, name))
  if (names?.length)
    model.value = [data.model, 'gemma3:1b', names[0]].find((n) => names.includes(n))
  else model.add(new Option('Retry in Settings', ''))
  $('#status').textContent = names?.length
    ? '●　Ollama connected'
    : names
      ? 'No local models'
      : 'Ollama unavailable'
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
    save()
    openChat(data.chats[0] || fresh())
  }
}
$('#export').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob(
      [chat.messages.map((m) => '## ' + (m.label || 'You') + '\n\n' + m.content).join('\n\n')],
      { type: 'text/markdown' },
    ),
  )
  a.download = 'flight-deck-' + chat.id + '.md'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
$('#settings').onclick = $('#tune').onclick = () => {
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
    const res = await fetch('/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({ model: model.value, temperature: data.temps[chat.mode], messages }),
    })
    if (!res.ok) throw Error()
    const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
    let pending = '',
      finished = false
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      const lines = (pending + value).split('\n')
      pending = lines.pop()
      for (const line of lines) {
        if (!line) continue
        const part = JSON.parse(line)
        if (part.error) throw Error()
        answer.content += part.message?.content || ''
        finished = part.done
      }
      const follow = thread.scrollHeight - thread.scrollTop - thread.clientHeight < 60
      thread.lastChild.textContent = answer.content || 'Thinking…'
      if (follow) thread.scrollTop = thread.scrollHeight
      save()
    }
    if (!finished || !answer.content) throw Error()
  } catch (err) {
    notice.textContent =
      err.name === 'AbortError'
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
