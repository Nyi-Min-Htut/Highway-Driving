import { createServer } from 'node:http'
import { readFile, watch } from 'node:fs'
import { spawn } from 'node:child_process'

const port = Number(process.env.PORT || 8080)
const server = createServer((req, res) => {
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404).end()
    return
  }
  readFile('index.html', (err, data) => {
    if (err) return res.writeHead(503).end('Run npm run build first')
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(data)
  })
})
server.listen(port, '127.0.0.1', () => console.log('Bayline at http://127.0.0.1:' + port))
if (process.argv.includes('--watch')) {
  let pending,
    busy = false
  function rebuild() {
    if (busy) return schedule()
    busy = true
    spawn(process.execPath, ['build.mjs'], { stdio: 'inherit' }).on('exit', () => {
      busy = false
    })
  }
  function schedule() {
    clearTimeout(pending)
    pending = setTimeout(rebuild, 160)
  }
  for (const dir of ['src', 'assets', 'build.mjs']) watch(dir, schedule)
}
