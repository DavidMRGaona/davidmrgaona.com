/* global document, localStorage */
// Script en línea, justo después de `FileHeader`: deja el texto y la imagen
// del conmutador de tema en su estado guardado antes de pintar. Sin tema
// `light` guardado no hace nada (el HTML ya emite el estado oscuro).
;(function () {
  try {
    if (localStorage.getItem('theme') !== 'light') return
    var button = document.querySelector('button.theme-switcher')
    if (!button) return
    var label = button.querySelector('span')
    if (label) label.textContent = 'Light'
    var image = button.querySelector('img')
    if (image && image.dataset.sunSrc) image.src = image.dataset.sunSrc
  } catch {
    // almacenamiento bloqueado: se sigue con el estado oscuro del HTML
  }
})()
