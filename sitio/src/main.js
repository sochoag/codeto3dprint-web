// Interacción de la landing: tema, menú, cotizador, materiales, videos, visor y la portada 3D.
const raiz = document.documentElement;
raiz.classList.add('js');
const en = raiz.lang === 'en';
const WHATSAPP = '593992731459';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');

/* Tema claro u oscuro, guardado en el navegador */
const oscuroSistema = matchMedia('(prefers-color-scheme: dark)');
const esOscuro = () => (raiz.dataset.theme ? raiz.dataset.theme === 'dark' : oscuroSistema.matches);
function barra() {
  if (raiz.dataset.theme) $$('meta[name=theme-color]').forEach((m) => { m.content = esOscuro() ? '#19191b' : '#ffffff'; });
}
barra();
$('.tema').addEventListener('click', () => {
  raiz.dataset.theme = esOscuro() ? 'light' : 'dark';
  barra();
  try { localStorage.setItem('theme', raiz.dataset.theme); } catch { /* sin almacenamiento */ }
  dispatchEvent(new Event('cambio-tema'));
});
oscuroSistema.addEventListener('change', () => dispatchEvent(new Event('cambio-tema')));

/* Menú en pantallas pequeñas */
const menu = $('#menu');
const botonMenu = $('.abrir-menu');
const cierraMenu = () => { menu.classList.remove('abierto'); botonMenu.setAttribute('aria-expanded', 'false'); };
botonMenu.addEventListener('click', () => botonMenu.setAttribute('aria-expanded', menu.classList.toggle('abierto')));
menu.addEventListener('click', (e) => { if (e.target.closest('a')) cierraMenu(); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') cierraMenu(); });

/* Visor de imágenes */
const visor = $('#visor');
const grande = $('img', visor);
$$('.zoom').forEach((b) => {
  const img = $('img', b);
  b.setAttribute('aria-label', (en ? 'Enlarge: ' : 'Ampliar: ') + img.alt);
  b.addEventListener('click', () => { grande.src = b.dataset.grande || img.src; grande.alt = img.alt; visor.showModal(); });
});
visor.addEventListener('click', () => visor.close());

/* Cotizador: cada botón puede elegir de antemano el servicio y lo que tiene el cliente */
const cotizador = $('#cotizador');
const formulario = $('#formulario');
function abrirCotizador(origen) {
  if (origen?.dataset.servicio) formulario.elements.servicio.value = origen.dataset.servicio;
  if (origen?.dataset.archivo) formulario.elements.archivo.value = origen.dataset.archivo;
  if (!cotizador.open) cotizador.showModal();
}
$$('[data-cotizar]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); cierraMenu(); abrirCotizador(el); }));
$('.cerrar', cotizador).addEventListener('click', () => cotizador.close());
let fuera = false;
cotizador.addEventListener('pointerdown', (e) => { fuera = e.target === cotizador; });
cotizador.addEventListener('click', (e) => { if (fuera && e.target === cotizador) cotizador.close(); });
if (location.hash === '#cotizar') abrirCotizador();
formulario.addEventListener('submit', (e) => {
  e.preventDefault();
  const texto = (n) => { const s = formulario.elements[n]; return s.options[s.selectedIndex].textContent; };
  const lineas = [
    en ? "Hi, I'd like a quote." : 'Hola, quiero una cotización.',
    (en ? 'Service: ' : 'Servicio: ') + texto('servicio'),
    (en ? 'Use: ' : 'Uso: ') + texto('uso'),
    (en ? 'I have: ' : 'Tengo: ') + texto('archivo'),
    (en ? 'Quantity: ' : 'Cantidad: ') + formulario.elements.cantidad.value,
  ];
  const idea = formulario.elements.idea.value.trim();
  if (idea) lineas.push((en ? 'Details: ' : 'Detalles: ') + idea);
  window.open(`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(lineas.join('\n'))}`, '_blank', 'noopener');
});

/* Materiales por uso */
const botonesUso = $$('[data-material]');
function muestraMaterial(clave) {
  botonesUso.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.material === clave)));
  $$('[data-ficha]').forEach((f) => { f.hidden = f.dataset.ficha !== clave; });
}
botonesUso.forEach((b) => b.addEventListener('click', () => muestraMaterial(b.dataset.material)));
muestraMaterial('pla');

/* Videos: el reel de Instagram se carga solo cuando lo tocan */
$$('.reel').forEach((b) => b.addEventListener('click', () => {
  const marco = document.createElement('iframe');
  marco.src = `https://www.instagram.com/reel/${b.dataset.reel}/embed/`;
  marco.title = $('b', b).textContent;
  marco.allow = 'autoplay; encrypted-media; picture-in-picture; web-share';
  marco.allowFullscreen = true;
  b.replaceWith(marco);
}));

/* Las secciones aparecen al llegar a ellas */
if ('IntersectionObserver' in window && !sinMovimiento.matches) {
  const vigia = new IntersectionObserver((entradas) => entradas.forEach((x) => {
    if (x.isIntersecting) { x.target.classList.add('visto'); vigia.unobserve(x.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('main section:not(.portada) .w > *').forEach((el) => { el.classList.add('aparece'); vigia.observe(el); });
}

/* El botón flotante "Cotizar" aparece después de la portada */
const flotante = $('.flotante');
const portada = $('.portada');
const ajustaFlotante = () => flotante.classList.toggle('visible', portada.getBoundingClientRect().bottom < innerHeight * 0.4);
addEventListener('scroll', ajustaFlotante, { passive: true });
ajustaFlotante();

/* Portada 3D: se carga aparte para que el resto de la página no espere a Three.js */
const taller = $('.taller');
const conScroll = matchMedia('(min-width: 861px)').matches && !sinMovimiento.matches;
const empezar = () => import('./taller3d.js').then(({ crearTaller }) => {
  const escena = crearTaller($('.lienzo', taller), { estatico: sinMovimiento.matches });
  if (!escena) return; // sin WebGL: se queda la imagen del cubo
  return escena.cargado.then(() => escena);
}).then((escena) => {
  if (!escena) return;
  $('.capa-total', taller).textContent = escena.capas;
  const cabezal = $('.cabezal-n', taller);
  escena.alCambiarCabezal = (i) => { if (cabezal) cabezal.textContent = i >= 0 ? `T${i}` : '—'; };
  const capa = $('.capa-n', taller);
  escena.alCambiarCapa = (n) => { capa.textContent = n; taller.classList.toggle('terminado', n >= escena.capas); };
  taller.classList.add('listo');
  addEventListener('cambio-tema', () => escena.tema());
  if (sinMovimiento.matches) { escena.progreso(1); return; }
  if (conScroll) {
    portada.classList.add('con-scroll');
    // De 0 a 1 mientras la portada fija recorre su altura extra
    const lee = () => {
      const r = portada.getBoundingClientRect();
      const recorrido = portada.offsetHeight - innerHeight;
      return Math.min(1, Math.max(0, -r.top / Math.max(1, recorrido * 0.85)));
    };
    // Arranca con unas capas impresas para que se entienda de inmediato
    escena.animaHasta(0.12, 1400, () => {
      const sigue = () => escena.progreso(Math.max(0.12, lee()));
      addEventListener('scroll', sigue, { passive: true });
      sigue();
    });
  } else {
    escena.animaHasta(1, 16000);
  }
}).catch(() => { /* si falla la carga, se queda la imagen */ });
if (document.readyState === 'complete') empezar();
else addEventListener('load', empezar, { once: true });
