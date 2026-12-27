import { Readable } from 'node:stream'
export async function local(req, res) {
  const host = '127.0.0.1:' + req.socket.localPort
  if (req.headers.host !== host) return res.writeHead(403).end()
  res.setHeader('Cache-Control', 'no-store')
  try {
    const api = 'http://127.0.0.1:11434/api/'
    const models = async () =>
      (await (await fetch(api + 'tags')).json()).models
        .filter((m) => !/embed|cloud/i.test(m.name) && !m.remote_host)
        .map((m) => m.name)
    if (req.url === '/models') return res.end(JSON.stringify(await models()))
    if (
      req.method !== 'POST' ||
      req.headers.origin !== 'http://' + host ||
      req.headers['content-type'] !== 'application/json'
    )
      return res.writeHead(403).end()
    let body = ''
    req.setEncoding('utf8')
    for await (const chunk of req) {
      body += chunk
      if (body.length > 500000) return res.writeHead(413).end()
    }
    const { model, messages, temperature } = JSON.parse(body)
    if (!(await models()).includes(model)) return res.writeHead(400).end()
    const controller = new AbortController()
    res.on('close', () => controller.abort())
    const reply = await fetch(api + 'chat', {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        ...(/^(qwen3|gemma4)/.test(model) ? { think: false } : {}),
        options: { temperature, num_ctx: 8192 },
      }),
    })
    res.writeHead(reply.status, { 'Content-Type': 'application/x-ndjson' })
    Readable.fromWeb(reply.body)
      .on('error', () => res.destroy())
      .pipe(res)
  } catch {
    if (req.url === '/models') return res.end('null')
    res.writeHead(503).end()
  }
}
