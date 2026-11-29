/* global document, localStorage, sessionStorage */
// Script en línea, primer hijo de `div.theme` (plan 5.2, punto 2 y D3): fija
// las clases de tema y el estado de la barra antes de pintar, sin tocar
// `no-sidebar`. Sin valores guardados no hace nada.
;(function () {
  var root = document.currentScript && document.currentScript.parentElement
  if (!root) return
  try {
    var theme = localStorage.getItem('theme')
    if (theme === 'dark' || theme === 'light') {
      // `replace` conserva la posición de la clase (`theme dark no-sidebar`)
      var other = theme === 'dark' ? 'light' : 'dark'
      if (root.classList.contains(other)) root.classList.replace(other, theme)
      else root.classList.add(theme)
      document.body.style.backgroundColor =
        theme === 'light' ? 'white' : '#272727'
      var pre = document.getElementById('pre-bg')
      if (pre) pre.remove()
    }
  } catch {
    // almacenamiento bloqueado
  }
  try {
    var mode = sessionStorage.getItem('sidebar')
    if (mode === 'collapsed') root.classList.add('collapsed')
    else if (mode === 'expanded') root.classList.remove('collapsed')
  } catch {
    // almacenamiento bloqueado
  }
})()
