// Portada 3D: una impresora de cama móvil imprime un jarrón capa por capa.
// La altura impresa la controla el scroll (o una animación en móvil).
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DirectionalLight,
  DoubleSide, Group, HemisphereLight, Line, LineBasicMaterial, Mesh, MeshStandardMaterial, PerspectiveCamera,
  Plane, PointLight, Scene, Shape, ShapeGeometry, Vector3, WebGLRenderer,
} from 'three';

const CAPAS = 120;
const LADOS = 128;
const ALTO = 1.5; // altura del jarrón
const CAMA = 0.06; // grosor de la cama
const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Radio del jarrón a una altura t (0 a 1) y un ángulo: panza, cuello, borde abierto y seis lóbulos que giran.
function radio(t, angulo) {
  const perfil = 0.34 + 0.2 * Math.sin(Math.PI * Math.min(t / 0.82, 1)) * (1 - 0.35 * t) + 0.1 * suave(0.8, 1, t);
  return perfil * (1 + 0.075 * Math.cos(6 * (angulo + t * 1.2)));
}

function geometriaJarron() {
  // Dos anillos por capa: el del medio sobresale un poco para que se vean las líneas de capa.
  const anillos = CAPAS * 2 + 1;
  const pos = new Float32Array(anillos * (LADOS + 1) * 3);
  let k = 0;
  for (let i = 0; i < anillos; i++) {
    const t = i / (anillos - 1);
    const bulto = i % 2 ? 0.006 : 0;
    for (let j = 0; j <= LADOS; j++) {
      const a = (j / LADOS) * Math.PI * 2;
      const r = radio(t, a) + bulto;
      pos[k++] = Math.cos(a) * r; pos[k++] = CAMA / 2 + t * ALTO; pos[k++] = Math.sin(a) * r;
    }
  }
  const idx = [];
  for (let i = 0; i < anillos - 1; i++) {
    for (let j = 0; j < LADOS; j++) {
      const a = i * (LADOS + 1) + j; const b = a + LADOS + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function geometriaFondo() {
  const forma = new Shape();
  for (let j = 0; j <= LADOS; j++) {
    const a = (j / LADOS) * Math.PI * 2; const r = radio(0, a);
    if (j === 0) forma.moveTo(Math.cos(a) * r, -Math.sin(a) * r); else forma.lineTo(Math.cos(a) * r, -Math.sin(a) * r);
  }
  const g = new ShapeGeometry(forma);
  g.rotateX(-Math.PI / 2);
  g.translate(0, CAMA / 2 + 0.002, 0);
  return g;
}

const leeColor = (v) => new Color(getComputedStyle(document.documentElement).getPropertyValue(v).trim() || '#2467ad');

export function crearTaller(contenedor, { estatico = false } = {}) {
  let render;
  try {
    render = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    if (!render.getContext()) return null;
  } catch { return null; }
  render.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  render.localClippingEnabled = true;
  contenedor.appendChild(render.domElement);

  const escena = new Scene();
  const camara = new PerspectiveCamera(30, 1, 0.1, 50);
  const cielo = new HemisphereLight(0xffffff, 0x8899aa, 1.5);
  const sol = new DirectionalLight(0xffffff, 2.4);
  sol.position.set(3, 6, 4);
  escena.add(cielo, sol);

  // Materiales: el color de la pieza sigue al color de acento del tema
  const matPieza = new MeshStandardMaterial({ roughness: 0.5, metalness: 0.05, side: DoubleSide });
  const matCama = new MeshStandardMaterial({ roughness: 0.85 });
  const matMaquina = new MeshStandardMaterial({ roughness: 0.6, metalness: 0.3 });
  const matBoquilla = new MeshStandardMaterial({ color: 0xc9a227, roughness: 0.3, metalness: 0.8 });
  const matLinea = new LineBasicMaterial({ transparent: true, opacity: 0.95 });

  // Corte: solo se ve lo que está por debajo de la capa actual
  const corte = new Plane(new Vector3(0, -1, 0), 0);
  matPieza.clippingPlanes = [corte];

  // Cama que se mueve hacia adelante y atrás, con la pieza encima
  const mesa = new Group();
  const cama = new Mesh(new BoxGeometry(2.2, CAMA, 2.2), matCama);
  const jarron = new Mesh(geometriaJarron(), matPieza);
  const fondo = new Mesh(geometriaFondo(), matPieza);
  const anillo = new Line(new BufferGeometry(), matLinea);
  const puntos = new Float32Array((LADOS + 1) * 3);
  anillo.geometry.setAttribute('position', new BufferAttribute(puntos, 3));
  mesa.add(cama, jarron, fondo, anillo);

  // Estructura fija: base, dos columnas, viga superior y el eje X que sube con cada capa
  const maquina = new Group();
  const base = new Mesh(new BoxGeometry(0.9, 0.08, 3.6), matMaquina);
  base.position.y = -0.1;
  const colIzq = new Mesh(new BoxGeometry(0.1, 2.5, 0.12), matMaquina);
  const colDer = colIzq.clone();
  colIzq.position.set(-1.45, 1.15, -0.25); colDer.position.set(1.45, 1.15, -0.25);
  const viga = new Mesh(new BoxGeometry(3.0, 0.1, 0.12), matMaquina);
  viga.position.set(0, 2.42, -0.25);
  const ejeX = new Mesh(new BoxGeometry(2.9, 0.07, 0.07), matMaquina);
  maquina.add(base, colIzq, colDer, viga, ejeX);

  // Cabezal con boquilla y un brillo donde sale el filamento
  const cabezal = new Group();
  const bloque = new Mesh(new BoxGeometry(0.24, 0.2, 0.22), matMaquina);
  bloque.position.y = 0.2;
  const calentador = new Mesh(new BoxGeometry(0.12, 0.06, 0.12), matBoquilla);
  calentador.position.y = 0.075;
  const boquilla = new Mesh(new ConeGeometry(0.04, 0.05, 20), matBoquilla);
  boquilla.rotation.x = Math.PI; boquilla.position.y = 0.025;
  const ventilador = new Mesh(new CylinderGeometry(0.07, 0.07, 0.03, 24), matMaquina);
  ventilador.rotation.x = Math.PI / 2; ventilador.position.set(0, 0.2, 0.125);
  const brillo = new PointLight(0xffffff, 0.8, 0.7);
  brillo.position.y = 0.02;
  cabezal.add(bloque, calentador, boquilla, ventilador, brillo);
  escena.add(mesa, maquina, cabezal);

  function tema() {
    const acento = leeColor('--acento');
    const suaveC = leeColor('--suave');
    const tinta = leeColor('--tinta');
    matPieza.color.copy(acento);
    matLinea.color.copy(acento).lerp(new Color(0xffffff), 0.55);
    brillo.color.copy(acento);
    matCama.color.copy(suaveC).lerp(tinta, 0.12);
    matMaquina.color.copy(tinta).lerp(suaveC, 0.35);
    cielo.groundColor.copy(suaveC);
    pinta();
  }

  let ancho = 1; let alto = 1;
  function encuadra() {
    ancho = contenedor.clientWidth || 1; alto = contenedor.clientHeight || 1;
    render.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.fov = camara.aspect < 1 ? 30 / Math.max(camara.aspect, 0.6) : 30;
    camara.updateProjectionMatrix();
    pinta();
  }

  // Estado de la impresión
  let progreso = 0; // 0 a 1
  let objetivo = 0;
  let angulo = 0;
  let capaMostrada = -1;
  let anim = null;
  const api = { capas: CAPAS, alCambiarCapa: null };

  function coloca(t) {
    const p = Math.min(1, Math.max(0, progreso));
    const tCapa = Math.max(0.004, p);
    const y = CAMA / 2 + tCapa * ALTO;
    corte.constant = p >= 1 ? 10 : y;
    // Contorno de la capa actual: la línea brillante y el recorrido de la boquilla
    for (let j = 0; j <= LADOS; j++) {
      const a = (j / LADOS) * Math.PI * 2; const r = radio(tCapa, a) + 0.004;
      puntos[j * 3] = Math.cos(a) * r; puntos[j * 3 + 1] = y; puntos[j * 3 + 2] = Math.sin(a) * r;
    }
    anillo.geometry.attributes.position.needsUpdate = true;
    anillo.visible = p > 0.002 && p < 1;
    const imprimiendo = p > 0.002 && p < 1;
    let x; let z; let yCabezal;
    if (imprimiendo) {
      const r = radio(tCapa, angulo);
      x = Math.cos(angulo) * r; z = Math.sin(angulo) * r; yCabezal = y;
    } else {
      // Estacionado: a un lado y arriba
      x = 1.05; z = 0; yCabezal = p >= 1 ? ALTO + 0.35 : 0.35;
    }
    // La cama se mueve en Z y el cabezal en X, como una impresora de cama móvil
    const k = imprimiendo ? 1 : Math.min(1, t * 3);
    mesa.position.z += (-z - mesa.position.z) * k;
    cabezal.position.x += (x - cabezal.position.x) * k;
    cabezal.position.y += (yCabezal - cabezal.position.y) * k;
    cabezal.position.z = 0;
    ejeX.position.set(0, cabezal.position.y + 0.2, 0);
    brillo.intensity = imprimiendo ? 0.8 : 0;
    const n = Math.round(p * CAPAS);
    if (n !== capaMostrada) { capaMostrada = n; api.alCambiarCapa?.(n); }
  }

  let reloj = performance.now();
  let tiempo = 0;
  function pinta() {
    const ahora = performance.now();
    const dt = Math.min(0.05, (ahora - reloj) / 1000);
    reloj = ahora; tiempo += dt;
    if (anim) {
      const f = Math.min(1, (ahora - anim.inicio) / anim.duracion);
      progreso = anim.desde + (anim.hasta - anim.desde) * (1 - (1 - f) ** 3);
      if (f >= 1) { const fin = anim.fin; anim = null; fin?.(); }
    } else {
      progreso += (objetivo - progreso) * Math.min(1, dt * 6);
      if (Math.abs(objetivo - progreso) < 0.0005) progreso = objetivo;
    }
    if (!estatico) angulo += dt * 3.2;
    coloca(dt);
    // La cámara se mece un poco alrededor de la impresora
    const giro = estatico ? 0.5 : 0.5 + Math.sin(tiempo * 0.25) * 0.35;
    const dist = 6.4;
    camara.position.set(Math.sin(giro) * dist, 2.9, Math.cos(giro) * dist);
    camara.lookAt(0, 0.95, 0);
    render.render(escena, camara);
  }

  // Solo se dibuja mientras la portada está a la vista
  let visible = true;
  let pedido = 0;
  function bucle() {
    pedido = 0;
    if (!visible || document.hidden) return;
    pinta();
    if (!estatico) pedido = requestAnimationFrame(bucle);
  }
  const arranca = () => { if (!pedido && !estatico) { reloj = performance.now(); pedido = requestAnimationFrame(bucle); } };
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) arranca(); }).observe(contenedor);
  document.addEventListener('visibilitychange', arranca);
  new ResizeObserver(encuadra).observe(contenedor);

  api.tema = tema;
  api.progreso = (p) => { objetivo = Math.min(1, Math.max(0, p)); if (estatico) { progreso = objetivo; pinta(); } };
  api.animaHasta = (p, ms, fin) => {
    if (estatico) { api.progreso(p); fin?.(); return; }
    anim = { desde: progreso, hasta: p, inicio: performance.now(), duracion: ms, fin: () => { objetivo = p; fin?.(); } };
    arranca();
  };
  tema();
  encuadra();
  arranca();
  return api;
}
