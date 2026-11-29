/* global document, localStorage */
// Script en línea de `<head>` (plan 5.2, punto 1): `--primary` y fondo de
// `body` antes del primer pintado. Sin valores guardados no hace nada.
;(function () {
  try {
    var theme = localStorage.getItem('theme')
    var primary = localStorage.getItem('primary')
    if (primary && /^#[0-9a-fA-F]{3,8}$/.test(primary)) {
      document.documentElement.style.setProperty('--primary', primary)
    }
    if (theme === 'dark' || theme === 'light') {
      var style = document.createElement('style')
      style.id = 'pre-bg'
      style.textContent =
        'body{background-color:' +
        (theme === 'light' ? 'white' : '#272727') +
        '}'
      document.head.appendChild(style)
    }
  } catch {
    // almacenamiento bloqueado: se sigue con los valores por defecto
  }
})()
