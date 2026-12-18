export function mobileInstall() {
  if (!window.isSecureContext || !/^https?:$/.test(location.protocol)) return
  const manifest = document.createElement('link')
  manifest.rel = 'manifest'
  manifest.href = './app.webmanifest'
  document.head.appendChild(manifest)
  const button = document.getElementById('installApp')
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {})
  }
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    button.hidden = false
    button.onclick = async () => {
      button.hidden = true
      await event.prompt()
    }
  })
  window.addEventListener('appinstalled', () => {
    button.hidden = true
  })
}
