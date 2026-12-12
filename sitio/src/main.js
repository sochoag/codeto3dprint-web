// Interacción de la landing "con mundo": navegación en píldora, la hora del día que se arrastra con el sol,
// titulares por palabra, contadores, mapa de Ecuador, pasos fijados, carrusel de trabajos, cotizador,
// materiales, videos, visor y la portada 3D (la Snapmaker U1 imprimiendo el cubo de codeto3Dprint).
const raiz = document.documentElement;
raiz.classList.add('js');
const en = raiz.lang === 'en';
const WHATSAPP = '593992731459';
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;
const limita = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const suave = (a, b, x) => { const t = limita((x - a) / (b - a)); return t * t * (3 - 2 * t); };

/* Navegación: al bajar se vuelve una píldora de vidrio */
const nav = $('.nav');
const ajustaNav = () => nav.classList.toggle('pildora', scrollY > 80);
addEventListener('scroll', ajustaNav, { passive: true });
ajustaNav();

/* Hora del día: arrastrar el sol cambia el cielo, la luz del paisaje y, de noche, la impresora */
const portada = $('.portada');
const sol = $('.sol', portada);
const taller = $('.taller', portada);
const HORAS = [ // t, cielo arriba, cielo abajo
  [0, '#f6b98f', '#fde3cf'], [25, '#7ec3f7', '#cfe8fb'], [50, '#5fb2f2', '#d6ecfb'],
  [75, '#f29a78', '#f6c9d8'], [90, '#3a2f52', '#6b5a86'], [100, '#1c1726', '#2a2230'],
];
const NOMBRES = en ? ['Dawn', 'Morning', 'Noon', 'Sunset', 'Night'] : ['Amanecer', 'Mañana', 'Mediodía', 'Atardecer', 'Noche'];
const mezclaHex = (a, b, k) => {
  const x = parseInt(a.slice(1), 16); const y = parseInt(b.slice(1), 16);
  const c = (s) => Math.round(((x >> s) & 255) + (((y >> s) & 255) - ((x >> s) & 255)) * k);
  return `rgb(${c(16)},${c(8)},${c(0)})`;
};
let escena3d = null;
let nocheImpresora = false;
function ponHora(t) {
  t = limita(t, 0, 100);
  let i = 0; while (i < HORAS.length - 2 && t > HORAS[i + 1][0]) i++;
  const [ta, a1, b1] = HORAS[i]; const [tb, a2, b2] = HORAS[i + 1];
  const k = (t - ta) / (tb - ta);
  const st = portada.style;
  st.setProperty('--cielo-a', mezclaHex(a1, a2, k));
  st.setProperty('--cielo-b', mezclaHex(b1, b2, k));
  st.setProperty('--sol-x', `${8 + t * 0.84}%`);
  st.setProperty('--sol-y', `${40 - Math.sin((t / 100) * Math.PI) * 28}%`);
  const noche = suave(80, 98, t);
  st.setProperty('--noche', noche.toFixed(3));
  st.setProperty('--luz', (1 - 0.55 * noche - 0.1 * suave(60, 80, t)).toFixed(3));
  st.setProperty('--tono', `${(-18 * suave(55, 78, t) * (1 - noche)).toFixed(1)}deg`);
  sol.classList.toggle('luna', t > 86);
  raiz.classList.toggle('oscura', t > 86);
  sol.setAttribute('aria-valuenow', Math.round(t));
  sol.setAttribute('aria-valuetext', NOMBRES[Math.min(4, Math.round(t / 25))]);
  const deNoche = t > 86;
  if (deNoche !== nocheImpresora) {
    nocheImpresora = deNoche;
    taller.style.setProperty('--acento', deNoche ? '#36bdeb' : '');
    taller.style.setProperty('--suave', deNoche ? '#212327' : '');
    escena3d?.tema();
  }
}
let arrastrando = false;
const desdePuntero = (e) => { const r = portada.getBoundingClientRect(); ponHora(((e.clientX - r.left) / r.width - 0.08) / 0.84 * 100); };
sol.addEventListener('pointerdown', (e) => { arrastrando = true; sol.setPointerCapture(e.pointerId); portada.classList.add('movido'); });
sol.addEventListener('pointermove', (e) => { if (arrastrando) desdePuntero(e); });
sol.addEventListener('pointerup', () => { arrastrando = false; });
sol.addEventListener('pointercancel', () => { arrastrando = false; });
sol.addEventListener('keydown', (e) => {
  const v = +sol.getAttribute('aria-valuenow');
  const salto = { ArrowRight: v + 5, ArrowUp: v + 5, ArrowLeft: v - 5, ArrowDown: v - 5, PageUp: v + 25, PageDown: v - 25, Home: 0, End: 100 };
  if (e.key in salto) { e.preventDefault(); portada.classList.add('movido'); ponHora(salto[e.key]); }
});
ponHora(25);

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

/* Cómo funciona: mientras la sección está fija, bajar la página avanza las escenas */
const fijo = $('.como-fijo');
const pasosLi = $$('.avance li');
const pasosArt = $$('.como-tarjeta article');
let pasoActual = -1;
function ajustaPasos() {
  const r = fijo.getBoundingClientRect();
  const p = limita(-r.top / Math.max(1, r.height - innerHeight));
  fijo.style.setProperty('--avance', p.toFixed(4));
  const i = Math.round(p * (pasosArt.length - 1));
  if (i !== pasoActual) {
    pasoActual = i;
    pasosLi.forEach((li, k) => li.classList.toggle('activo', k <= i));
    pasosArt.forEach((a, k) => a.classList.toggle('activo', k === i));
  }
}
if (!sinMovimiento) { addEventListener('scroll', ajustaPasos, { passive: true }); addEventListener('resize', ajustaPasos); ajustaPasos(); }

/* Carrusel de trabajos: se duplica para que avance sin fin; las copias no se leen ni reciben foco */
const carril = $('.carril');
$$('.obra', carril).forEach((o) => {
  const copia = o.cloneNode(true);
  copia.setAttribute('aria-hidden', 'true');
  $$('button', copia).forEach((b) => { b.tabIndex = -1; });
  carril.appendChild(copia);
});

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
  $$('main section:not(.portada):not(.como):not(.noche) .w > *:not([data-palabras]):not(.antetitulo)').forEach((el) => { el.classList.add('aparece'); vigia.observe(el); });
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

/* Portada 3D: se carga aparte para que el resto de la página no espere a Three.js */
const empezar = () => import('./taller3d.js').then(({ crearTaller }) => {
  const escena = crearTaller($('.lienzo', taller), { estatico: sinMovimiento });
  if (!escena) return; // sin WebGL: se queda la imagen del cubo
  return escena.cargado.then(() => escena);
}).then((escena) => {
  if (!escena) return;
  escena3d = escena;
  if (nocheImpresora) escena.tema();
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
  escena.animaHasta(1, 10000); // se arma sola, sin bajar la página
}).catch(() => { /* si falla la carga, se queda la imagen */ });
if (document.readyState === 'complete') empezar();
else addEventListener('load', empezar, { once: true });
