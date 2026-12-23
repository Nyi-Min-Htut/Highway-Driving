import { createHash } from 'node:crypto'
import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
const read = (f) => readFileSync(f, 'utf8')
const test = process.argv.includes('--test')
if (test) mkdirSync('test-results', { recursive: true })
// Embed binary resources once so file:// works without a server or network.
const encoded = (path) => readFileSync(path).toString('base64')
const files = {}
for (const file of readdirSync('assets')) {
  if (file === 'walker.glb') continue // Original unmodified player kept in assets for reference.
  if (/\.(glb|jpg|ktx2|mp3|height)$/.test(file)) files[file] = encoded('assets/' + file)
}
for (const file of ['basis_transcoder.js', 'basis_transcoder.wasm']) {
  files[file] = encoded('node_modules/three/examples/jsm/libs/basis/' + file)
}
const js = (
  await build({
    entryPoints: ['src/game.js'],
    write: false,
    bundle: true,
    define: { TEST_MODE: String(test) },
    banner: { js: 'const BAYLINE_FILES=' + JSON.stringify(files) + ';' },
    minify: true,
    target: ['es2020'],
    legalComments: 'inline',
  })
).outputFiles[0].text
let fonts = ''
for (const [family, id, weight] of [
  ['Barlow', 'barlow', 600],
  ['Barlow', 'barlow', 800],
  ['Cond', 'barlow-condensed', 700],
  ['Race', 'racing-sans-one', 400],
  ['Script', 'yellowtail', 400],
]) {
  const file = readFileSync(
    'node_modules/@fontsource/' + id + '/files/' + id + '-latin-' + weight + '-normal.woff2'
  )
  fonts +=
    '@font-face{font-family:' +
    family +
    ';font-weight:' +
    weight +
    ';src:url(data:font/woff2;base64,' +
    file.toString('base64') +
    ') format("woff2")}\n'
}
const licenses = [
  'three',
  '@fontsource/barlow',
  '@fontsource/barlow-condensed',
  '@fontsource/yellowtail',
  '@fontsource/racing-sans-one',
]
  .map((id) => id + '\n' + read('node_modules/' + id + '/LICENSE'))
  .concat(['CREDITS', 'MESHOPT-LICENSE', 'BASIS-LICENSE'].map((name) => read('assets/' + name + '.txt')))
  .join('\n')
const html =
  read('src/game.html')
    .replace('/*STYLE*/', () => fonts + read('src/game.css'))
    .replace('/*SCRIPT*/', () => js.replaceAll('</script', '<\\/script')) +
  '\n<!--\n' +
  licenses +
  '\n-->'
const output = test ? 'test-results/test.html' : 'index.html'
writeFileSync(output, html)
console.log('Built ' + output + ', ' + (Buffer.byteLength(html) / 1048576).toFixed(2) + ' MiB')
if (!test) {
  const hash = createHash('sha256').update(html)
  for (const file of ['app.webmanifest', 'bayline-192.png', 'bayline-512.png'])
    hash.update(readFileSync('mobile/' + file))
  writeFileSync('mobile/sw.js', read('src/sw.js').replace('BUILD_ID', hash.digest('hex').slice(0, 16)))
  // GitHub Pages serves the repository root without the Node server's mobile routes.
  for (const file of ['app.webmanifest', 'bayline-192.png', 'bayline-512.png', 'sw.js'])
    copyFileSync('mobile/' + file, file)
}
