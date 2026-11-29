/* global document, sessionStorage */
// Script en línea, justo después de `aside.sidebar` (ya analizada) (plan 5.3.3 y D3): restaura
// las categorías abiertas de la sesión antes de pintar y aplica encima la
// auto-expansión de la categoría del post actual (la que contiene `a.active`).
// Sin lista guardada, corrupta o con almacenamiento bloqueado no hace nada.
;(function () {
  var sidebar = document.querySelector('aside.sidebar')
  if (!sidebar) return
  try {
    var raw = sessionStorage.getItem('categories')
    if (raw === null) return
    var saved = JSON.parse(raw)
    if (!Array.isArray(saved)) return
    for (var i = 0; i < saved.length; i++) {
      if (typeof saved[i] !== 'string') return
    }
    var buttons = sidebar.querySelectorAll('.categories > button.category')
    for (var j = 0; j < buttons.length; j++) {
      var button = buttons[j]
      var nav = button.nextElementSibling
      if (!nav) continue
      var label = button.querySelector('span')
      var name = label ? label.textContent : ''
      var open =
        saved.indexOf(name) !== -1 || nav.querySelector('a.active') !== null
      nav.classList.toggle('collapsed', !open)
      var caret = button.querySelector('svg')
      if (caret) caret.style.transform = open ? '' : 'rotate(-90deg)'
    }
  } catch {
    // JSON corrupto o almacenamiento bloqueado: la página queda como el build
  }
})()
