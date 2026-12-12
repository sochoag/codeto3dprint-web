// Portada 3D: una Snapmaker U1 (cuatro cabezales que se cambian solos) imprime la mascota de codeto3Dprint:
// el cubo del logo en versión oscura, con patitas, bracitos y manos de mitón. La mascota es siempre oscura,
// con el contorno cian, en los dos temas; el tema solo cambia las luces.
// El modelo sale de sitio/modelos/snapmaker-u1.sculta (npm run modelos genera estaticos/assets/u1.glb).
// Aquí solo se anima: la cama baja capa por capa, el carro va al muelle a cambiar de cabezal según el color,
// las luces siguen al tema y la cámara pasa de ver la impresora entera a la vista de la mascota.
import {
  AdditiveBlending, Color, DirectionalLight, DoubleSide, Group, HemisphereLight, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, PerspectiveCamera, Plane, PlaneGeometry, PointLight, Scene, Vector3, WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const CAPAS = 500; // 100 mm a 0,2 mm por capa
const HN = 2.95; // altura de la punta de la boquilla (1 unidad = 100 mm)
const ZG = HN + 0.62; // altura del pórtico
const ZD = -1.75; // fila del muelle de cabezales, al fondo
const DX = [-0.9, -0.3, 0.3, 0.9]; // un lugar en el muelle por cabezal
const REPOSO = { x: 0, z: -1.0 }; // donde espera el carro sin cabezal
const LADO = 0.38; // medio lado del recorrido de la boquilla sobre el cuerpo de la mascota
const LADO_PATAS = 0.22; // y sobre las dos patitas
// Medidas de la mascota (como en snapmaker-u1.sculta): patas hasta 0,24 y cuerpo de 0,76 desde 0,22
const PATAS = { alto: 0.24, x: 0.16, ancho: 0.13, fondo: 0.14 };
const CUERPO = { desde: 0.22, lado: 0.76 };
const BAJADA = 0.6; // al terminar, la cama baja un poco para mostrar la pieza

// Colores del logo, en su versión clara y oscura: T0 las caras, T1 la tinta (contorno y ">_"),
// T2 las líneas finas (circuito y capas). T3 queda en el muelle con el azul del texto "3Dprint".
// La mascota usa siempre la versión oscura, con el cian del logo como tinta.
const PALETAS = {
  claro: ['#fbfcfd', '#142c46', '#1d3a5c', '#2467ad'],
  oscuro: ['#1a1c1f', '#36bdeb', '#2b8db4', '#8a929c'],
};
// Qué cabezal imprime a cada altura (estilizado): caras, contorno y líneas se turnan; al final, el circuito.
// La animación dura unos 10 s: tres colores, dos cambios de cabezal
const TURNOS = [[0, 0], [0.34, 1], [0.68, 2]];
const RAPIDEZ = 0.6; // acorta cada cambio de cabezal
// Materiales del cuerpo de la impresora que se desvanecen cuando la cámara entra a ver la pieza
const DESVANECE = ['carcasa', 'interior', 'aro', 'tornillo', 'marco', 'vidrio', 'tirador', 'logo', 'pantalla', 'led'];
const herramientaEn = (h) => { let t = 0; for (const [desde, i] of TURNOS) if (h >= desde) t = i; return t; };

const suave = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mezcla = (a, b, t) => a + (b - a) * t;
const leeColor = (v, porDefecto) => new Color(getComputedStyle(document.documentElement).getPropertyValue(v).trim() || porDefecto);

// Punto del contorno de la capa: un cuadrado recorrido a velocidad constante
function contorno(s, l = LADO) {
  const u = ((s % 4) + 4) % 4; const k = u % 1;
  if (u < 1) return [mezcla(-l, l, k), l];
  if (u < 2) return [l, mezcla(l, -l, k)];
  if (u < 3) return [mezcla(l, -l, k), -l];
  return [-l, mezcla(-l, l, k)];
}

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
  const camara = new PerspectiveCamera(30, 1, 0.1, 80);

  // Luces: cielo suave, una principal, la barra LED del techo, un contraluz de acento que gira y el brillo de la boquilla
  const cielo = new HemisphereLight(0xffffff, 0x8899aa, 1.2);
  const sol = new DirectionalLight(0xffffff, 2.2);
  sol.position.set(6, 11, 8);
  const techo = new PointLight(0xffffff, 18, 0, 2);
  techo.position.set(0, 5.6, 0.6);
  const contraluz = new PointLight(0xffffff, 0, 0, 2);
  const brillo = new PointLight(0xffffff, 0, 1.4, 2);
  escena.add(cielo, sol, techo, contraluz, brillo);

  // Colores de los cuatro filamentos: los pone tema() según la versión clara u oscura del logo
  const colores = PALETAS.claro.map((c) => new Color(c));
  let oscuro = false;
  const corte = new Plane(new Vector3(0, -1, 0), 100); // solo se ve lo que ya está por debajo de la boquilla
  const matCubo = (i, extra = {}) => new MeshStandardMaterial({ color: colores[i], roughness: 0.55, metalness: 0.02, clippingPlanes: [corte], ...extra });
  const mats = {
    cuerpo: matCubo(0, { side: DoubleSide }),
    bordes: matCubo(1, { emissive: new Color(0x000000) }),
    terminal: matCubo(1, { emissive: new Color(0x000000) }),
    cursor: matCubo(1, { emissive: new Color(0x000000), transparent: true }),
    lineas: matCubo(2, { emissive: new Color(0x000000) }),
    pistas: matCubo(2, { emissive: new Color(0x000000) }),
  };
  // La capa que se está imprimiendo, del color del cabezal montado: las dos patitas o el cuerpo
  const matTapa = new MeshStandardMaterial({ roughness: 0.4, emissive: new Color(0x000000) });
  const plano = (an, fo, x = 0) => { const m = new Mesh(new PlaneGeometry(an, fo), matTapa); m.rotation.x = -Math.PI / 2; m.position.x = x; return m; };
  const tapaCuerpo = plano(CUERPO.lado - 0.01, CUERPO.lado - 0.01);
  const tapaPatas = [plano(PATAS.ancho - 0.01, PATAS.fondo - 0.01, -PATAS.x), plano(PATAS.ancho - 0.01, PATAS.fondo - 0.01, PATAS.x)];
  const tapa = new Group();
  tapa.add(tapaCuerpo, ...tapaPatas);
  // Halo bajo la pieza al terminar
  const halo = new Mesh(new PlaneGeometry(2.6, 2.6), new MeshBasicMaterial({ transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false }));
  halo.rotation.x = -Math.PI / 2;

  const mesa = new Group(); // cama y pieza: en una CoreXY solo suben y bajan
  const portico = new Group(); // vigas de carbono, se mueven de adelante hacia atrás
  const carro = new Group(); // corre sobre el pórtico de lado a lado
  const cabezales = [];
  const bandas = [];
  let matLed = null; let matPantalla = null;
  const filamentos = []; // las cuatro bobinas, cada una del color de su cabezal
  const carcasa = []; // cuerpo, puerta y frente: se desvanecen cuando la cámara se acerca a la pieza
  let listo = false;

  const api = { capas: CAPAS, alCambiarCapa: null, alCambiarCabezal: null };
  // El modelo está en /assets/, una carpeta arriba de este archivo una vez construido (/build/).
  // En la vista previa va como texto en base64 (u1.glb.txt), porque ahí no se pueden servir archivos .glb.
  const aqui = import.meta.url;
  const archivo = typeof __MODELO__ === 'string' ? __MODELO__ : 'u1.glb';
  api.cargado = fetch(new URL(`../assets/${archivo}`, aqui).href).then((r) => {
    if (!r.ok) throw new Error(`No se pudo cargar el modelo (${r.status})`);
    if (!archivo.endsWith('.txt')) return r.arrayBuffer();
    return r.text().then((t) => Uint8Array.from(atob(t.trim()), (c) => c.charCodeAt(0)).buffer);
  }).then((datos) => new GLTFLoader().parseAsync(datos, '')).then((gltf) => {
    const modelo = gltf.scene;
    const pieza = (n) => modelo.getObjectByName(n);
    modelo.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material;
      if (m.name === 'vidrio') { m.depthWrite = false; m.side = DoubleSide; m.roughness = 0.05; }
      if (m.name === 'led') { matLed = m; m.emissive = new Color(0xffffff); }
      if (m.name === 'pantalla') { matPantalla = m; m.emissive = new Color(0x000000); }
      if (m.name.startsWith('filamento_')) filamentos[+m.name.slice(10)] = m;
      if (DESVANECE.includes(m.name) && !carcasa.some((c) => c.m === m)) {
        m.transparent = true;
        carcasa.push({ m, base: m.opacity });
      }
    });
    // Cada pieza móvil va a su grupo según el comienzo del nombre (cama*, viga*, carro*, cabezal_*)
    const empieza = (p) => [...modelo.children].filter((o) => o.name.startsWith(p));
    // Cubo: cada parte con el material de su filamento, recortado a la altura de la boquilla
    const cubo = { cubo_cuerpo: 'cuerpo', cubo_bordes: 'bordes', cubo_terminal: 'terminal', cubo_cursor: 'cursor', cubo_lineas: 'lineas', cubo_pistas: 'pistas' };
    for (const [n, m] of Object.entries(cubo)) { const o = pieza(n); o.material = mats[m]; mesa.add(o); }
    mesa.add(...empieza('cama'), halo);
    halo.position.y = 0.002;
    portico.add(...empieza('viga'));
    carro.add(...empieza('carro'));
    // Un cabezal de plantilla y tres copias, cada uno con la banda de su color
    const plantilla = new Group();
    plantilla.add(...empieza('cabezal_'));
    for (let i = 0; i < 4; i++) {
      const c = i === 0 ? plantilla : plantilla.clone();
      const banda = c.getObjectByName('cabezal_banda');
      banda.material = new MeshStandardMaterial({ color: colores[i], roughness: 0.45, emissive: new Color(0x000000) });
      bandas.push(banda.material);
      cabezales.push(c);
    }
    escena.add(modelo, mesa, portico, carro, tapa, ...cabezales);
    listo = true;
    tema();
    encuadra();
    arranca();
  });

  function tema() {
    const acento = leeColor('--acento', '#2467ad');
    const suaveC = leeColor('--suave', '#eef3f8');
    // La mascota es oscura en los dos temas: caras casi negras y tinta cian, como en el logo oscuro
    oscuro = true;
    PALETAS.oscuro.forEach((c, i) => colores[i].set(c));
    mats.cuerpo.color.copy(colores[0]);
    for (const m of [mats.bordes, mats.terminal, mats.cursor]) m.color.copy(colores[1]);
    for (const m of [mats.lineas, mats.pistas]) m.color.copy(colores[2]);
    bandas.forEach((m, i) => m.color.copy(colores[i]));
    filamentos.forEach((m, i) => m && m.color.copy(colores[i]));
    // En la versión oscura el contorno brilla un poco, como el neón del logo
    mats.bordes.emissive.copy(colores[1]).multiplyScalar(oscuro ? 0.35 : 0);
    mats.lineas.emissive.copy(colores[2]).multiplyScalar(oscuro ? 0.2 : 0);
    contraluz.color.copy(acento);
    halo.material.color.copy(acento);
    cielo.groundColor.copy(suaveC);
    if (matPantalla) matPantalla.emissive.copy(acento).multiplyScalar(0.35);
    pinta();
  }

  let ancho = 1; let alto = 1;
  function encuadra() {
    ancho = contenedor.clientWidth || 1; alto = contenedor.clientHeight || 1;
    render.setSize(ancho, alto, false);
    camara.aspect = ancho / alto;
    camara.updateProjectionMatrix();
    pinta();
  }

  // Estado de la impresión
  let progreso = 0; let objetivo = 0; let anim = null;
  let capaMostrada = -1;
  let montado = 0; // cabezal en el carro (-1: ninguno)
  let avisado = -2;
  let cambio = null; // pasos del cambio de cabezal en curso
  const pos = { x: -LADO, z: LADO }; // carro y pórtico
  let recorrido = 0; // dónde va la boquilla en el contorno
  let fin = 0; // 0 a 1 después de la última capa
  let camK = 0;

  // Arma los pasos para dejar el cabezal montado en su lugar y recoger el siguiente
  function planeaCambio(desde, hasta) {
    const pasos = [];
    if (desde >= 0) {
      pasos.push({ x: DX[desde], z: ZD, dur: (0.5) * RAPIDEZ });
      pasos.push({ dur: (0.18) * RAPIDEZ, accion: () => { montado = -1; } });
    }
    if (hasta >= 0) {
      pasos.push({ x: DX[hasta], z: ZD, dur: (desde >= 0 ? 0.42 : 0.55) * RAPIDEZ });
      pasos.push({ dur: (0.18) * RAPIDEZ, accion: () => { montado = hasta; } });
      pasos.push({ imprime: true, dur: (0.45) * RAPIDEZ });
    } else {
      pasos.push({ x: REPOSO.x, z: REPOSO.z, dur: (0.7) * RAPIDEZ });
    }
    return { pasos, i: 0, t: 0, x0: pos.x, z0: pos.z };
  }

  function avanza(dt, tiempo) {
    const h = Math.min(1, Math.max(0, progreso));
    const terminado = h >= 0.999;
    const deseado = terminado ? -1 : herramientaEn(h);
    const lado = h < PATAS.alto ? LADO_PATAS : LADO;
    const punto = contorno(recorrido, lado);

    if (estatico) {
      // Sin movimiento: cada cabezal en su sitio y la pieza en el estado que toca
      montado = deseado; cambio = null; fin = terminado ? 1 : 0;
      if (montado >= 0) { pos.x = punto[0]; pos.z = punto[1]; } else { pos.x = REPOSO.x; pos.z = REPOSO.z; }
    } else {
      fin = Math.min(1, Math.max(0, fin + (terminado ? dt : -dt * 2) / 1.4));
      if (!cambio && deseado !== montado) cambio = planeaCambio(montado, deseado);
      if (cambio) {
        const paso = cambio.pasos[cambio.i];
        cambio.t += dt;
        const f = suave(0, 1, cambio.t / paso.dur);
        if (paso.imprime) { pos.x = mezcla(cambio.x0, punto[0], f); pos.z = mezcla(cambio.z0, punto[1], f); }
        else if (paso.x !== undefined) { pos.x = mezcla(cambio.x0, paso.x, f); pos.z = mezcla(cambio.z0, paso.z, f); }
        if (cambio.t >= paso.dur) {
          paso.accion?.();
          cambio.x0 = pos.x; cambio.z0 = pos.z; cambio.t = 0; cambio.i++;
          if (cambio.i >= cambio.pasos.length) cambio = null;
        }
      } else if (montado >= 0) {
        recorrido += dt * 1.9;
        const p = contorno(recorrido, lado);
        pos.x = p[0]; pos.z = p[1];
      }
    }

    // Cama, corte y capa en curso
    const camaY = HN - h - BAJADA * suave(0, 1, fin);
    mesa.position.y = camaY;
    const imprimiendo = h > 0.001 && !terminado;
    corte.constant = terminado ? 100 : HN;
    tapa.visible = imprimiendo;
    tapa.position.y = HN - 0.003;
    tapaCuerpo.visible = h >= CUERPO.desde;
    tapaPatas.forEach((m) => { m.visible = h < PATAS.alto; });
    const activo = montado >= 0 ? montado : deseado >= 0 ? deseado : 0;
    matTapa.color.copy(colores[0]).lerp(colores[activo], 0.55);
    matTapa.emissive.copy(colores[activo]).multiplyScalar(imprimiendo && montado >= 0 && !cambio ? 0.25 : 0.05);

    // Pórtico, carro y cabezales (los que no están montados esperan en el muelle)
    portico.position.set(0, ZG, pos.z);
    carro.position.set(pos.x, ZG, pos.z);
    cabezales.forEach((c, i) => {
      if (i === montado) c.position.set(pos.x, HN, pos.z);
      else c.position.set(DX[i], HN + 0.05, ZD);
    });
    const trabajando = imprimiendo && montado >= 0 && !cambio;
    brillo.color.copy(colores[activo]);
    brillo.intensity = trabajando ? 1.6 + Math.sin(tiempo * 23) * 0.3 : 0;
    brillo.position.set(pos.x, HN + 0.03, pos.z);
    bandas.forEach((m, i) => m.emissive.copy(colores[i]).multiplyScalar(i === montado ? 0.45 : 0));

    // Al terminar: las pistas brillan, el cursor parpadea y aparece un halo
    const f = suave(0, 1, fin);
    const luz = oscuro ? 1 : 0.15; // el azul marino de la versión clara casi no brilla
    mats.pistas.emissive.copy(oscuro ? colores[1] : colores[2]).multiplyScalar((oscuro ? 0.2 : 0) + 0.9 * f * luz);
    mats.terminal.emissive.copy(colores[1]).multiplyScalar((oscuro ? 0.35 : 0) + 0.35 * f * luz);
    const parpadeo = estatico ? 1 : Math.sin(tiempo * 5.5) > 0 ? 1 : 0;
    mats.cursor.emissive.copy(colores[1]).multiplyScalar((oscuro ? 0.35 : 0) + f * parpadeo * 1.2 * luz);
    // En la versión clara el cursor parpadea apagándose, porque la tinta oscura no brilla
    mats.cursor.opacity = oscuro ? 1 : 1 - 0.85 * f * (1 - parpadeo);
    halo.material.opacity = 0.35 * f;
    if (matLed) matLed.emissiveIntensity = 0.7 + 0.3 * f;

    // Contraluz de acento que gira alrededor de la pieza
    const g = estatico ? 2.2 : tiempo * 0.45;
    contraluz.position.set(Math.sin(g) * 3.2, camaY + 1.6, Math.cos(g) * 3.2 - 0.6);
    contraluz.intensity = 14 + 26 * f;

    // Cámara: de la impresora entera a la mascota, un poco de frente para que se le vea la cara
    const meta = suave(0, 1, 0.78 * h + 0.22 * fin);
    camK = estatico ? meta : camK + (meta - camK) * Math.min(1, dt * 2.5);
    const k = camK;
    const angosto = Math.max(0.62, Math.min(1, camara.aspect));
    const lejos = 17.5 / angosto; const cerca = 3.5 / Math.max(0.8, angosto);
    const dist = Math.exp(mezcla(Math.log(lejos), Math.log(cerca), k));
    const vaiven = estatico ? 0 : Math.sin(tiempo * 0.33) * 0.12 * (1 - 0.6 * k);
    const az = mezcla(0.6, 0.62, k) + vaiven;
    const el = mezcla(0.3, 0.4, k) + (estatico ? 0 : Math.sin(tiempo * 0.21) * 0.02);
    const mira = new Vector3(0, mezcla(3.45, camaY + 0.5, k), mezcla(0, 0, k));
    camara.position.set(mira.x + Math.sin(az) * Math.cos(el) * dist, mira.y + Math.sin(el) * dist, mira.z + Math.cos(az) * Math.cos(el) * dist);
    camara.lookAt(mira);
    // El cuerpo se vuelve casi transparente al acercarse, para ver la pieza a través de la pared
    const opaco = 1 - 0.88 * suave(0.05, 0.6, k);
    for (const { m, base } of carcasa) { m.opacity = base * opaco; m.depthWrite = opaco > 0.99 && m.name !== 'vidrio'; }

    const n = Math.round(h * CAPAS);
    if (n !== capaMostrada) { capaMostrada = n; api.alCambiarCapa?.(n); }
    const visible = terminado ? -1 : montado;
    if (visible !== avisado && (!cambio || terminado)) { avisado = visible; api.alCambiarCabezal?.(visible); }
  }

  let reloj = performance.now();
  let tiempo = 0;
  function pinta() {
    if (!listo) return;
    const ahora = performance.now();
    const dt = Math.min(0.05, (ahora - reloj) / 1000);
    reloj = ahora; tiempo += dt;
    if (anim) {
      const f = Math.min(1, (ahora - anim.inicio) / anim.duracion);
      progreso = anim.desde + (anim.hasta - anim.desde) * (1 - (1 - f) ** 2);
      if (f >= 1) { const alFin = anim.fin; anim = null; alFin?.(); }
    } else {
      progreso += (objetivo - progreso) * Math.min(1, dt * 5);
      if (Math.abs(objetivo - progreso) < 0.0005) progreso = objetivo;
    }
    avanza(dt, tiempo);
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
  function arranca() { if (listo && !pedido && !estatico) { reloj = performance.now(); pedido = requestAnimationFrame(bucle); } }
  new IntersectionObserver(([x]) => { visible = x.isIntersecting; if (visible) arranca(); }).observe(contenedor);
  document.addEventListener('visibilitychange', arranca);
  new ResizeObserver(encuadra).observe(contenedor);

  api.tema = tema;
  api.progreso = (p) => { objetivo = Math.min(1, Math.max(0, p)); if (estatico) { progreso = objetivo; pinta(); } };
  api.animaHasta = (p, ms, alFin) => {
    if (estatico) { api.progreso(p); alFin?.(); return; }
    anim = { desde: progreso, hasta: p, inicio: performance.now(), duracion: ms, fin: () => { objetivo = p; alFin?.(); } };
    arranca();
  };
  return api;
}
