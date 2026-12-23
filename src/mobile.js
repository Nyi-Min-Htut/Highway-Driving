export function enableOfflinePlay() {
  if (!window.isSecureContext || !/^https?:$/.test(location.protocol)) return
  const manifest = document.createElement('link')
  manifest.rel = 'manifest'
  manifest.href = './app.webmanifest'
  document.head.appendChild(manifest)
  if (!('serviceWorker' in navigator)) return
  const status = document.getElementById('offlineStatus')
  status.textContent = ' · Saving for offline play'
  navigator.serviceWorker
    .register('./sw.js')
    .then(() => navigator.serviceWorker.ready)
    .then(() => {
      status.textContent = ' · Ready offline'
    })
    .catch(() => {
      status.textContent = ' · Offline save unavailable'
    })
}
