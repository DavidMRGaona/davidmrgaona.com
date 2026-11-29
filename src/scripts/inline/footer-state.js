/* global document, localStorage */
// Script en línea, justo después de `Footer` (fuera de `footer.footer`, para
// no añadir nodos que cuenten en el CSS): deja el icono del pie en la
// variante del tema guardado antes de pintar. Sin tema `light` guardado no
// hace nada (el HTML ya emite la variante del tema oscuro).
;(function () {
  try {
    if (localStorage.getItem('theme') !== 'light') return
    var images = document.querySelectorAll(
      'footer.footer img[data-dark-src][data-light-src]'
    )
    for (var i = 0; i < images.length; i++) {
      var image = images[i]
      if (image.dataset.lightSrc) image.src = image.dataset.lightSrc
    }
  } catch {
    // almacenamiento bloqueado: se sigue con la variante del HTML
  }
})()
