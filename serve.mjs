import { networkInterfaces } from 'node:os'
import { randomBytes } from 'node:crypto'
import { drive } from './rooms.mjs'
import { createServer } from 'node:http'
import { createGzip } from 'node:zlib'
import { pipeline } from 'node:stream'
import { readFile, watch, createReadStream, stat } from 'node:fs'
import { spawn } from 'node:child_process'

const staticFiles = new Map([
  ['/app.webmanifest', 'application/manifest+json'],
  ['/bayline-192.png', 'image/png'],
  ['/bayline-512.png', 'image/png'],
  ['/sw.js', 'text/javascript'],
])
const port = Number(process.env.PORT || 8080)
const server = createServer((req, res) => {
  if (req.url === '/drive') return drive(req, res)
  const path = req.url.split('?')[0]
  if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end()
  if (staticFiles.has(path)) {
    readFile('mobile' + path, (err, data) => {
      if (err) return res.writeHead(404).end()
      res.writeHead(200, { 'Content-Type': staticFiles.get(path), 'Cache-Control': 'no-cache' }).end(data)
    })
    return
  }
  if (path !== '/' && path !== '/index.html') return res.writeHead(404).end()
  stat('index.html', (err, info) => {
    if (err) return res.writeHead(503).end('Run npm run build first')
    const tag = 'W/"' + info.size + '-' + info.mtimeMs + '"'
    res.setHeader('ETag', tag)
    res.setHeader('Cache-Control', 'no-cache')
    res.setHeader('Vary', 'Accept-Encoding')
    if (req.headers['if-none-match'] === tag) return res.writeHead(304).end()
    res.setHeader('Content-Type', 'text/html; charset=utf-8')
    if (req.method === 'HEAD') return res.end()
    const file = createReadStream('index.html')
    if (/\bgzip\b/.test(req.headers['accept-encoding'] || '')) {
      res.setHeader('Content-Encoding', 'gzip')
      pipeline(file, createGzip({ level: 1 }), res, () => {})
    } else pipeline(file, res, () => {})
  })
})
const host = process.env.HOST || (process.argv.includes('--multiplayer') ? '0.0.0.0' : '127.0.0.1')
server.listen(port, host, () => {
  console.log(
    'Bayline at http://' + (host === '0.0.0.0' ? '127.0.0.1' : host) + ':' + server.address().port
  )
  if (process.argv.includes('--internet')) {
    console.log('Room code  ' + randomBytes(5).toString('hex').toUpperCase())
    const tunnel = spawn(
      'ssh',
      [
        '-F',
        '/dev/null',
        '-T',
        '-o',
        'IdentitiesOnly=yes',
        '-o',
        'IdentityFile=none',
        '-o',
        'ExitOnForwardFailure=yes',
        '-o',
        'ServerAliveInterval=10',
        '-R',
        '80:127.0.0.1:' + server.address().port,
        'nokey@localhost.run',
      ],
      { stdio: 'inherit' }
    )
    tunnel.on('error', (e) => console.error(e.message))
    tunnel.on('close', () => {
      console.log('Internet sharing ended.')
      server.close()
      server.closeAllConnections()
    })
    process.on('exit', () => tunnel.kill())
  }
  if (host === '0.0.0.0')
    for (const net of Object.values(networkInterfaces()).flat()) {
      if (net.family === 'IPv4' && !net.internal)
        console.log('Join on Wi-Fi at http://' + net.address + ':' + port)
    }
})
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
