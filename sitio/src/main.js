// Interacción de la landing "con mundo": Cuenca en miniatura impresa en 3D, con el cubo oscuro del logo como guía.
// Navegación en píldora, titulares por palabra, contadores, mapa de Ecuador, pasos que pasan de lado,
// cotizador, materiales, videos, visor y la granja 3D (la Snapmaker U1 imprimiendo el cubo).
const raiz = document.documentElement;
raiz.classList.add('js');
const en = raiz.lang === 'en';
const WHATSAPP = '593992731459';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = limita((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Navegación: la píldora se vuelve más opaca al bajar; el botón flotante aparece después de la portada */
const nav = $('.nav');
const portada = $('.portada');
const flotante = $('.flotante');
const ajustaNav = () => {
  nav.classList.toggle('bajo', scrollY > 80);
  flotante.classList.toggle('visible', portada.getBoundingClientRect().bottom < 0);
};
addEventListener('scroll', ajustaNav, { passive: true });
ajustaNav();

/* Menú en pantallas pequeñas */
const menu = $('#menu');
const abrirMenu = $('.abrir-menu');
abrirMenu.addEventListener('click', () => {
  const abierto = menu.classList.toggle('abierto');
  abrirMenu.setAttribute('aria-expanded', String(abierto));
});
$$('a', menu).forEach((a) => a.addEventListener('click', () => { menu.classList.remove('abierto'); abrirMenu.setAttribute('aria-expanded', 'false'); }));

const taller = $('.granja .taller');

/* Titulares que entran palabra por palabra; el texto completo queda en aria-label */
const vigiaPalabras = 'IntersectionObserver' in window && !sinMovimiento
  ? new IntersectionObserver((xs) => xs.forEach((x) => { if (x.isIntersecting) { x.target.classList.add('entra'); vigiaPalabras.unobserve(x.target); } }), { rootMargin: '0px 0px -12% 0px' })
  : null;
if (vigiaPalabras) {
  $$('[data-palabras]').forEach((h) => {
    const texto = h.textContent.trim();
    h.setAttribute('aria-label', texto);
    h.innerHTML = texto.split(/\s+/).map((p, i) => `<span class="palabra" aria-hidden="true" style="--i:${i}">${p}</span>`).join(' ');
    h.classList.add('listo-palabras');
    vigiaPalabras.observe(h);
  });
}

/* Contadores de las cifras */
const vigiaCifras = 'IntersectionObserver' in window && !sinMovimiento
  ? new IntersectionObserver((xs) => xs.forEach((x) => {
    if (!x.isIntersecting) return;
    vigiaCifras.unobserve(x.target);
    const fin = +x.target.dataset.contar; const t0 = performance.now();
    const paso = (ahora) => {
      const k = limita((ahora - t0) / 1200);
      x.target.textContent = Math.round(fin * (1 - (1 - k) ** 3));
      if (k < 1) requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }), { rootMargin: '0px 0px -10% 0px' })
  : null;
$$('[data-contar]').forEach((b) => { if (vigiaCifras) { b.textContent = '0'; vigiaCifras.observe(b); } });

/* Mapa de puntos de Ecuador continental, con Cuenca marcada */
const ECUADOR = [[-78.85, 1.45], [-78, 0.85], [-77.4, 0.4], [-76.3, 0.42], [-75.6, 0.05], [-75.2, -0.5], [-75.6, -1.55], [-76.6, -2.6],
  [-77.9, -3], [-78.4, -3.7], [-78.7, -4.6], [-79.3, -4.95], [-79.9, -4.4], [-80.4, -4.2], [-80.3, -3.45], [-80, -3.3], [-79.8, -2.7],
  [-80.25, -2.55], [-80.85, -2.2], [-80.75, -1.6], [-80.9, -1.1], [-80.45, -0.5], [-80.1, 0], [-80.05, 0.75], [-79.6, 1], [-79, 1.2]];
const CUENCA = [-79.0, -2.9];
(function mapa() {
  const lienzo = $('.mapa canvas'); if (!lienzo) return;
  const g = lienzo.getContext('2d'); if (!g) return;
  const W = lienzo.width; const H = lienzo.height;
  const x = (lon) => ((lon + 81.4) / 6.6) * W; const y = (lat) => ((1.8 - lat) / 7) * H;
  const dentro = (px, py) => {
    let s = false;
    for (let i = 0, j = ECUADOR.length - 1; i < ECUADOR.length; j = i++) {
      const [xi, yi] = [x(ECUADOR[i][0]), y(ECUADOR[i][1])]; const [xj, yj] = [x(ECUADOR[j][0]), y(ECUADOR[j][1])];
      if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) s = !s;
    }
    return s;
  };
  g.fillStyle = '#c9c4bb';
  for (let py = 8; py < H; py += 14) for (let px = 8; px < W; px += 14) {
    if (dentro(px, py)) { g.beginPath(); g.arc(px, py, 3.2, 0, 7); g.fill(); }
  }
  const pulso = document.createElement('span');
  pulso.className = 'pulso';
  pulso.style.left = `${(x(CUENCA[0]) / W) * 100}%`;
  pulso.style.top = `${(y(CUENCA[1]) / H) * 100}%`;
  lienzo.parentElement.style.position = 'relative';
  lienzo.after(pulso);
}());

/* Cómo funciona: mientras la sección está fija, bajar la página pasa las escenas de lado */
const fijo = $('.como-fijo');
const carril = $('.como-carril');
const pasosLi = $$('.avance li');
const pasos = $$('.paso');
const horizontal = matchMedia('(min-width: 761px)');
let pasoActual = -1;
function mideCarril() {
  fijo.style.setProperty('--recorrido', `${Math.max(0, carril.scrollWidth - innerWidth + 48)}px`);
}
function ajustaPasos() {
  if (!horizontal.matches) return;
  const r = fijo.getBoundingClientRect();
  const p = limita(-r.top / Math.max(1, r.height - innerHeight));
  fijo.style.setProperty('--avance', p.toFixed(4));
  const i = Math.round(p * (pasos.length - 1));
  if (i !== pasoActual) {
    pasoActual = i;
    pasosLi.forEach((li, k) => li.classList.toggle('activo', k <= i));
    pasos.forEach((x, k) => x.classList.toggle('activo', k === i));
  }
}
if (!sinMovimiento) {
  addEventListener('scroll', ajustaPasos, { passive: true });
  addEventListener('resize', () => { mideCarril(); ajustaPasos(); });
  mideCarril();
  ajustaPasos();
}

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
$$('[data-cotizar]').forEach((el) => el.addEventListener('click', (e) => { e.preventDefault(); abrirCotizador(el); }));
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

/* Los bloques aparecen al llegar a ellos */
if ('IntersectionObserver' in window && !sinMovimiento) {
  const vigia = new IntersectionObserver((entradas) => entradas.forEach((x) => {
    if (x.isIntersecting) { x.target.classList.add('visto'); vigia.unobserve(x.target); }
  }), { rootMargin: '0px 0px -10% 0px' });
  $$('main section:not(.portada):not(.como):not(.noche):not(.atardecer) .w > *:not([data-palabras]):not(.antetitulo)').forEach((el) => { el.classList.add('aparece'); vigia.observe(el); });
}

/* Al terminar la pieza saltan unos cubitos con los colores del logo */
function confeti() {
  if (sinMovimiento) return;
  const colores = ['#2467ad', '#142c46', '#fbfcfd', '#36bdeb', '#f6b629'];
  for (let i = 0; i < 16; i++) {
    const c = document.createElement('i');
    c.className = 'confeti';
    c.style.cssText = `left:${45 + Math.random() * 10}%;top:55%;background:${colores[i % colores.length]};--dx:${(Math.random() - 0.5) * 320}px;--dy:${-60 - Math.random() * 160}px;--giro:${Math.random() * 540}deg;animation-delay:${Math.random() * 0.15}s`;
    taller.appendChild(c);
    c.addEventListener('animationend', () => c.remove());
  }
}

/* Granja 3D: se carga aparte para que el resto de la página no espere a Three.js */
const empezar = () => import('./taller3d.js').then(({ crearTaller }) => {
  const escena = crearTaller($('.lienzo', taller), { estatico: sinMovimiento });
  if (!escena) return; // sin WebGL: se queda la imagen del cubo
  return escena.cargado.then(() => escena);
}).then((escena) => {
  if (!escena) return;
  $('.capa-total', taller).textContent = escena.capas;
  const cabezal = $('.cabezal-n', taller);
  escena.alCambiarCabezal = (i) => { if (cabezal) cabezal.textContent = i >= 0 ? `T${i}` : '—'; };
  const capa = $('.capa-n', taller);
  let celebrado = false;
  escena.alCambiarCapa = (n) => {
    capa.textContent = n;
    const listo = n >= escena.capas;
    taller.classList.toggle('terminado', listo);
    if (listo && !celebrado) { celebrado = true; confeti(); }
  };
  taller.classList.add('listo');
  if (sinMovimiento) { escena.progreso(1); return; }
  escena.animaHasta(1, 10000); // se arma sola en 10 segundos
}).catch(() => { /* si falla la carga, se queda la imagen */ });
// Empieza cuando la granja se acerca, así la pieza se arma mientras la miran
if ('IntersectionObserver' in window) {
  const vigiaGranja = new IntersectionObserver((xs) => {
    if (xs.some((x) => x.isIntersecting)) { vigiaGranja.disconnect(); empezar(); }
  }, { rootMargin: '0px 0px 15% 0px' });
  vigiaGranja.observe(taller);
} else empezar();
