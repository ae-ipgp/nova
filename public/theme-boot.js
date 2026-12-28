/* Applies the saved theme and language BEFORE first paint (no flash). Keep in sync with src/lib/prefs.ts. */
(function () {
  try {
    var t = localStorage.getItem('nova.theme')
    var l = localStorage.getItem('nova.lang')
    var dark = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches
    var name = t === 'malam' || t === 'lazuardi' ? 'malam' : t === 'fajar' || t === 'mutiara' || t === 'zamrud' ? 'fajar' : dark ? 'malam' : 'fajar'
    var root = document.documentElement
    root.setAttribute('data-theme', name)
    root.style.colorScheme = name === 'malam' ? 'dark' : 'light'
    root.lang = l === 'en' || l === 'ms' ? l : /^en\b/i.test(navigator.language) ? 'en' : 'ms'
    // Loading screen: wear the admin's logo from the last visit and speak the saved language.
    try {
      var brand = JSON.parse(localStorage.getItem('nova.brand') || 'null')
      var logo = brand && brand.logo
      if (logo && /^(https:\/\/|data:image\/(png|jpeg|webp);base64,)/i.test(logo) && !/["\\\n)]/.test(logo)) root.style.setProperty('--boot-logo', 'url("' + logo + '")')
    } catch (e) { /* no cached logo */ }
    var en = root.lang === 'en'
    var msgs = en ? ['Preparing your workspace', 'Syncing your records', 'Almost there'] : ['Menyediakan ruang kerja anda', 'Menyegerakkan rekod anda', 'Hampir siap']
    var label = document.getElementById('boot-label')
    if (label) label.textContent = msgs[0]
    var mi = 0
    var cycle = setInterval(function () {
      var b = document.getElementById('boot'), m = document.getElementById('boot-label')
      if (!b || !m || b.classList.contains('done')) { clearInterval(cycle); return }
      mi = Math.min(mi + 1, msgs.length - 1)
      m.classList.remove('swap'); void m.offsetWidth; m.textContent = msgs[mi]; m.classList.add('swap')
    }, 1500)
    // Safety net: never keep the loading screen up forever (blocked script, offline).
    setTimeout(function () { var b = document.getElementById('boot'); if (b) { b.classList.add('done'); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b) }, 1200) } }, 15000)
  } catch {
    /* storage or matchMedia unavailable: the stylesheet default applies */
  }
})()
