const core = window.__TAURI__?.core
export const desktop = !!core
export const invoke = core?.invoke
export async function loadWorkspace() {
  return JSON.parse(desktop ? await invoke('load') : localStorage.flightDeck || 'null')
}
export async function saveWorkspace(body) {
  if (desktop) return invoke('save', { body })
  localStorage.flightDeck = body
}
export async function download(name, body) {
  const markdown = name.endsWith('.md')
  if (desktop) return invoke('export_file', { markdown, body })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([body], { type: markdown ? 'text/markdown' : 'application/json' }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
}
export async function reply(payload, signal, append) {
  if (desktop) {
    const events = new core.Channel()
    events.onmessage = append
    const stop = () => invoke('stop')
    signal.addEventListener('abort', stop, { once: true })
    try {
      await invoke('chat', { ...payload, events })
    } finally {
      signal.removeEventListener('abort', stop)
    }
    return
  }
  const response = await fetch('/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify(payload),
  })
  if (!response.ok) throw Error()
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let pending = ''
  while (true) {
    const { done, value } = await reader.read()
    if (done) throw Error()
    const lines = (pending + value).split('\n')
    pending = lines.pop()
    for (const line of lines) {
      if (!line) continue
      const part = JSON.parse(line)
      if (part.error) throw Error()
      append(part.message?.content || '')
      if (part.done) return
    }
  }
}
