import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CSS3DRenderer, CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
// ================= 1. CONFIGURACIÓN BÁSICA DE LA ESCENA =================
const canvas = document.querySelector('#canvas');
const escena = new THREE.Scene();
escena.background = new THREE.Color(0xdbe7f4);
escena.fog = new THREE.Fog(0xdbe7f4, 420, 950);

const camara = new THREE.PerspectiveCamera(
    50,
    window.innerWidth / window.innerHeight,
    0.1,
    1400
);
camara.position.set(0, 145, 205);

const renderizador = new THREE.WebGLRenderer({ canvas, antialias: true });
renderizador.setSize(window.innerWidth, window.innerHeight);
renderizador.setPixelRatio(window.devicePixelRatio);
renderizador.shadowMap.enabled = true;
renderizador.shadowMap.type = THREE.PCFSoftShadowMap;

// Iluminación ambiental + direccional amplia para ambas mesas
const luzAmbiental = new THREE.AmbientLight(0xffffff, 0.72);
escena.add(luzAmbiental);

const luzDireccional = new THREE.DirectionalLight(0xfff5e4, 1.05);
luzDireccional.position.set(0, 150, 70); // centrada: sombras iguales a izquierda y derecha
luzDireccional.castShadow = true;
luzDireccional.shadow.mapSize.width = 3072;
luzDireccional.shadow.mapSize.height = 3072;
luzDireccional.shadow.camera.left = -235;
luzDireccional.shadow.camera.right = 235;
luzDireccional.shadow.camera.top = 130;
luzDireccional.shadow.camera.bottom = -130;
luzDireccional.shadow.bias = -0.0005;
escena.add(luzDireccional);

const control = new OrbitControls(camara, renderizador.domElement);
control.enableDamping = true;
control.dampingFactor = 0.05;
control.maxPolarAngle = Math.PI / 2 - 0.04;
control.target.set(0, 26, 0);

// ================= 1.5. PISO REAL DE LABORATORIO (PORCELANATO PULIDO CON BRILLO) =================
function crearTexturasPisoReal() {
    const T = 1024;
    const c = document.createElement('canvas');
    c.width = T; c.height = T;
    const ctx = c.getContext('2d');
    const r = document.createElement('canvas');   // mapa de rugosidad: losetas pulidas, juntas mate
    r.width = T; r.height = T;
    const rctx = r.getContext('2d');
    rctx.fillStyle = 'rgb(205,205,205)';
    rctx.fillRect(0, 0, T, T);

    const tonos = ['#b9c1cc', '#b0b9c5', '#b5bdc9', '#bcc4cf'];
    const L = T / 2;
    for (let f = 0; f < 2; f++) {
        for (let col = 0; col < 2; col++) {
            const x0 = col * L, y0 = f * L;
            ctx.fillStyle = tonos[f * 2 + col];
            ctx.fillRect(x0, y0, L, L);
            // reflejo diagonal suave de porcelanato pulido
            const g = ctx.createLinearGradient(x0, y0, x0 + L, y0 + L);
            g.addColorStop(0, 'rgba(255,255,255,0.14)');
            g.addColorStop(0.5, 'rgba(255,255,255,0)');
            g.addColorStop(1, 'rgba(60,75,95,0.10)');
            ctx.fillStyle = g;
            ctx.fillRect(x0, y0, L, L);
            // vetas de mármol
            for (let v = 0; v < 9; v++) {
                ctx.strokeStyle = `rgba(110,124,142,${0.05 + Math.random() * 0.08})`;
                ctx.lineWidth = 0.8 + Math.random() * 2;
                ctx.beginPath();
                let x = x0 + Math.random() * L, y = y0 + Math.random() * L;
                ctx.moveTo(x, y);
                for (let k = 0; k < 4; k++) {
                    x += (Math.random() - 0.3) * 120; y += (Math.random() - 0.3) * 120;
                    ctx.quadraticCurveTo(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60, x, y);
                }
                ctx.stroke();
            }
            // pulido: la loseta es lisa (rugosidad baja)
            rctx.fillStyle = `rgb(${58 + Math.floor(Math.random() * 22)},${58},${58})`;
            rctx.fillRect(x0 + 5, y0 + 5, L - 10, L - 10);
        }
    }
    for (let i = 0; i < 9000; i++) {
        const a = Math.random() * 0.07;
        ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${a})` : `rgba(60,70,85,${a})`;
        ctx.fillRect(Math.random() * T, Math.random() * T, 2, 2);
    }
    // juntas / boquillas
    ctx.strokeStyle = '#8f9aa8';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, T - 6, T - 6);
    ctx.beginPath();
    ctx.moveTo(L, 0); ctx.lineTo(L, T);
    ctx.moveTo(0, L); ctx.lineTo(T, L);
    ctx.stroke();

    const preparar = (cv, srgb) => {
        const tex = new THREE.CanvasTexture(cv);
        tex.wrapS = THREE.RepeatWrapping;
        tex.wrapT = THREE.RepeatWrapping;
        tex.repeat.set(14, 14);
        tex.anisotropy = renderizador.capabilities.getMaxAnisotropy();
        if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
        return tex;
    };
    return { color: preparar(c, true), rugosidad: preparar(r, false) };
}

// Entorno de reflejos SOLO para el piso (no altera la iluminación de lo demás)
const generadorPMREM = new THREE.PMREMGenerator(renderizador);
const entornoPiso = generadorPMREM.fromScene(new RoomEnvironment(), 0.04).texture;
const texturasPiso = crearTexturasPisoReal();

const pisoReal = new THREE.Mesh(
    new THREE.PlaneGeometry(700, 700),
    new THREE.MeshStandardMaterial({
        map: texturasPiso.color,
        roughnessMap: texturasPiso.rugosidad,
        roughness: 1,
        metalness: 0.2,
        envMap: entornoPiso,
        envMapIntensity: 0.32
    })
);
pisoReal.rotation.x = -Math.PI / 2;
pisoReal.position.y = 0;
pisoReal.receiveShadow = true;
escena.add(pisoReal);

// ================= 1.6. MESAS DE EXHIBICIÓN IDÉNTICAS =================
const ANCHO_MESA = 100;
const PROF_MESA = 88;
const ALTO_MESA = 28;
// Tres mesas idénticas, centradas en X = 0 (Mesa 2 al centro)
const SEPARACION_MESAS = 130;
const POS_MESA_1_X = -SEPARACION_MESAS;
const POS_MESA_2_X = 0;
const POS_MESA_3_X = SEPARACION_MESAS;

// Plataforma de exhibición simétrica: mismo margen a la izquierda y a la derecha
const MARGEN_PLATAFORMA = 30;
const ANCHO_PLATAFORMA = 2 * SEPARACION_MESAS + ANCHO_MESA + 2 * MARGEN_PLATAFORMA;
const FONDO_PLATAFORMA = PROF_MESA + 2 * MARGEN_PLATAFORMA;
const bordePlataforma = new THREE.Mesh(
    new THREE.BoxGeometry(ANCHO_PLATAFORMA + 4, 0.2, FONDO_PLATAFORMA + 4),
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.35, roughness: 0.4 })
);
bordePlataforma.position.set(0, 0.1, 0);
bordePlataforma.receiveShadow = true;
escena.add(bordePlataforma);
const plataforma = new THREE.Mesh(
    new THREE.BoxGeometry(ANCHO_PLATAFORMA, 0.3, FONDO_PLATAFORMA),
    new THREE.MeshStandardMaterial({ color: 0xaeb9c6, roughness: 0.55, metalness: 0.1 })
);
plataforma.position.set(0, 0.15, 0);
plataforma.receiveShadow = true;
escena.add(plataforma);

// Escala los UV de una caja para que la textura mida lo mismo en todas sus caras (sin estirarse)
function ajustarUVsMundo(geometria, tam) {
    if (geometria.userData.uvMundo) return geometria;
    const { width: w, height: h, depth: d } = geometria.parameters;
    const caras = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]; // +x, -x, +y, -y, +z, -z
    const uv = geometria.attributes.uv;
    caras.forEach(([cu, cv], i) => {
        for (let k = 0; k < 4; k++) {
            const idx = i * 4 + k;
            uv.setXY(idx, (uv.getX(idx) * cu) / tam, (uv.getY(idx) * cv) / tam);
        }
    });
    uv.needsUpdate = true;
    geometria.userData.uvMundo = true;
    return geometria;
}

function crearTexturaMadera() {
    const T = 1024;
    const c = document.createElement('canvas');
    c.width = T; c.height = T;
    const ctx = c.getContext('2d');
    const tablones = 8;
    const alto = T / tablones;
    for (let t = 0; t < tablones; t++) {
        const y0 = t * alto;
        const k = 0.88 + Math.random() * 0.24;
        ctx.fillStyle = `rgb(${Math.round(201 * k)},${Math.round(160 * k)},${Math.round(112 * k)})`;
        ctx.fillRect(0, y0, T, alto);
        // vetas onduladas
        for (let v = 0; v < 28; v++) {
            const y = y0 + Math.random() * alto;
            ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(110,70,34,0.24)' : 'rgba(250,225,180,0.16)';
            ctx.lineWidth = 0.6 + Math.random() * 1.8;
            const fase = Math.random() * 6, amp = 1 + Math.random() * 4;
            ctx.beginPath();
            ctx.moveTo(0, y);
            for (let x = 0; x <= T; x += 32) ctx.lineTo(x, y + Math.sin(x / 90 + fase) * amp);
            ctx.stroke();
        }
        // nudo ocasional
        if (Math.random() > 0.45) {
            const nx = 80 + Math.random() * 860, ny = y0 + alto / 2;
            for (let q = 4; q > 0; q--) {
                ctx.strokeStyle = `rgba(90,55,25,${0.12 + q * 0.05})`;
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.ellipse(nx, ny, 10 + q * 7, 5 + q * 3, 0, 0, Math.PI * 2);
                ctx.stroke();
            }
            ctx.fillStyle = 'rgba(80,48,22,0.5)';
            ctx.beginPath();
            ctx.ellipse(nx, ny, 8, 4, 0, 0, Math.PI * 2);
            ctx.fill();
        }
        // junta entre tablones
        ctx.fillStyle = 'rgba(60,36,16,0.55)';
        ctx.fillRect(0, y0, T, 3);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = renderizador.capabilities.getMaxAnisotropy();
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

function crearPlacaTexto(texto, subtexto) {
    const c = document.createElement('canvas');
    c.width = 768;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 768, 128);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 760, 120);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(texto, 384, 56);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '600 22px Segoe UI, sans-serif';
    ctx.fillText(subtexto, 384, 96);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}

const texMaderaMesa = crearTexturaMadera();
const matMaderaMesa = new THREE.MeshStandardMaterial({
    map: texMaderaMesa,
    bumpMap: texMaderaMesa,
    bumpScale: 0.8,
    roughness: 0.5,
    metalness: 0.04
});
const matAceroMesa = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.75 });
const matBordeAluminio = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 });

function crearMesaLaboratorio(xPos, titulo, subtitulo) {
    const mesa = new THREE.Group();
    mesa.position.set(xPos, 0, 0);

    // Cubierta principal de madera
    const cubierta = new THREE.Mesh(
        ajustarUVsMundo(new THREE.BoxGeometry(ANCHO_MESA, 2.4, PROF_MESA), 50),
        matMaderaMesa
    );
    cubierta.position.y = ALTO_MESA - 1.2;
    cubierta.castShadow = true;
    cubierta.receiveShadow = true;
    mesa.add(cubierta);

    // Marco metálico perimetral
    const marco = new THREE.Mesh(
        new THREE.BoxGeometry(ANCHO_MESA + 1.2, 1.4, PROF_MESA + 1.2),
        matBordeAluminio
    );
    marco.position.y = ALTO_MESA - 1.7;
    marco.castShadow = true;
    mesa.add(marco);

    // 4 patas robustas con zapatas
    const offsetX = ANCHO_MESA / 2 - 5;
    const offsetZ = PROF_MESA / 2 - 5;
    [
        [-offsetX, -offsetZ],
        [offsetX, -offsetZ],
        [-offsetX, offsetZ],
        [offsetX, offsetZ]
    ].forEach(([px, pz]) => {
        const pata = new THREE.Mesh(
            new THREE.BoxGeometry(3.2, ALTO_MESA - 2.4, 3.2),
            matAceroMesa
        );
        pata.position.set(px, (ALTO_MESA - 2.4) / 2, pz);
        pata.castShadow = true;
        pata.receiveShadow = true;
        mesa.add(pata);

        const zapata = new THREE.Mesh(
            new THREE.CylinderGeometry(2.3, 2.5, 0.8, 16),
            matBordeAluminio
        );
        zapata.position.set(px, 0.4, pz);
        mesa.add(zapata);
    });

    // Travesaños inferiores de refuerzo
    const barraFrontal = new THREE.Mesh(new THREE.BoxGeometry(ANCHO_MESA - 10, 1.6, 1.6), matAceroMesa);
    barraFrontal.position.set(0, 7, offsetZ);
    mesa.add(barraFrontal);

    const barraTrasera = barraFrontal.clone();
    barraTrasera.position.z = -offsetZ;
    mesa.add(barraTrasera);

    const barraIzq = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, PROF_MESA - 10), matAceroMesa);
    barraIzq.position.set(-offsetX, 7, 0);
    mesa.add(barraIzq);

    const barraDer = barraIzq.clone();
    barraDer.position.x = offsetX;
    mesa.add(barraDer);

    // Placa frontal identificadora
    const placa = new THREE.Mesh(
        new THREE.BoxGeometry(50, 8.5, 0.8),
        new THREE.MeshStandardMaterial({ map: crearPlacaTexto(titulo, subtitulo), roughness: 0.3 })
    );
    placa.position.set(0, ALTO_MESA - 6.5, PROF_MESA / 2 + 0.8);
    mesa.add(placa);

    // Luz focal sobre cada mesa (Iluminación mixta)
    const foco = new THREE.SpotLight(0xffffff, 2300, 160, Math.PI / 3.2, 0.5, 1.6);
    foco.position.set(0, ALTO_MESA + 72, 10);
    foco.name = 'focoRelleno';
    const objetivo = new THREE.Object3D();
    objetivo.position.set(0, ALTO_MESA, 0);
    mesa.add(objetivo);
    foco.target = objetivo;
    mesa.add(foco);

    escena.add(mesa);
    return mesa;
}

const mesa1 = crearMesaLaboratorio(POS_MESA_1_X, 'ESTACIÓN 1: CIUDAD CUTEBOT', 'Recorrido Sigue-Líneas en Tiempo Real');
const mesa2 = crearMesaLaboratorio(POS_MESA_2_X, 'ESTACIÓN 2: ANATOMÍA CUTEBOT', 'Desarme Interactivo y Tarjeta micro:bit');
const mesa3 = crearMesaLaboratorio(POS_MESA_3_X, 'ESTACIÓN 3: ESTILO CUTEBOT', 'Garaje, Faros RGB y Matriz micro:bit');

// Lámpara de galería sobre cada mesa: luz suave desde arriba que proyecta sombras
function agregarLuzDeMesa(mesa) {
    const matMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
    const matLuz = new THREE.MeshStandardMaterial({ color: 0xfff4dc, emissive: 0xffe2a8, emissiveIntensity: 2.0, roughness: 0.4 });
    const Y = 92;              // por encima del techo del garaje
    const xPoste = -ANCHO_MESA / 2 - 6;
    const xLampara = 12;

    const base = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.8, 0.8, 20), matMetal);
    base.position.set(xPoste, 0.4, 0);
    const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, Y, 12), matMetal);
    poste.position.set(xPoste, Y / 2, 0);
    const brazo = new THREE.Mesh(new THREE.BoxGeometry(xLampara - xPoste, 1.2, 1.2), matMetal);
    brazo.position.set((xPoste + xLampara) / 2, Y, 0);
    const pantalla = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 6.5, 4, 28), matMetal);
    pantalla.position.set(xLampara, Y - 3, 0);
    const foco = new THREE.Mesh(new THREE.CircleGeometry(5.9, 28), matLuz);
    foco.rotation.x = Math.PI / 2;
    foco.position.set(xLampara, Y - 5.05, 0);
    [base, poste, brazo, pantalla, foco].forEach((m) => mesa.add(m));

    const luz = new THREE.SpotLight(0xfff0d8, 1.3, 0, 0.7, 0.9, 0);   // sin atenuación: luz pareja
    luz.position.set(xLampara, Y - 5.5, 0);
    luz.castShadow = true;
    luz.shadow.mapSize.set(1024, 1024);
    luz.shadow.camera.near = 30;
    luz.shadow.camera.far = 170;
    luz.shadow.bias = -0.0006;
    luz.shadow.normalBias = 0.3;
    const objetivo = new THREE.Object3D();
    objetivo.position.set(0, ALTO_MESA, 0);
    mesa.add(objetivo);
    luz.target = objetivo;
    luz.name = 'luzLampara';
    mesa.add(luz);
}
[mesa1, mesa2, mesa3].forEach(agregarLuzDeMesa);

// Mesas 1 y 2: la lámpara es la luz principal, ilumina fuerte la cubierta y marca las sombras
[mesa1, mesa2].forEach((mesa) => {
    mesa.getObjectByName('focoRelleno').intensity = 700; // menos luz sin sombra = sombras más visibles
    const luz = mesa.getObjectByName('luzLampara');
    luz.intensity = 3.4;            // fuerza de la luz de la lámpara
    luz.position.z = -22;           // un poco atrás: las sombras caen hacia el frente
    luz.angle = 0.8;
    luz.penumbra = 0.6;
    luz.shadow.mapSize.set(2048, 2048);
    luz.shadow.camera.near = 10;    // incluye los objetos que flotan alto
    luz.shadow.camera.updateProjectionMatrix();
    luz.shadow.bias = -0.0004;
    luz.shadow.normalBias = 0.15;
});

// ================= 2. CIUDAD AMPLIA (TU CÓDIGO ORIGINAL INTACTO SOBRE MESA 1) =================
const X_EXT = 36;
const Z_EXT = 30;
const X_IZQ = -12;
const X_GLO = 14;
const Z_MED = 0;
const RADIO_GLO = 6.5;
const ANCHO_CALLE = 6.4;
const ALTURA_ROBOT = 0.10;

function crearTexturaPasto(repX, repY) {
    const T = 512;
    const c = document.createElement('canvas');
    c.width = T; c.height = T;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5f9f4f';
    ctx.fillRect(0, 0, T, T);
    // manchones de tono (pasto más claro / más oscuro)
    for (let i = 0; i < 70; i++) {
        const x = Math.random() * T, y = Math.random() * T, rad = 30 + Math.random() * 70;
        const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
        const claro = Math.random() > 0.5;
        g.addColorStop(0, claro ? 'rgba(135,205,100,0.16)' : 'rgba(35,90,35,0.18)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // briznas de pasto
    const verdes = ['#4a8a3e', '#58a548', '#6bb857', '#7cc765', '#3d7a34', '#8bd06e'];
    for (let i = 0; i < 9500; i++) {
        const x = Math.random() * T, y = Math.random() * T;
        const largo = 5 + Math.random() * 9;
        const ang = -Math.PI / 2 + (Math.random() - 0.5) * 0.95;
        ctx.strokeStyle = verdes[(Math.random() * verdes.length) | 0];
        ctx.lineWidth = 1 + Math.random() * 1.2;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * largo, y + Math.sin(ang) * largo);
        ctx.stroke();
    }
    // florecitas muy discretas
    for (let i = 0; i < 40; i++) {
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(255,224,90,0.5)';
        ctx.beginPath();
        ctx.arc(Math.random() * T, Math.random() * T, 1.2, 0, Math.PI * 2);
        ctx.fill();
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repX, repY);
    tex.anisotropy = renderizador.capabilities.getMaxAnisotropy();
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}
const texPastoSuelo = crearTexturaPasto(92 / 24, 80 / 24);
const texPastoChico = crearTexturaPasto(0.25, 0.25);  // mismo tamaño de brizna en los jardincitos
const matPastoSuelo = new THREE.MeshStandardMaterial({ map: texPastoSuelo, bumpMap: texPastoSuelo, bumpScale: 0.6, roughness: 0.95 });
const matPastoChico = new THREE.MeshStandardMaterial({ map: texPastoChico, bumpMap: texPastoChico, bumpScale: 0.6, roughness: 0.95 });

function crearCiudad() {
    const ciudad = new THREE.Group();
    const suelo = new THREE.Mesh(
        new THREE.PlaneGeometry(92, 80),
        matPastoSuelo
    );
    suelo.rotation.x = -Math.PI / 2;
    suelo.receiveShadow = true;
    ciudad.add(suelo);

    const matCalleGrisClaro = new THREE.MeshStandardMaterial({ color: 0xc8cdd4, roughness: 0.85 });
    const matBordeBanqueta = new THREE.MeshStandardMaterial({ color: 0xe2e6eb, roughness: 0.8 });
    const largoX = X_EXT * 2 + ANCHO_CALLE;
    const largoZ = Z_EXT * 2 + ANCHO_CALLE;

    [-Z_EXT, Z_MED, Z_EXT].forEach((z) => {
        const calleH = new THREE.Mesh(new THREE.BoxGeometry(largoX, 0.05, ANCHO_CALLE), matCalleGrisClaro);
        calleH.position.set(0, 0.025, z);
        calleH.receiveShadow = true;
        ciudad.add(calleH);
    });

    [-X_EXT, X_IZQ, X_GLO, X_EXT].forEach((x) => {
        const calleV = new THREE.Mesh(new THREE.BoxGeometry(ANCHO_CALLE, 0.05, largoZ), matCalleGrisClaro);
        calleV.position.set(x, 0.025, 0);
        calleV.receiveShadow = true;
        ciudad.add(calleV);
    });

    const asfaltoGlorieta = new THREE.Mesh(
        new THREE.CylinderGeometry(RADIO_GLO + ANCHO_CALLE / 2, RADIO_GLO + ANCHO_CALLE / 2, 0.055, 40),
        matCalleGrisClaro
    );
    asfaltoGlorieta.position.set(X_GLO, 0.028, Z_MED);
    asfaltoGlorieta.receiveShadow = true;
    ciudad.add(asfaltoGlorieta);

    const islaGlorietaBorde = new THREE.Mesh(
        new THREE.CylinderGeometry(RADIO_GLO - ANCHO_CALLE / 2 + 0.4, RADIO_GLO - ANCHO_CALLE / 2 + 0.4, 0.24, 32),
        matBordeBanqueta
    );
    islaGlorietaBorde.position.set(X_GLO, 0.12, Z_MED);
    islaGlorietaBorde.receiveShadow = true;
    ciudad.add(islaGlorietaBorde);

    const islaGlorietaPasto = new THREE.Mesh(
        new THREE.CylinderGeometry(RADIO_GLO - ANCHO_CALLE / 2 - 0.1, RADIO_GLO - ANCHO_CALLE / 2 - 0.1, 0.26, 32),
        matPastoChico
    );
    islaGlorietaPasto.position.set(X_GLO, 0.13, Z_MED);
    islaGlorietaPasto.receiveShadow = true;
    ciudad.add(islaGlorietaPasto);

    const matCebra = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
    const crearCebra = (x, z, rotY) => {
        const grupo = new THREE.Group();
        for (let i = -2.2; i <= 2.2; i += 0.88) {
            const franja = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.015, 1.8), matCebra);
            franja.position.set(i, 0.055, 0);
            grupo.add(franja);
        }
        grupo.position.set(x, 0, z);
        grupo.rotation.y = rotY;
        ciudad.add(grupo);
    };
    crearCebra(X_IZQ, -4.6, 0);
    crearCebra(X_IZQ, 4.6, 0);
    crearCebra(X_IZQ - 4.6, 0, Math.PI / 2);
    crearCebra(X_IZQ + 4.6, 0, Math.PI / 2);
    crearCebra(X_GLO, -11.2, 0);
    crearCebra(X_GLO, 11.2, 0);

    const crearArbol = (x, z, escala = 1) => {
        const arbol = new THREE.Group();
        const tronco = new THREE.Mesh(
            new THREE.CylinderGeometry(0.22 * escala, 0.3 * escala, 1.5 * escala, 8),
            new THREE.MeshStandardMaterial({ color: 0x6b4423 })
        );
        tronco.position.y = 0.75 * escala;
        tronco.castShadow = true;
        arbol.add(tronco);
        const copa = new THREE.Mesh(
            new THREE.DodecahedronGeometry(1.25 * escala, 0),
            new THREE.MeshStandardMaterial({ color: 0x2f853a, roughness: 0.85 })
        );
        copa.position.y = 2.2 * escala;
        copa.castShadow = true;
        arbol.add(copa);
        arbol.position.set(x, 0.22, z);
        return arbol;
    };

    const crearEdificio = (x, z, ancho, alto, prof, colorHex) => {
        const grupoEd = new THREE.Group();
        const cuerpo = new THREE.Mesh(
            new THREE.BoxGeometry(ancho, alto, prof),
            new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.6 })
        );
        cuerpo.position.y = alto / 2;
        cuerpo.castShadow = true;
        cuerpo.receiveShadow = true;
        grupoEd.add(cuerpo);
        const techo = new THREE.Mesh(
            new THREE.BoxGeometry(ancho * 0.85, 0.35, prof * 0.85),
            new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.7 })
        );
        techo.position.y = alto + 0.17;
        grupoEd.add(techo);
        const matVentana = new THREE.MeshStandardMaterial({
            color: 0xbfe3ff,
            emissive: 0x1e3a5f,
            emissiveIntensity: 0.25,
            roughness: 0.2
        });
        const pisos = Math.floor(alto / 1.7);
        for (let p = 1; p <= pisos; p++) {
            const yV = p * 1.55 - 0.4;
            const vFrente = new THREE.Mesh(new THREE.BoxGeometry(ancho * 0.74, 0.6, prof + 0.08), matVentana);
            vFrente.position.y = yV;
            grupoEd.add(vFrente);
            const vLado = new THREE.Mesh(new THREE.BoxGeometry(ancho + 0.08, 0.6, prof * 0.74), matVentana);
            vLado.position.y = yV;
            grupoEd.add(vLado);
        }
        grupoEd.position.set(x, 0.22, z);
        return grupoEd;
    };

    const crearCasa = (x, z, colorPared, colorTecho) => {
        const casa = new THREE.Group();
        const cuerpo = new THREE.Mesh(
            new THREE.BoxGeometry(4.2, 2.8, 3.6),
            new THREE.MeshStandardMaterial({ color: colorPared, roughness: 0.7 })
        );
        cuerpo.position.y = 1.4;
        cuerpo.castShadow = true;
        cuerpo.receiveShadow = true;
        casa.add(cuerpo);
        const techo = new THREE.Mesh(
            new THREE.ConeGeometry(3.4, 2.0, 4),
            new THREE.MeshStandardMaterial({ color: colorTecho, roughness: 0.6 })
        );
        techo.position.y = 3.8;
        techo.rotation.y = Math.PI / 4;
        techo.castShadow = true;
        casa.add(techo);
        casa.position.set(x, 0.22, z);
        return casa;
    };

    const crearManzana = (x, z, ancho, prof) => {
        const banqueta = new THREE.Mesh(new THREE.BoxGeometry(ancho, 0.22, prof), matBordeBanqueta);
        banqueta.position.set(x, 0.11, z);
        banqueta.receiveShadow = true;
        ciudad.add(banqueta);
        const pasto = new THREE.Mesh(
            new THREE.BoxGeometry(ancho - 1.4, 0.04, prof - 1.4),
            matPastoChico
        );
        pasto.position.set(x, 0.23, z);
        pasto.receiveShadow = true;
        ciudad.add(pasto);
    };

    ciudad.add(crearArbol(X_GLO, Z_MED, 1.3));

    crearManzana(-24, -15, 16.5, 22.5);
    ciudad.add(crearEdificio(-28, -20, 4.8, 8.5, 4.8, 0xd96b52));
    ciudad.add(crearEdificio(-20, -20, 4.5, 6.2, 4.5, 0x4f86c6));
    ciudad.add(crearCasa(-28, -10, 0xf3e5ab, 0xb84a39));
    ciudad.add(crearCasa(-20, -10, 0xe8eef5, 0x3b6998));
    ciudad.add(crearArbol(-24, -15, 1.1));

    crearManzana(-0.25, -16.25, 16.0, 20.0);
    ciudad.add(crearEdificio(-4, -20, 5.2, 10.5, 5.0, 0x52a896));
    ciudad.add(crearEdificio(5, -20, 5.0, 7.8, 4.8, 0xe8b948));
    ciudad.add(crearEdificio(-4, -10, 4.8, 6.5, 4.5, 0x7a68a6));
    ciudad.add(crearArbol(5, -10, 1.2));
    ciudad.add(crearArbol(1, -14, 1.0));

    crearManzana(26.25, -16.25, 12.0, 20.0);
    ciudad.add(crearEdificio(26, -20, 6.5, 9.2, 5.2, 0x4f86c6));
    ciudad.add(crearEdificio(26, -11, 5.8, 6.8, 4.8, 0xd48c46));
    ciudad.add(crearArbol(22, -16, 1.0));

    crearManzana(-24, 15, 16.5, 22.5);
    ciudad.add(crearCasa(-28, 10, 0xf5ebe0, 0xc85a32));
    ciudad.add(crearCasa(-20, 10, 0xe2ece9, 0x2c6e49));
    ciudad.add(crearEdificio(-24, 20, 8.5, 5.5, 4.8, 0xd96b52));
    ciudad.add(crearArbol(-29, 20, 1.1));
    ciudad.add(crearArbol(-18, 19, 1.0));

    crearManzana(-0.25, 16.25, 16.0, 20.0);
    ciudad.add(crearEdificio(-3.5, 19.5, 6.0, 8.0, 5.0, 0x7a68a6));
    ciudad.add(crearEdificio(5.0, 19.5, 5.2, 6.5, 4.8, 0xe8b948));
    const parking = new THREE.Mesh(
        new THREE.BoxGeometry(12, 0.05, 6.5),
        new THREE.MeshStandardMaterial({ color: 0xb0b7c0, roughness: 0.85 })
    );
    parking.position.set(1, 0.25, 10.5);
    parking.receiveShadow = true;
    ciudad.add(parking);

    crearManzana(26.25, 16.25, 12.0, 20.0);
    const estanque = new THREE.Mesh(
        new THREE.CylinderGeometry(4.4, 4.4, 0.06, 28),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.2, metalness: 0.1 })
    );
    estanque.scale.set(1.0, 1, 1.45);
    estanque.position.set(26.2, 0.26, 16.5);
    ciudad.add(estanque);
    ciudad.add(crearArbol(22, 10, 1.2));
    ciudad.add(crearArbol(29.5, 10, 1.1));
    ciudad.add(crearArbol(22, 22.5, 1.1));
    ciudad.add(crearArbol(29.5, 22.5, 1.2));

    for (let x = -42; x <= 42; x += 12) {
        ciudad.add(crearArbol(x, -36.5, 1.15));
        ciudad.add(crearArbol(x, 36.5, 1.15));
    }
    return ciudad;
}

// Contenedor de Mesa 1 montado exactamente encima de la cubierta
const contenidoMesa1 = new THREE.Group();
contenidoMesa1.position.set(0, ALTO_MESA + 0.05, 0);
mesa1.add(contenidoMesa1);
contenidoMesa1.add(crearCiudad());

// ================= SEÑALAMIENTOS 3D DE INTERACCIÓN =================
// Cartel tipo Sprite: siempre mira hacia la cámara y no bloquea los clics.
function crearSenalamientoTocar(titulo, subtitulo, ancho = 38) {
    const lienzo = document.createElement('canvas');
    lienzo.width = 768;
    lienzo.height = 160;
    const ctx = lienzo.getContext('2d');
    const gradiente = ctx.createLinearGradient(0, 0, 768, 160);
    gradiente.addColorStop(0, 'rgba(8, 47, 73, 0.96)');
    gradiente.addColorStop(1, 'rgba(15, 23, 42, 0.96)');
    ctx.fillStyle = gradiente;
    ctx.beginPath();
    ctx.roundRect(8, 8, 752, 144, 28);
    ctx.fill();
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(76, 80, 31, 0, Math.PI * 2);
    ctx.fillStyle = '#0ea5e9';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('↖', 76, 80);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 42px Segoe UI, sans-serif';
    ctx.fillText(titulo, 132, 70);
    ctx.fillStyle = '#bae6fd';
    ctx.font = '600 25px Segoe UI, sans-serif';
    ctx.fillText(subtitulo, 132, 112);
    const textura = new THREE.CanvasTexture(lienzo);
    textura.colorSpace = THREE.SRGBColorSpace;
    const cartel = new THREE.Sprite(new THREE.SpriteMaterial({
        map: textura, transparent: true, depthWrite: false, depthTest: false
    }));
    cartel.scale.set(ancho, ancho * (160 / 768), 1);
    cartel.renderOrder = 20;
    cartel.userData.esSenalamiento = true;
    return cartel;
}

// ================= MODELO EXTERNO ROBOT EXPRESSIVE =================

const loaderRobotExpressive = new GLTFLoader();

let robotExpressive = null;
let mixerRobotExpressive = null;
let accionesRobotExpressive = {};
let animacionActualRobot = 'Wave';

const animacionesRobot = [
    'Dance',
    'ThumbsUp',
    'Jump',
    'Yes',
    'Wave'
];

let indiceAnimacionRobot = 0;

loaderRobotExpressive.load(
    './models/RobotExpressive.glb',

    (gltf) => {
        robotExpressive = gltf.scene;

        // Calcular dimensiones para que el modelo se vea grande
        const caja = new THREE.Box3().setFromObject(robotExpressive);
        const dimensiones = caja.getSize(new THREE.Vector3());

        const alturaDeseada = 30;
        const escala = alturaDeseada / dimensiones.y;

        robotExpressive.scale.setScalar(escala);

        // Centrar el modelo sobre el estacionamiento de la ciudad
        const cajaEscalada = new THREE.Box3().setFromObject(robotExpressive);
        const centro = cajaEscalada.getCenter(new THREE.Vector3());

        robotExpressive.position.set(
            1 - centro.x,
            -cajaEscalada.min.y,
            10.5 - centro.z
        );

        robotExpressive.traverse((objeto) => {
            if (objeto.isMesh) {
                objeto.castShadow = true;
                objeto.receiveShadow = true;
            }
        });

        contenidoMesa1.add(robotExpressive);
        // Señalamiento interactivo de RobotExpressive
 const senalRobotExpressive = crearSenalamientoTocar(
    'TOCA AL ROBOT',
    'Haz clic para cambiar su animación',
    38
);

senalRobotExpressive.position.set(1, 41, 10.5);
contenidoMesa1.add(senalRobotExpressive);

        // Preparar las animaciones del modelo
        mixerRobotExpressive = new THREE.AnimationMixer(robotExpressive);

        gltf.animations.forEach((clip) => {
            accionesRobotExpressive[clip.name] =
                mixerRobotExpressive.clipAction(clip);
        });

        // Iniciar saludando
        reproducirAnimacionRobot('Wave');

        console.log('RobotExpressive cargado correctamente');
    },

    undefined,

    (error) => {
        console.error('No se pudo cargar RobotExpressive:', error);
    }
);

function reproducirAnimacionRobot(nombre) {
    if (!accionesRobotExpressive[nombre]) return;

    if (accionesRobotExpressive[animacionActualRobot]) {
        accionesRobotExpressive[animacionActualRobot].fadeOut(0.25);
    }

    const accion = accionesRobotExpressive[nombre];

    accion.reset();
    accion.fadeIn(0.25);
    accion.play();

    animacionActualRobot = nombre;
}

// ================= 2.5. RUTA SIGUE-LÍNEAS (TU CÓDIGO ORIGINAL) =================
function crearRutaCiudad(y) {
    const ruta = new THREE.CurvePath();
    const r = 3.2;
    const agregarTramoConEsquinas = (puntos, esCerrado = false) => {
        const n = puntos.length;
        for (let i = 0; i < n - 1; i++) {
            const p0 = puntos[i];
            const p1 = puntos[i + 1];
            const dir = p1.clone().sub(p0).normalize();
            const inicio = i === 0 && !esCerrado ? p0 : p0.clone().addScaledVector(dir, r);
            const fin = i === n - 2 && !esCerrado ? p1 : p1.clone().addScaledVector(dir, -r);
            ruta.add(new THREE.LineCurve3(inicio, fin));
            if (i < n - 2) {
                const p2 = puntos[i + 2];
                const dirSig = p2.clone().sub(p1).normalize();
                const inicioSig = p1.clone().addScaledVector(dirSig, r);
                ruta.add(new THREE.QuadraticBezierCurve3(fin, p1, inicioSig));
            }
        }
    };
    const puntosPrincipales = [
        new THREE.Vector3(X_GLO - RADIO_GLO, y, Z_MED),
        new THREE.Vector3(X_IZQ, y, Z_MED),
        new THREE.Vector3(X_IZQ, y, Z_EXT),
        new THREE.Vector3(-X_EXT, y, Z_EXT),
        new THREE.Vector3(-X_EXT, y, -Z_EXT),
        new THREE.Vector3(X_EXT, y, -Z_EXT),
        new THREE.Vector3(X_EXT, y, Z_EXT),
        new THREE.Vector3(X_GLO, y, Z_EXT),
        new THREE.Vector3(X_GLO, y, Z_MED + RADIO_GLO)
    ];
    agregarTramoConEsquinas(puntosPrincipales, false);
    const puntosGlorieta = [];
    const pasos = 24;
    for (let i = 0; i <= pasos; i++) {
        const angulo = Math.PI / 2 - (i / pasos) * (Math.PI * 1.5);
        puntosGlorieta.push(
            new THREE.Vector3(
                X_GLO + Math.cos(angulo) * RADIO_GLO,
                y,
                Z_MED + Math.sin(angulo) * RADIO_GLO
            )
        );
    }
    ruta.add(new THREE.CatmullRomCurve3(puntosGlorieta));
    return ruta;
}

const curvaPista = crearRutaCiudad(0);
const geometriaLinea = new THREE.TubeGeometry(curvaPista, 900, 1.05, 8, true);
const materialLinea = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.75 });
const lineaNegra = new THREE.Mesh(geometriaLinea, materialLinea);
lineaNegra.scale.y = 0.025;
lineaNegra.position.y = 0.085;
lineaNegra.receiveShadow = true;
contenidoMesa1.add(lineaNegra);

// ================= 3. FUNCIÓN REUTILIZABLE DEL CUTEBOT DETALLADO (TU CÓDIGO INTACTO) =================
function crearCutebotDetallado(incluirSpotFaros = true) {
    const cutebot = new THREE.Group();
    const matBlancoPCB = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, side: THREE.DoubleSide });
    const matAzulCutebot = new THREE.MeshStandardMaterial({ color: 0x1ea7e1, roughness: 0.4, side: THREE.DoubleSide });
    const matNegroPCB = new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.45, metalness: 0.15 });
    const matNegroMate = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.85 });
    const matBlanco = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const matMetal = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.2 });
    const matGrisOjo = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.6, metalness: 0.3 });
    const matOro = new THREE.MeshStandardMaterial({ color: 0xeab308, metalness: 0.85, roughness: 0.25 });
    const matRojoPin = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
    const matAmarilloPin = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 });
    const matCobrePila = new THREE.MeshStandardMaterial({ color: 0xd97706, metalness: 0.65, roughness: 0.3 });

    function crearSiluetaPlacaBase(escala = 1) {
        const s = new THREE.Shape();
        const e = escala;
        s.moveTo(0.58 * e, 0.60 * e);
        s.bezierCurveTo(0.58 * e, 0.98 * e, 0.28 * e, 1.12 * e, 0, 1.12 * e);
        s.bezierCurveTo(-0.28 * e, 1.12 * e, -0.58 * e, 0.98 * e, -0.58 * e, 0.60 * e);
        s.lineTo(-0.58 * e, 0.26 * e);
        s.quadraticCurveTo(-0.58 * e, 0.20 * e, -0.52 * e, 0.20 * e);
        s.lineTo(-0.46 * e, 0.20 * e);
        s.lineTo(-0.46 * e, -0.56 * e);
        s.lineTo(-0.52 * e, -0.56 * e);
        s.quadraticCurveTo(-0.58 * e, -0.56 * e, -0.58 * e, -0.64 * e);
        s.bezierCurveTo(-0.58 * e, -0.96 * e, -0.28 * e, -1.08 * e, 0, -1.08 * e);
        s.bezierCurveTo(0.28 * e, -1.08 * e, 0.58 * e, -0.96 * e, 0.58 * e, -0.64 * e);
        s.quadraticCurveTo(0.58 * e, -0.56 * e, 0.52 * e, -0.56 * e);
        s.lineTo(0.46 * e, -0.56 * e);
        s.lineTo(0.46 * e, 0.20 * e);
        s.lineTo(0.52 * e, 0.20 * e);
        s.quadraticCurveTo(0.58 * e, 0.20 * e, 0.58 * e, 0.26 * e);
        s.closePath();
        return s;
    }

    const siluetaBase = crearSiluetaPlacaBase(1.0);
    const geoPlacaBase = new THREE.ExtrudeGeometry(siluetaBase, {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.008,
        bevelSize: 0.008,
        bevelSegments: 2
    });
    const placaBase = new THREE.Mesh(geoPlacaBase, matBlancoPCB);
    placaBase.rotation.x = Math.PI / 2;
    placaBase.position.y = 0.39;
    placaBase.castShadow = true;
    placaBase.receiveShadow = true;
    cutebot.add(placaBase);

    const geoBordeAzul = new THREE.ShapeGeometry(crearSiluetaPlacaBase(0.95));
    const geoCentroBlanco = new THREE.ShapeGeometry(crearSiluetaPlacaBase(0.84));
    [
        { yAzul: 0.399, yBlanco: 0.400 },
        { yAzul: 0.301, yBlanco: 0.300 }
    ].forEach(({ yAzul, yBlanco }) => {
        const capaAzul = new THREE.Mesh(geoBordeAzul, matAzulCutebot);
        capaAzul.rotation.x = Math.PI / 2;
        capaAzul.position.y = yAzul;
        cutebot.add(capaAzul);
        const capaBlanca = new THREE.Mesh(geoCentroBlanco, matBlancoPCB);
        capaBlanca.rotation.x = Math.PI / 2;
        capaBlanca.position.y = yBlanco;
        cutebot.add(capaBlanca);
    });

    [[-0.42, 0.62], [0.42, 0.62], [-0.42, -0.72], [0.42, -0.72]].forEach(([x, z]) => {
        const tornillo = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 12), matOro);
        tornillo.position.set(x, 0.405, z);
        cutebot.add(tornillo);
    });

    const llantas = [];
    function crearLlanta(ladoX) {
        const grupoLlanta = new THREE.Group();
        const neumatico = new THREE.Mesh(
            new THREE.CylinderGeometry(0.35, 0.35, 0.16, 28),
            new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })
        );
        neumatico.rotation.z = Math.PI / 2;
        neumatico.castShadow = true;
        grupoLlanta.add(neumatico);
        for (let i = 0; i < 16; i++) {
            const angulo = (i / 16) * Math.PI * 2;
            const taco = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.03, 0.05), matNegroMate);
            taco.position.set(0, Math.cos(angulo) * 0.35, Math.sin(angulo) * 0.35);
            taco.rotation.x = -angulo;
            grupoLlanta.add(taco);
        }
        const rin = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.17, 24), matBlanco);
        rin.rotation.z = Math.PI / 2;
        grupoLlanta.add(rin);
        for (let i = 0; i < 5; i++) {
            const rayo = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.38, 0.04), matBlanco);
            rayo.rotation.x = (i / 5) * Math.PI;
            grupoLlanta.add(rayo);
        }
        const eje = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.20, 12), matNegroMate);
        eje.rotation.z = Math.PI / 2;
        grupoLlanta.add(eje);
        grupoLlanta.position.set(ladoX, 0.35, -0.18);
        cutebot.add(grupoLlanta);
        llantas.push(grupoLlanta);
    }
    crearLlanta(-0.62);
    crearLlanta(0.62);

    const soporteLoca = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.14, 16), matNegroMate);
    soporteLoca.position.set(0, 0.23, 0.85);
    cutebot.add(soporteLoca);
    const bolaLoca = new THREE.Mesh(new THREE.SphereGeometry(0.11, 18, 18), matMetal);
    bolaLoca.position.set(0, 0.11, 0.85);
    cutebot.add(bolaLoca);

    [-0.12, 0.12].forEach((x) => {
        const sensorLinea = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.10), matNegroMate);
        sensorLinea.position.set(x, 0.27, 0.60);
        cutebot.add(sensorLinea);
    });
    [-0.36, 0.36].forEach((x) => {
        const motor = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.20, 0.40), matAmarilloPin);
        motor.position.set(x, 0.24, -0.18);
        cutebot.add(motor);
    });
    const matLedInferior = new THREE.MeshBasicMaterial({ color: 0x00ffff });
    [-0.22, 0.22].forEach((x) => {
        const ledAbajo = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.02, 0.08), matLedInferior);
        ledAbajo.position.set(x, 0.295, 0.20);
        cutebot.add(ledAbajo);
    });

    const grupoPortapilas = new THREE.Group();
    const basePilas = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.60), matNegroMate);
    basePilas.position.y = 0.02;
    basePilas.castShadow = true;
    grupoPortapilas.add(basePilas);
    [-0.365, 0.365].forEach((x) => {
        const paredLat = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.20, 0.60), matNegroMate);
        paredLat.position.set(x, 0.12, 0);
        paredLat.castShadow = true;
        grupoPortapilas.add(paredLat);
    });
    [-0.285, 0.285].forEach((z) => {
        const paredFront = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.20, 0.03), matNegroMate);
        paredFront.position.set(0, 0.12, z);
        paredFront.castShadow = true;
        grupoPortapilas.add(paredFront);
    });
    [-0.12, 0.12].forEach((x) => {
        const divisor = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.14, 0.54), matNegroMate);
        divisor.position.set(x, 0.09, 0);
        grupoPortapilas.add(divisor);
    });
    [-0.24, 0, 0.24].forEach((x, idx) => {
        const pila = new THREE.Group();
        const cuerpoPila = new THREE.Mesh(
            new THREE.CylinderGeometry(0.085, 0.085, 0.36, 18),
            new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35 })
        );
        cuerpoPila.rotation.x = Math.PI / 2;
        cuerpoPila.position.z = -0.06;
        pila.add(cuerpoPila);
        const bandaCobre = new THREE.Mesh(
            new THREE.CylinderGeometry(0.086, 0.086, 0.14, 18),
            matCobrePila
        );
        bandaCobre.rotation.x = Math.PI / 2;
        bandaCobre.position.z = 0.18;
        pila.add(bandaCobre);
        const poloPos = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.03, 12), matMetal);
        poloPos.rotation.x = Math.PI / 2;
        poloPos.position.z = 0.26;
        pila.add(poloPos);
        const resorte = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.04, 12), matMetal);
        resorte.rotation.x = Math.PI / 2;
        resorte.position.z = -0.25;
        pila.add(resorte);
        if (idx === 1) pila.rotation.y = Math.PI;
        pila.position.set(x, 0.13, 0);
        grupoPortapilas.add(pila);
    });
    grupoPortapilas.position.set(0, 0.40, -0.50);
    cutebot.add(grupoPortapilas);

    const conectorBat = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.12), matBlanco);
    conectorBat.position.set(0.38, 0.45, -0.35);
    cutebot.add(conectorBat);
    const cableRojo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), matRojoPin);
    cableRojo.rotation.z = Math.PI / 2;
    cableRojo.position.set(0.36, 0.46, -0.40);
    cutebot.add(cableRojo);
    const cableNegro = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.14, 8), matNegroMate);
    cableNegro.rotation.z = Math.PI / 2;
    cableNegro.position.set(0.36, 0.46, -0.36);
    cutebot.add(cableNegro);

    function crearBloquePines(posX, posZ, cantidad = 3) {
        const bloque = new THREE.Group();
        const colores = [matAmarilloPin, matRojoPin, matNegroMate];
        colores.forEach((mat, fila) => {
            const base = new THREE.Mesh(new THREE.BoxGeometry(cantidad * 0.055, 0.05, 0.04), mat);
            base.position.set(0, 0.025, fila * 0.042);
            bloque.add(base);
            for (let i = 0; i < cantidad; i++) {
                const pin = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.09, 0.014), matOro);
                pin.position.set((i - (cantidad - 1) / 2) * 0.052, 0.06, fila * 0.042);
                bloque.add(pin);
            }
        });
        bloque.position.set(posX, 0.40, posZ);
        cutebot.add(bloque);
    }
    crearBloquePines(-0.24, -0.92, 2);
    crearBloquePines(0.24, -0.92, 2);

    const puertoTraseroBlanco = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.09, 0.11), matBlanco);
    puertoTraseroBlanco.position.set(0, 0.445, -0.90);
    cutebot.add(puertoTraseroBlanco);
    for (let i = 0; i < 4; i++) {
        const pinI2C = new THREE.Mesh(new THREE.BoxGeometry(0.015, 0.08, 0.015), matMetal);
        pinI2C.position.set(-0.06 + i * 0.04, 0.45, -0.90);
        cutebot.add(pinI2C);
    }
    const baseSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.09), matNegroMate);
    baseSwitch.position.set(-0.38, 0.44, -0.35);
    cutebot.add(baseSwitch);
    const palancaSwitch = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.06, 0.05), matMetal);
    palancaSwitch.position.set(-0.36, 0.50, -0.35);
    cutebot.add(palancaSwitch);
    const ledEncendido = new THREE.Mesh(
        new THREE.SphereGeometry(0.025, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    ledEncendido.position.set(-0.38, 0.42, -0.22);
    cutebot.add(ledEncendido);
    const buzzer = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.11, 18), matNegroMate);
    buzzer.position.set(-0.38, 0.45, 0.38);
    cutebot.add(buzzer);
    const huecoBuzzer = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.115, 12), matMetal);
    huecoBuzzer.position.set(-0.38, 0.45, 0.38);
    cutebot.add(huecoBuzzer);
    const receptorIR = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.08), matNegroMate);
    receptorIR.position.set(0.38, 0.46, 0.38);
    cutebot.add(receptorIR);
    const domoIR = new THREE.Mesh(new THREE.SphereGeometry(0.04, 12, 12), matNegroMate);
    domoIR.position.set(0.38, 0.46, 0.42);
    cutebot.add(domoIR);

    const zocaloUltrasonico = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.10, 0.10), matBlanco);
    zocaloUltrasonico.position.set(0, 0.45, 0.96);
    cutebot.add(zocaloUltrasonico);
    const placaSensor = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.36, 0.06), matBlancoPCB);
    placaSensor.position.set(0, 0.66, 0.96);
    placaSensor.castShadow = true;
    cutebot.add(placaSensor);
    [-0.21, 0.21].forEach((x) => {
        const ojoExterior = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.17, 24), matBlanco);
        ojoExterior.rotation.x = Math.PI / 2;
        ojoExterior.position.set(x, 0.66, 1.06);
        ojoExterior.castShadow = true;
        cutebot.add(ojoExterior);
        const ojoInteriorGris = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.18, 20), matGrisOjo);
        ojoInteriorGris.rotation.x = Math.PI / 2;
        ojoInteriorGris.position.set(x, 0.66, 1.062);
        cutebot.add(ojoInteriorGris);
    });
    const cristal = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.04), matMetal);
    cristal.position.set(0, 0.75, 1.00);
    cutebot.add(cristal);

    const interfazIIC = new THREE.Group();
    const baseIIC = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.11, 0.07), matNegroMate);
    baseIIC.position.y = 0.055;
    interfazIIC.add(baseIIC);
    for (let i = 0; i < 4; i++) {
        const pinHembra = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.015, 0.032), matMetal);
        pinHembra.position.set(-0.082 + i * 0.055, 0.112, 0);
        interfazIIC.add(pinHembra);
    }
    const marcoIIC = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.005, 0.10), matAzulCutebot);
    marcoIIC.position.y = 0.003;
    interfazIIC.add(marcoIIC);
    interfazIIC.position.set(0, 0.40, 0.72);
    cutebot.add(interfazIIC);

    const chipFrontal1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.10), matNegroMate);
    chipFrontal1.position.set(-0.14, 0.415, 0.50);
    cutebot.add(chipFrontal1);
    const chipFrontal2 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.09), matNegroMate);
    chipFrontal2.position.set(0.15, 0.415, 0.52);
    cutebot.add(chipFrontal2);
    [[-0.24, 0.66], [0.24, 0.66]].forEach(([x, z]) => {
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), matMetal);
        cap.position.set(x, 0.43, z);
        cutebot.add(cap);
    });
    [[-0.04, 0.56], [0.04, 0.56], [-0.22, 0.46], [0.22, 0.46], [0, 0.42]].forEach(([x, z]) => {
        const res = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.02, 0.02), matOro);
        res.position.set(x, 0.41, z);
        cutebot.add(res);
    });

    const matFaroBlancoRGB = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: new THREE.Color(0x00ffff),
        emissiveIntensity: 1.8,
        roughness: 0.2
    });
    const lucesFaros = [];
    [-0.38, 0.38].forEach((x) => {
        const faroGrupo = new THREE.Group();
        const baseFaro = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.12), matBlanco);
        faroGrupo.add(baseFaro);
        const lenteFaro = new THREE.Mesh(new THREE.SphereGeometry(0.068, 16, 16), matFaroBlancoRGB);
        lenteFaro.scale.set(1.15, 0.85, 0.75);
        lenteFaro.position.set(0, 0.01, 0.05);
        faroGrupo.add(lenteFaro);
        if (incluirSpotFaros) {
            const luzFaro = new THREE.SpotLight(0x00ffff, 4.5, 5.5, Math.PI / 4, 0.6, 1.5);
            luzFaro.position.set(0, 0.01, 0.09);
            const objetivoFaro = new THREE.Object3D();
            objetivoFaro.position.set(0, -0.45, 2.5);
            faroGrupo.add(objetivoFaro);
            luzFaro.target = objetivoFaro;
            faroGrupo.add(luzFaro);
            lucesFaros.push(luzFaro);
        }
        faroGrupo.position.set(x, 0.455, 0.86);
        faroGrupo.rotation.y = x < 0 ? -0.35 : 0.35;
        cutebot.add(faroGrupo);
    });

    const ranuraMicrobit = new THREE.Mesh(new THREE.BoxGeometry(0.90, 0.16, 0.16), matNegroMate);
    ranuraMicrobit.position.set(0, 0.47, 0.18);
    ranuraMicrobit.castShadow = true;
    cutebot.add(ranuraMicrobit);

    const microbit = new THREE.Group();
    const placaMicrobit = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.66, 0.05), matNegroPCB);
    placaMicrobit.castShadow = true;
    microbit.add(placaMicrobit);
    for (let i = 0; i < 5; i++) {
        const xPos = -0.32 + i * 0.16;
        const aroDorado = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.056, 16), matOro);
        aroDorado.rotation.x = Math.PI / 2;
        aroDorado.position.set(xPos, -0.26, 0);
        microbit.add(aroDorado);
        const hoyoAro = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.058, 12), matNegroPCB);
        hoyoAro.rotation.x = Math.PI / 2;
        hoyoAro.position.set(xPos, -0.26, 0);
        microbit.add(hoyoAro);
    }
    for (let i = -14; i <= 14; i++) {
        const pinFino = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.10, 0.053), matOro);
        pinFino.position.set(i * 0.026, -0.27, 0);
        microbit.add(pinFino);
    }
    [-0.30, 0.30].forEach((x) => {
        const baseBoton = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.06), matBlanco);
        baseBoton.position.set(x, 0.02, 0.015);
        microbit.add(baseBoton);
        const botoncito = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 14), matNegroMate);
        botoncito.rotation.x = Math.PI / 2;
        botoncito.position.set(x, 0.02, 0.04);
        microbit.add(botoncito);
    });
    const logoTactil = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.07, 0.055), matOro);
    logoTactil.position.set(0, 0.24, 0.005);
    microbit.add(logoTactil);
    const orificioMic = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.01, 12), matNegroMate);
    orificioMic.rotation.x = Math.PI / 2;
    orificioMic.position.set(0.15, 0.24, 0.026);
    microbit.add(orificioMic);
    const ledMicFrente = new THREE.Mesh(
        new THREE.BoxGeometry(0.022, 0.022, 0.01),
        new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    ledMicFrente.position.set(0.20, 0.24, 0.027);
    microbit.add(ledMicFrente);

    const patronCarita = [
        0, 1, 0, 1, 0,
        0, 1, 0, 1, 0,
        0, 0, 0, 0, 0,
        1, 0, 0, 0, 1,
        0, 1, 1, 1, 0
    ];
    const ledsMatriz = []; // materiales de los 25 LEDs (índice = fila * 5 + col)
    for (let fila = 0; fila < 5; fila++) {
        for (let col = 0; col < 5; col++) {
            const encendido = patronCarita[fila * 5 + col] === 1;
            const matLed = new THREE.MeshBasicMaterial({ color: encendido ? 0xff2222 : 0x3a1515 });
            ledsMatriz.push(matLed);
            const led = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.015), matLed);
            led.position.set((col - 2) * 0.08, (2 - fila) * 0.08 + 0.02, 0.028);
            microbit.add(led);
        }
    }

    const puertoUSB = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.08, 0.06), matMetal);
    puertoUSB.position.set(0, 0.28, -0.04);
    microbit.add(puertoUSB);
    const baseReset = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.04), matBlanco);
    baseReset.position.set(0.16, 0.24, -0.035);
    microbit.add(baseReset);
    const btnReset = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.03, 10), matNegroMate);
    btnReset.rotation.x = Math.PI / 2;
    btnReset.position.set(0.16, 0.24, -0.055);
    microbit.add(btnReset);
    const ledPowerAtras = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.024, 0.012),
        new THREE.MeshBasicMaterial({ color: 0xff2222 })
    );
    ledPowerAtras.position.set(0.09, 0.24, -0.028);
    microbit.add(ledPowerAtras);
    const ledUsbAtras = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.024, 0.012),
        new THREE.MeshBasicMaterial({ color: 0xfacc15 })
    );
    ledUsbAtras.position.set(-0.10, 0.26, -0.028);
    microbit.add(ledUsbAtras);
    const microfonoAtras = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.022), matMetal);
    microfonoAtras.position.set(0.16, 0.14, -0.032);
    microbit.add(microfonoAtras);
    const conectorBatMicrobit = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.07), matBlanco);
    conectorBatMicrobit.position.set(0.32, 0.20, -0.045);
    microbit.add(conectorBatMicrobit);
    const antenaBT = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 0.008), matMetal);
    antenaBT.position.set(-0.28, 0.24, -0.028);
    microbit.add(antenaBT);
    const chipCPU = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.15, 0.025), matNegroMate);
    chipCPU.position.set(-0.04, 0.02, -0.032);
    microbit.add(chipCPU);
    const bocinaMicrobit = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 0.03), matNegroMate);
    bocinaMicrobit.position.set(0.20, -0.04, -0.035);
    microbit.add(bocinaMicrobit);
    const centroBocina = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.034, 14), matOro);
    centroBocina.rotation.x = Math.PI / 2;
    centroBocina.position.set(0.20, -0.04, -0.035);
    microbit.add(centroBocina);
    const chipSec1 = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.02), matNegroMate);
    chipSec1.position.set(-0.26, -0.02, -0.03);
    microbit.add(chipSec1);
    const chipSec2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.08, 0.02), matNegroMate);
    chipSec2.position.set(-0.14, -0.10, -0.03);
    microbit.add(chipSec2);

    microbit.position.set(0, 0.78, 0.18);
    cutebot.add(microbit);

    return { cutebot, microbit, llantas, matFaroBlancoRGB, matLedInferior, lucesFaros, ledsMatriz };
}

// --- CUTEBOT 1: ANDANDO EN LA MESA 1 (ESCALA 5) ---
const robotMesa1 = crearCutebotDetallado(true);
robotMesa1.cutebot.scale.set(5, 5, 5);
contenidoMesa1.add(robotMesa1.cutebot);

// --- 4 BOTONES INTERACTIVOS 3D BONITOS JUNTO A LA MESA 1 ---
const botones3DInteractivos = [];

function crearTexturaBoton3D(texto, colorFondo) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = colorFondo;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 38px Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(texto, 128, 66);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
}


// ================= 3.5. MESA 2: CUTEBOT GRANDE ENTERO + DESARME =================
const contenidoMesa2 = new THREE.Group();
contenidoMesa2.position.set(0, ALTO_MESA + 0.05, 0);
mesa2.add(contenidoMesa2);

// Tapete técnico elegante sobre la Mesa 2
const tapeteMesa2 = new THREE.Mesh(
    new THREE.BoxGeometry(88, 0.35, 76),
    new THREE.MeshStandardMaterial({ color: 0x52617a, roughness: 0.75 }) // más claro para que se vean luz y sombras
);
tapeteMesa2.position.y = 0.18;
tapeteMesa2.receiveShadow = true;
contenidoMesa2.add(tapeteMesa2);

// Aros luminosos de exhibición (izquierda para Cutebot, derecha para micro:bit al desarmar)
const matAroExhibicion = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: 0x0284c7,
    emissiveIntensity: 0.8,
    roughness: 0.2
});
const aroCentro = new THREE.Mesh(new THREE.RingGeometry(19, 20.5, 48), matAroExhibicion);
aroCentro.rotation.x = -Math.PI / 2;
aroCentro.position.set(0, 0.4, 0);
aroCentro.receiveShadow = true;
contenidoMesa2.add(aroCentro);

// Cutebot GRANDE reutilizando tu mismo código detallado
const robotMesa2 = crearCutebotDetallado(false);
const ESCALA_GRANDE = 24;
robotMesa2.cutebot.scale.set(ESCALA_GRANDE, ESCALA_GRANDE, ESCALA_GRANDE);
robotMesa2.cutebot.position.set(0, 0.5, 0);
contenidoMesa2.add(robotMesa2.cutebot);

// Señalamiento: el usuario puede armar/desarmar tocando el robot.
const senalMesa2 = crearSenalamientoTocar(
    '¡DA CLIC EN EL CUTEBOT!',
    'Tócalo para desarmarlo y volverlo a armar',
    48
);
senalMesa2.position.set(0, 39, 0);
contenidoMesa2.add(senalMesa2);

// Todas las piezas de los Cutebot de las mesas 1 y 2 (y la micro:bit) proyectan y reciben sombra
[robotMesa1.cutebot, robotMesa2.cutebot].forEach((robot) => robot.traverse((pieza) => {
    if (pieza.isMesh) {
        pieza.castShadow = true;
        pieza.receiveShadow = true;
    }
}));

// ================= 3.8. BIENVENIDA: CARTELES EN EL ENTORNO 3D + TÓTEM =================
// Los carteles son HTML colocados en el espacio 3D (CSS3DRenderer): se ven en perspectiva
// junto a las mesas y cambian con la cámara.
const renderizadorCSS = new CSS3DRenderer();
renderizadorCSS.setSize(window.innerWidth, window.innerHeight);
Object.assign(renderizadorCSS.domElement.style, { position: 'fixed', top: '0', left: '0', pointerEvents: 'none', zIndex: '10' });
document.body.appendChild(renderizadorCSS.domElement);
window.addEventListener('resize', () => {
    renderizadorCSS.setSize(window.innerWidth, window.innerHeight);
    if (vistaActual === 'bienvenida') irAVista('bienvenida', true);
});

const CARTEL_POS = new THREE.Vector3(-80, 54, 108);
const CARTEL_GIRO = -0.6;                 // girado hacia la cámara de la izquierda (perspectiva)
const CARTEL_ESCALA = 0.14;               // 720 x 470 px  ->  101 x 66 unidades
const CARTEL_ANCHO_MUNDO = 720 * CARTEL_ESCALA;
const CARTEL_ALTO_MUNDO = 470 * CARTEL_ESCALA;

function crearCartel3D(idElemento, desfaseAtras) {
    const obj = new CSS3DObject(document.getElementById(idElemento));
    obj.scale.setScalar(CARTEL_ESCALA);
    obj.position.copy(CARTEL_POS);
    obj.rotation.y = CARTEL_GIRO;
    obj.translateZ(-desfaseAtras);
    obj.visible = false;
    escena.add(obj);
    return obj;
}
const cartelDatos3D = crearCartel3D('cartel-datos', 0);
const cartelBienvenida3D = crearCartel3D('cartel-bienvenida', 1.5); // queda justo detrás del primero

// Tótem: base, postes y barra de neón que sostienen los carteles
const totemBienvenida = new THREE.Group();
totemBienvenida.position.set(CARTEL_POS.x, 0, CARTEL_POS.z);
totemBienvenida.rotation.y = CARTEL_GIRO;
totemBienvenida.visible = false;
escena.add(totemBienvenida);
{
    const matTotem = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.7 });
    const matNeon = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.5, roughness: 0.3 });
    const yInf = CARTEL_POS.y - CARTEL_ALTO_MUNDO / 2;
    const agregar = (ancho, alto, fondo, mat, x, y, z, sombra = true) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, fondo), mat);
        m.position.set(x, y, z);
        m.castShadow = sombra;
        m.receiveShadow = true;
        totemBienvenida.add(m);
    };
    agregar(CARTEL_ANCHO_MUNDO + 10, 2.4, 16, matTotem, 0, 1.2, -2);                     // base
    agregar(CARTEL_ANCHO_MUNDO + 10.4, 0.5, 0.6, matNeon, 0, 2.6, 5.8, false);           // neón de la base
    [-1, 1].forEach((s) => agregar(3, yInf - 2.4, 3, matTotem, s * (CARTEL_ANCHO_MUNDO / 2 - 12), 2.4 + (yInf - 2.4) / 2, -2));
    agregar(CARTEL_ANCHO_MUNDO + 1, 1.2, 1.6, matNeon, 0, yInf - 0.6, 0, false);         // neón bajo el cartel
}

let temporizadorCartel = null;
function reiniciarAnimacion(cartel3D, clase) {
    const tarjeta = cartel3D.element.querySelector('.cartel-3d');
    tarjeta.classList.remove('entrando', 'saliendo');
    void tarjeta.offsetWidth;
    tarjeta.classList.add(clase);
}
function mostrarCartelDatos() {
    clearTimeout(temporizadorCartel);
    cartelBienvenida3D.visible = false;
    cartelDatos3D.visible = true;
    totemBienvenida.visible = true;
    document.body.classList.add('en-bienvenida');
    reiniciarAnimacion(cartelDatos3D, 'entrando');
}
function pasarACartelBienvenida() {
    reiniciarAnimacion(cartelDatos3D, 'saliendo');
    clearTimeout(temporizadorCartel);
    temporizadorCartel = setTimeout(() => {
        cartelDatos3D.visible = false;
        cartelBienvenida3D.visible = true;
        reiniciarAnimacion(cartelBienvenida3D, 'entrando');
    }, 330);
}
function ocultarCarteles() {
    clearTimeout(temporizadorCartel);
    cartelDatos3D.visible = false;
    cartelBienvenida3D.visible = false;
    totemBienvenida.visible = false;
    document.body.classList.remove('en-bienvenida');
}
function actualizarCartelesPorVista(nombre) {
    if (nombre === 'bienvenida') mostrarCartelDatos();
    else ocultarCarteles();
}

document.getElementById('cerrar-cartel-datos')?.addEventListener('click', pasarACartelBienvenida);
document.getElementById('cerrar-cartel-bienvenida')?.addEventListener('click', () => { ocultarCarteles(); irAVista('general'); });
document.getElementById('btn-comenzar-exploracion')?.addEventListener('click', () => { ocultarCarteles(); irAVista('general'); });

// Si falta una imagen (logos / foto del Cutebot) se muestra un recuadro con el nombre del archivo esperado
document.querySelectorAll('img[data-archivo]').forEach((img) => {
    const marcar = () => {
        const ph = document.createElement('span');
        ph.className = 'img-faltante';
        ph.textContent = img.dataset.archivo;
        img.replaceWith(ph);
    };
    if (img.complete && img.naturalWidth === 0) marcar();
    else img.addEventListener('error', marcar, { once: true });
});

// Vista de bienvenida: cámara desde el lado izquierdo, en perspectiva
function calcularVistaBienvenida() {
    const aspecto = window.innerWidth / window.innerHeight;
    const factor = THREE.MathUtils.clamp(1.9 / aspecto, 1, 1.8);
    const target = new THREE.Vector3(12, 24, 0);
    const pos = new THREE.Vector3(-215, 78, 165).sub(target).multiplyScalar(factor).add(target);
    return { pos, target };
}

// Los carteles se acercan hacia la cámara (más al frente, lejos de las mesas) sobre la misma línea
// de visión: se ven en el mismo lugar de la pantalla, pero más grandes.
const CARTEL_CERCANIA = 0.78; // menor = más al frente y más grande (1 = distancia anterior)
function acomodarCarteles(posCamara) {
    const aspecto = window.innerWidth / window.innerHeight;
    const pos = CARTEL_POS.clone()
        .sub(new THREE.Vector3(-215, 78, 165))   // posición base de la cámara de bienvenida
        .multiplyScalar(CARTEL_CERCANIA * Math.max(1, 1.6 / aspecto))
        .add(posCamara);
    [[cartelDatos3D, 0], [cartelBienvenida3D, 1.5]].forEach(([cartel, desfaseAtras]) => {
        cartel.position.copy(pos);
        cartel.translateZ(-desfaseAtras);
    });
    totemBienvenida.position.set(pos.x, 0, pos.z);
    // los postes del tótem llegan justo hasta el cartel
    totemBienvenida.scale.y = (pos.y - CARTEL_ALTO_MUNDO / 2) / (CARTEL_POS.y - CARTEL_ALTO_MUNDO / 2);
}

// ================= 4. LÓGICA DE CONTROL (MOVIMIENTO, VELOCIDAD, DESARME Y CÁMARAS) =================
let cutebotEnMarcha = true;
let velocidad = 0.0005; // Lento por defecto (un poco más rápido que antes)
const VEL_LENTA = 0.0005;
const VEL_RAPIDA = 0.0021;
let progreso = 0;

let desarmado = false;

// Estado de transición suave de cámara
const vistaObjetivo = {
    activa: false,
    pos: new THREE.Vector3(),
    target: new THREE.Vector3()
};
let vistaActual = 'general';

// Vista general: se calcula según la pantalla para que las 3 mesas queden centradas
// y con el mismo espacio libre a la izquierda y a la derecha.
const ELEVACION_GENERAL = THREE.MathUtils.degToRad(30);
function calcularVistaGeneral() {
    const medioAncho = (POS_MESA_3_X - POS_MESA_1_X) / 2 + ANCHO_MESA / 2 + 24;
    const tanV = Math.tan(THREE.MathUtils.degToRad(camara.fov / 2));
    const tanH = tanV * camara.aspect;
    const dist = Math.max(medioAncho / tanH, 90 / tanV, 230);
    const target = new THREE.Vector3(0, 24, 0);
    const pos = new THREE.Vector3(
        0,
        target.y + Math.sin(ELEVACION_GENERAL) * dist,
        Math.cos(ELEVACION_GENERAL) * dist
    );
    return { pos, target };
}

function irAVista(nombre, instantaneo = false) {
    document.querySelectorAll('.btn-vista').forEach((b) => {
        b.classList.toggle('activo', b.dataset.vista === nombre);
    });
    vistaActual = nombre;
    vistaObjetivo.activa = true;
    actualizarCartelesPorVista(nombre);
    if (nombre === 'bienvenida') {
        const v = calcularVistaBienvenida();
        acomodarCarteles(v.pos);
        vistaObjetivo.pos.copy(v.pos);
        vistaObjetivo.target.copy(v.target);
    } else if (nombre === 'general') {
        const v = calcularVistaGeneral();
        vistaObjetivo.pos.copy(v.pos);
        vistaObjetivo.target.copy(v.target);
    } else if (nombre === 'mesa1') {
        vistaObjetivo.pos.set(POS_MESA_1_X, 92, 92);
        vistaObjetivo.target.set(POS_MESA_1_X, ALTO_MESA, 0);
    } else if (nombre === 'mesa2') {
        vistaObjetivo.pos.set(POS_MESA_2_X, 68, 86);
        vistaObjetivo.target.set(POS_MESA_2_X, ALTO_MESA + 14, 0);
    } else if (nombre === 'mesa3') {
        // Acercamiento al Cutebot, un poco desde arriba para ver completa la matriz del micro:bit
        vistaObjetivo.pos.set(POS_MESA_3_X - 1, ALTO_MESA + 34, 63);
        vistaObjetivo.target.set(POS_MESA_3_X - 1, ALTO_MESA + 15, 4);
    }
    if (instantaneo) {
        camara.position.copy(vistaObjetivo.pos);
        control.target.copy(vistaObjetivo.target);
        vistaObjetivo.activa = false;
    }
}

document.querySelectorAll('.btn-vista').forEach((btn) => {
    btn.addEventListener('click', () => {
        if (btn.dataset.vista) {
            detenerRecorridoGuiado();
            botonRecorrido.textContent = '▶ Recorrido guiado';
            irAVista(btn.dataset.vista);
        }
    });
});

// Si el usuario mueve la cámara manualmente, se libera la transición automática
control.addEventListener('start', () => {
    vistaObjetivo.activa = false;
    vistaActual = 'libre';
});

// ================= NAVEGACIÓN LIBRE CON TECLADO =================

const teclasPresionadas = {};

const velocidadCamara = 1.2;

window.addEventListener('keydown', (evento) => {
    const tecla = evento.key.toLowerCase();

    if ([
        'w', 'a', 's', 'd',
        'arrowup', 'arrowdown',
        'arrowleft', 'arrowright'
    ].includes(tecla)) {
        teclasPresionadas[tecla] = true;
        vistaObjetivo.activa = false;
        detenerRecorridoGuiado();
        vistaActual = 'libre';
    }
});

window.addEventListener('keyup', (evento) => {
    teclasPresionadas[evento.key.toLowerCase()] = false;
});

function moverCamaraTeclado() {
    const direccion = new THREE.Vector3();
    camara.getWorldDirection(direccion);

    const derecha = new THREE.Vector3()
        .crossVectors(direccion, camara.up)
        .normalize();

    const movimiento = new THREE.Vector3();

    if (teclasPresionadas['w'] || teclasPresionadas['arrowup']) {
        movimiento.add(direccion);
    }

    if (teclasPresionadas['s'] || teclasPresionadas['arrowdown']) {
        movimiento.sub(direccion);
    }

    if (teclasPresionadas['a'] || teclasPresionadas['arrowleft']) {
        movimiento.sub(derecha);
    }

    if (teclasPresionadas['d'] || teclasPresionadas['arrowright']) {
        movimiento.add(derecha);
    }

    if (movimiento.lengthSq() > 0) {
        movimiento.normalize().multiplyScalar(velocidadCamara);

        camara.position.add(movimiento);
        control.target.add(movimiento);
    }
}

// ================= RECORRIDO GUIADO AUTOMÁTICO =================

const botonRecorrido =
    document.getElementById('btn-recorrido-guiado');

const vistasRecorrido = [
    'general',
    'mesa1',
    'mesa2',
    'mesa3'
];

let recorridoActivo = false;
let indiceVistaRecorrido = 0;
let tiempoVistaRecorrido = 0;

function iniciarRecorridoGuiado() {
    recorridoActivo = true;
    indiceVistaRecorrido = 0;
    tiempoVistaRecorrido = 0;

    irAVista(vistasRecorrido[indiceVistaRecorrido]);
}

function detenerRecorridoGuiado() {
    recorridoActivo = false;
    tiempoVistaRecorrido = 0;
}

botonRecorrido?.addEventListener('click', () => {
    if (recorridoActivo) {
        detenerRecorridoGuiado();
        botonRecorrido.textContent = '▶ Recorrido guiado';
    } else {
        iniciarRecorridoGuiado();
        botonRecorrido.textContent = '■ Detener recorrido';
    }
});

function actualizarRecorridoGuiado(delta) {
    if (!recorridoActivo) return;

    tiempoVistaRecorrido += delta;

    if (tiempoVistaRecorrido >= 5.5 &&
        !vistaObjetivo.activa) {

        tiempoVistaRecorrido = 0;
        indiceVistaRecorrido++;

        if (indiceVistaRecorrido >= vistasRecorrido.length) {
            detenerRecorridoGuiado();
            botonRecorrido.textContent = '▶ Recorrido guiado';
            return;
        }

        irAVista(vistasRecorrido[indiceVistaRecorrido]);
    }
}

// Arranca en la vista de bienvenida (con una pequeña llegada suave de la cámara)
irAVista('bienvenida', true);
camara.position.add(new THREE.Vector3(-70, 60, 120));
vistaObjetivo.activa = true;

function ejecutarAccionMesa1(accion) {
    const btnDetener = document.getElementById('btn-detener');
    const btnAvanzar = document.getElementById('btn-avanzar');
    const btnRapido = document.getElementById('btn-rapido');
    const btnLento = document.getElementById('btn-lento');

    if (accion === 'detener') {
        cutebotEnMarcha = false;
        btnDetener.classList.add('activo');
        btnAvanzar.classList.remove('activo');
    } else if (accion === 'avanzar') {
        cutebotEnMarcha = true;
        btnAvanzar.classList.add('activo');
        btnDetener.classList.remove('activo');
    } else if (accion === 'rapido') {
        velocidad = VEL_RAPIDA;
        btnRapido.classList.add('activo');
        btnLento.classList.remove('activo');
    } else if (accion === 'lento') {
        velocidad = VEL_LENTA;
        btnLento.classList.add('activo');
        btnRapido.classList.remove('activo');
    }
}

document.getElementById('btn-detener').addEventListener('click', () => ejecutarAccionMesa1('detener'));
document.getElementById('btn-avanzar').addEventListener('click', () => ejecutarAccionMesa1('avanzar'));
document.getElementById('btn-rapido').addEventListener('click', () => ejecutarAccionMesa1('rapido'));
document.getElementById('btn-lento').addEventListener('click', () => ejecutarAccionMesa1('lento'));

// Mesa 2: el armado/desarmado se activa directamente al tocar el Cutebot.
function alternarDesarmadoMesa2() {
    desarmado = !desarmado;
}

// Raycaster para hacer clic directamente en los 4 botones 3D junto a la Mesa 1
const raycaster = new THREE.Raycaster();
const puntero = new THREE.Vector2();

window.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return;
    puntero.x = (e.clientX / window.innerWidth) * 2 - 1;
    puntero.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(puntero, camara);
    const hits = raycaster.intersectObjects(botones3DInteractivos);
    if (hits.length > 0) {
        const btn = hits[0].object;
        ejecutarAccionMesa1(btn.userData.accion);
        // Pequeño efecto de pulsación en el botón 3D
        btn.position.y = 1.1;
        setTimeout(() => { btn.position.y = 1.5; }, 160);
    }
        // Clic sobre RobotExpressive para cambiar su animación
    if (robotExpressive) {
        const impactoRobot = raycaster.intersectObject(
            robotExpressive,
            true
        );

        if (impactoRobot.length > 0) {
            indiceAnimacionRobot =
                (indiceAnimacionRobot + 1) % animacionesRobot.length;

            reproducirAnimacionRobot(
                animacionesRobot[indiceAnimacionRobot]
            );

            return;
        }
    }

    // Clic sobre el Cutebot/micro:bit de la Mesa 2: alterna armado y desarmado.
    // No condicionamos por vistaActual: OrbitControls la cambia a 'libre' al
    // presionar el mouse, antes de que este listener global procese el clic.
    // El raycaster confirma que el usuario realmente tocó una pieza del Cutebot.
    const impactoMesa2 = raycaster.intersectObject(robotMesa2.cutebot, true);
    if (impactoMesa2.length > 0) {
        alternarDesarmadoMesa2();
        return;
    }

    // Clic sobre el Cutebot de la Mesa 3
    if (typeof cutebotM3 !== 'undefined') {
        const impactoCutebot = raycaster.intersectObject(
            cutebotM3,
            true
        );

        if (impactoCutebot.length > 0) {
            ladoGiroCutebotM3 = !ladoGiroCutebotM3;

            rotacionObjetivoCutebotM3 =
                rotacionBaseCutebotM3 +
                (ladoGiroCutebotM3
                    ? THREE.MathUtils.degToRad(17)
                    : -THREE.MathUtils.degToRad(17));

            return;
        }
    }
});

// ================= 5. VISOR INTERACTIVO DE PARTES (MICRO:BIT Y CUTEBOT) =================
const DATOS_PARTES = {
    microbit: {
        titulo: 'Partes Interactivas de la Tarjeta BBC micro:bit',
        vista1: {
            titulo: 'Parte Frontal',
            imagen: 'img/microbit_frente.png',
            puntos: [
                { num: 1, x: 50, y: 24, nombre: 'Logo Táctil', desc: 'Sensor capacitivo táctil dorado que funciona como un botón adicional al tocarlo con el dedo.' },
                { num: 2, x: 64, y: 24, nombre: 'Indicador de Micrófono', desc: 'Pequeño LED y orificio que indican cuando el micrófono integrado está captando sonido.' },
                { num: 3, x: 14, y: 49, nombre: 'Botón A', desc: 'Botón programable izquierdo para ejecutar acciones, cambiar modos o controlar el Cutebot.' },
                { num: 4, x: 50, y: 50, nombre: 'Matriz de 25 LEDs y Sensor de Luz', desc: 'Pantalla de 5×5 LEDs rojos que muestra textos, íconos y caritas; también mide la intensidad de luz ambiental.' },
                { num: 5, x: 86, y: 49, nombre: 'Botón B', desc: 'Botón programable derecho que puede usarse de forma individual o combinado con el Botón A.' },
                { num: 6, x: 50, y: 85, nombre: 'Pines GPIO y Alimentación (0, 1, 2, 3V, GND)', desc: 'Conector de borde dorado que enlaza la micro:bit con la ranura del Cutebot para controlar motores y sensores.' }
            ]
        },
        vista2: {
            titulo: 'Parte Trasera',
            imagen: 'img/microbit_atras.png',
            puntos: [
                { num: 7, x: 17, y: 20, nombre: 'Antena de Radio y Bluetooth', desc: 'Permite comunicación inalámbrica entre varias tarjetas micro:bit o conexión con celulares y tabletas.' },
                { num: 8, x: 50, y: 12, nombre: 'Conector Micro USB', desc: 'Se utiliza para cargar el programa desde la computadora y suministrar energía durante pruebas.' },
                { num: 9, x: 68, y: 16, nombre: 'Botón de Reset y Encendido', desc: 'Reinicia el programa en ejecución o apaga la tarjeta si se mantiene presionado.' },
                { num: 10, x: 87, y: 16, nombre: 'Conector de Batería', desc: 'Puerto para conectar una fuente externa de 3V cuando la tarjeta se usa fuera del Cutebot.' },
                { num: 11, x: 37, y: 28, nombre: 'Micrófono MEMS', desc: 'Sensor integrado capaz de detectar niveles de ruido, aplausos o sonidos fuertes.' },
                { num: 12, x: 28, y: 46, nombre: 'Procesador (CPU)', desc: 'Cerebro de la tarjeta (microcontrolador ARM) que ejecuta el código y mide la temperatura interna.' },
                { num: 13, x: 22, y: 69, nombre: 'Brújula y Acelerómetro', desc: 'Detectan inclinación, sacudidas, caídas y orientación magnética (norte, sur, este y oeste).' },
                { num: 14, x: 52, y: 50, nombre: 'Altavoz Integrado', desc: 'Bocina incorporada que reproduce melodías, alertas y efectos de sonido directamente.' },
                { num: 15, x: 80, y: 46, nombre: 'Chip de Interfaz USB', desc: 'Controlador encargado de gestionar la comunicación de datos entre la computadora y el procesador.' }
            ]
        }
    },
    cutebot: {
        titulo: 'Partes Interactivas del Robot Cutebot',
        vista1: {
            titulo: 'Vista Superior (Arriba)',
            imagen: 'img/cutebot_arriba.png',
            puntos: [
                { num: 1, x: 50, y: 23, nombre: 'Puerto Ultrasónico e IIC (I2C)', desc: 'Conector frontal donde se acopla el sensor ultrasónico para medir distancias o módulos externos I2C.' },
                { num: 2, x: 24, y: 17, nombre: 'LED RGB Frontal Izquierdo', desc: 'Faro frontal izquierdo programable que cambia a cualquier color RGB para señalización.' },
                { num: 3, x: 76, y: 17, nombre: 'LED RGB Frontal Derecho', desc: 'Faro frontal derecho programable que cambia a cualquier color RGB para luces o alertas.' },
                { num: 4, x: 50, y: 58, nombre: 'Portapilas (3 Baterías AAA)', desc: 'Compartimento que aloja tres pilas AAA de 1.5V para alimentar motores, luces y sensores.' },
                { num: 5, x: 50, y: 95, nombre: 'Interruptor de Alimentación', desc: 'Interruptor ubicado en la parte inferior de esta vista (donde asoma el switch) para encender o apagar la energía de las baterías.' },
                { num: 6, x: 36, y: 96, nombre: 'Puertos de Expansión E/S y Servos', desc: 'Pines de entrada/salida y conexión para servomotores o módulos adicionales.' },
                { num: 7, x: 64, y: 96, nombre: 'Interfaz de Extensión GPIO', desc: 'Pines adicionales para conectar sensores o actuadores externos.' }
            ]
        },
        vista2: {
            titulo: 'Vista Inferior (Abajo)',
            imagen: 'img/cutebot_abajo.png',
            puntos: [
                { num: 1, x: 50, y: 12, nombre: 'Rueda Multidireccional (Rueda Loca)', desc: 'Esfera giratoria en 360° que brinda estabilidad frontal y facilita los giros suaves.' },
                { num: 2, x: 43, y: 23, nombre: 'Sensor Seguidor de Líneas Izquierdo (P13)', desc: 'Sensor óptico infrarrojo izquierdo que detecta el contraste entre la pista negra y el suelo claro.' },
                { num: 3, x: 56, y: 23, nombre: 'Sensor Seguidor de Líneas Derecho (P14)', desc: 'Sensor óptico infrarrojo derecho que trabaja junto al izquierdo para mantener el robot sobre la ruta.' },
                { num: 4, x: 16, y: 49, nombre: 'LED Arcoíris Izquierdo', desc: 'Luz RGB inferior izquierda que ilumina el suelo debajo del Cutebot con efectos de color.' },
                { num: 5, x: 84, y: 49, nombre: 'LED Arcoíris Derecho', desc: 'Luz RGB inferior derecha que ilumina el suelo debajo del Cutebot con efectos de color.' },
                { num: 6, x: 16, y: 72, nombre: 'Rueda y Motor DC Izquierdo', desc: 'Llanta de goma con motorreductor independiente para avanzar, retroceder y girar.' },
                { num: 7, x: 84, y: 72, nombre: 'Rueda y Motor DC Derecho', desc: 'Llanta de goma con motorreductor independiente que trabaja en conjunto con el lado izquierdo.' }
            ]
        }
    }
};

const modal = document.getElementById('modal-partes');
const modalTitulo = document.getElementById('modal-titulo');
const tituloImg1 = document.getElementById('titulo-img-1');
const tituloImg2 = document.getElementById('titulo-img-2');
const imgVista1 = document.getElementById('img-vista-1');
const imgVista2 = document.getElementById('img-vista-2');
const hotspots1 = document.getElementById('hotspots-1');
const hotspots2 = document.getElementById('hotspots-2');
const infoNumero = document.getElementById('info-numero');
const infoTitulo = document.getElementById('info-titulo');
const infoDescripcion = document.getElementById('info-descripcion');

function renderizarHotspots(contenedor, puntos) {
    contenedor.innerHTML = '';
    puntos.forEach((p) => {
        const btn = document.createElement('button');
        btn.className = 'hotspot';
        btn.textContent = p.num;
        btn.style.left = `${p.x}%`;
        btn.style.top = `${p.y}%`;
        btn.title = p.nombre;
        btn.addEventListener('click', () => {
            document.querySelectorAll('.hotspot').forEach((h) => h.classList.remove('seleccionado'));
            btn.classList.add('seleccionado');
            infoNumero.textContent = `#${p.num}`;
            infoTitulo.textContent = p.nombre;
            infoDescripcion.textContent = p.desc;
        });
        contenedor.appendChild(btn);
    });
}

function abrirModalPartes(clave) {
    const data = DATOS_PARTES[clave];
    modalTitulo.textContent = data.titulo;

    tituloImg1.textContent = data.vista1.titulo;
    imgVista1.src = data.vista1.imagen;
    renderizarHotspots(hotspots1, data.vista1.puntos);

    tituloImg2.textContent = data.vista2.titulo;
    imgVista2.src = data.vista2.imagen;
    renderizarHotspots(hotspots2, data.vista2.puntos);

    infoNumero.textContent = 'Info';
    infoTitulo.textContent = 'Selecciona una parte';
    infoDescripcion.textContent = 'Haz clic en cualquier punto numerado sobre las imágenes para ver qué es cada componente.';

    modal.classList.remove('modal-oculto');
}

document.getElementById('btn-partes-microbit').addEventListener('click', () => abrirModalPartes('microbit'));
document.getElementById('btn-partes-cutebot').addEventListener('click', () => abrirModalPartes('cutebot'));

// Botón SALIR fijo abajo: cierra y regresa a visualizar la Mesa 2 con el Cutebot
document.getElementById('btn-salir-modal').addEventListener('click', () => {
    modal.classList.add('modal-oculto');
    irAVista('mesa2');
});

// ================= 6. RESPONSIVE Y ANIMACIÓN =================
window.addEventListener('resize', () => {
    camara.aspect = window.innerWidth / window.innerHeight;
    camara.updateProjectionMatrix();
    renderizador.setSize(window.innerWidth, window.innerHeight);
    renderizador.setPixelRatio(window.devicePixelRatio);
    if (vistaActual === 'general') irAVista('general', true);
});

const puntoSiguienteMundo = new THREE.Vector3();
const relojAnimacion = new THREE.Clock();

function animar() {
    const tiempo = performance.now() * 0.001;

        const delta = relojAnimacion.getDelta();

    // Actualizar animación del RobotExpressive
    if (mixerRobotExpressive) {
        mixerRobotExpressive.update(delta);
    }

    // Actualizar movimiento de cámara con teclado
    moverCamaraTeclado();

    // Actualizar recorrido guiado
    actualizarRecorridoGuiado(delta);

    // Girar suavemente el Cutebot de Mesa 3
    if (typeof cutebotM3 !== 'undefined') {
        cutebotM3.rotation.y +=
            (rotacionObjetivoCutebotM3 - cutebotM3.rotation.y) * 0.08;
    }

    // 1. Animación del Cutebot en Mesa 1 (tu lógica original + control de pausa y velocidad)
    if (cutebotEnMarcha) {
        progreso = (progreso + velocidad) % 1;
        robotMesa1.llantas.forEach((llanta) => {
            llanta.rotation.x += velocidad === VEL_RAPIDA ? 0.6 : 0.17;
        });
    }

    const posicionActual = curvaPista.getPointAt(progreso);
    const puntoSiguiente = curvaPista.getPointAt((progreso + 0.0025) % 1);

    robotMesa1.cutebot.position.set(posicionActual.x, ALTURA_ROBOT, posicionActual.z);
    puntoSiguienteMundo.set(puntoSiguiente.x, ALTURA_ROBOT, puntoSiguiente.z);
    contenidoMesa1.localToWorld(puntoSiguienteMundo);
    robotMesa1.cutebot.lookAt(puntoSiguienteMundo);

    // Colores RGB continuos en ambos Cutebot
    const tono = (performance.now() * 0.0002) % 1;
    [robotMesa1, robotMesa2].forEach((r) => {
        r.matFaroBlancoRGB.emissive.setHSL(tono, 1, 0.55);
        r.matLedInferior.color.setHSL(tono, 1, 0.5);
        r.lucesFaros.forEach((luz) => luz.color.setHSL(tono, 1, 0.55));
    });

    // 2. Animación suave de Desarme / Armado en Mesa 2
    if (desarmado) {
        // Cutebot grande al lado IZQUIERDO flotando suavemente
        const yFloteCutebot = 3.5 + Math.sin(tiempo * 2.0) * 0.9;
        robotMesa2.cutebot.position.lerp(new THREE.Vector3(-18, yFloteCutebot, 0), 0.07);

        // Tarjeta micro:bit al lado DERECHO flotando y rotando suavemente
        const yFloteMicrobit = 0.95 + Math.sin(tiempo * 2.4) * 0.06;
        robotMesa2.microbit.position.lerp(new THREE.Vector3(1.65, yFloteMicrobit, 0.18), 0.07);
        robotMesa2.microbit.rotation.y += 0.015;
    } else {
        // Cutebot grande centrado y armado sobre la Mesa 2
        robotMesa2.cutebot.position.lerp(new THREE.Vector3(0, 0.5, 0), 0.08);
        robotMesa2.microbit.position.lerp(new THREE.Vector3(0, 0.78, 0.18), 0.08);
        robotMesa2.microbit.rotation.y += (0 - robotMesa2.microbit.rotation.y) * 0.08;
    }

    // 3. Transición suave de cámara entre vistas
    if (vistaObjetivo.activa) {
        camara.position.lerp(vistaObjetivo.pos, 0.06);
        control.target.lerp(vistaObjetivo.target, 0.06);
        if (camara.position.distanceTo(vistaObjetivo.pos) < 0.4) {
            vistaObjetivo.activa = false;
        }
    }
    const posM1 = new THREE.Vector3(POS_MESA_1_X, 0, PROF_MESA / 2 + 8).project(camara);
        const posM2 = new THREE.Vector3(POS_MESA_2_X, 0, PROF_MESA / 2 + 8).project(camara);

        if (btnMenuMesa1) {
            btnMenuMesa1.style.left = `${(posM1.x * 0.5 + 0.5) * window.innerWidth}px`;
            btnMenuMesa1.style.top = `${Math.min((-posM1.y * 0.5 + 0.5) * window.innerHeight + 18, window.innerHeight - 54)}px`;
            btnMenuMesa1.style.bottom = 'auto';
        }

        if (btnMenuMesa2) {
            btnMenuMesa2.style.left = `${(posM2.x * 0.5 + 0.5) * window.innerWidth}px`;
            btnMenuMesa2.style.top = `${Math.min((-posM2.y * 0.5 + 0.5) * window.innerHeight + 18, window.innerHeight - 54)}px`;
            btnMenuMesa2.style.bottom = 'auto';
        }

        actualizarBotonMesa3EnAnimar();

    control.update();
    renderizador.render(escena, camara);
    renderizadorCSS.render(escena, camara);
}

    const panelMesa1 = document.querySelector('.panel-izquierdo');
    const panelMesa2 = document.querySelector('.panel-derecho');
    const btnMenuMesa1 = document.getElementById('btn-menu-mesa1');
    const btnMenuMesa2 = document.getElementById('btn-menu-mesa2');

    function actualizarEstadoBotones() {
        const m1Abierto = panelMesa1 && !panelMesa1.classList.contains('panel-oculto');
        const m2Abierto = panelMesa2 && !panelMesa2.classList.contains('panel-oculto');
        document.body.classList.toggle('menu-mesa1-abierto', Boolean(m1Abierto));
        document.body.classList.toggle('menu-mesa2-abierto', Boolean(m2Abierto));
    }

    function alternarPanel(panel, boton, vista) {
        if (!panel || !boton) return;
        const debeAbrir = panel.classList.contains('panel-oculto');
        panel.classList.toggle('panel-oculto', !debeAbrir);
        boton.classList.toggle('activo', debeAbrir);
        actualizarEstadoBotones();
        if (debeAbrir && typeof irAVista === 'function') {
            irAVista(vista);
        }
    }

    btnMenuMesa1?.addEventListener('click', () => {
        alternarPanel(panelMesa1, btnMenuMesa1, 'mesa1');
    });

    btnMenuMesa2?.addEventListener('click', () => {
        alternarPanel(panelMesa2, btnMenuMesa2, 'mesa2');
    });

    // Tacha (✕) para cerrar cada menú con 1 clic
    [
        ['cerrar-panel-mesa1', panelMesa1, btnMenuMesa1],
        ['cerrar-panel-mesa2', panelMesa2, btnMenuMesa2]
    ].forEach(([idCerrar, panel, boton]) => {
        document.getElementById(idCerrar)?.addEventListener('click', () => {
            panel?.classList.add('panel-oculto');
            boton?.classList.remove('activo');
            actualizarEstadoBotones();
        });
    });

renderizador.setAnimationLoop(animar);

// ==========================================
// MESA 3: GARAJE GRANDE Y DETALLADO + CUTEBOT (sobre una mesa igual a las demás)
// ==========================================
const Y_PISO_M3 = 0; // relativo a la cubierta de la mesa

// El garaje ocupa casi toda la mesa (100 x 88): cuerpo 92 x 80 + techo con pequeño volado
const G_ANCHO = 92;
const G_FONDO = 80;
const G_ALTO = 46;   // techo un poco más alto (antes 40) para lucir mejor los LEDs
const G_BASE = 0.8;   // cara superior del piso del garaje
const G_GROSOR = 2;

function crearTexturaPisoGarajeM3() {
  const canvasTex = document.createElement('canvas');
  canvasTex.width = 512;
  canvasTex.height = 512;
  const ctx = canvasTex.getContext('2d');

  ctx.fillStyle = '#2b3445';
  ctx.fillRect(0, 0, 512, 512);

  // Juntas de concreto (solo en el piso del garaje; afuera no se aplica)
  ctx.strokeStyle = '#111827';
  ctx.lineWidth = 4;
  const paso = 128;
  for (let p = 0; p <= 512; p += paso) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  for (let i = 0; i < 2600; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.10)';
    ctx.fillRect(x, y, 3, 3);
  }

  const tex = new THREE.CanvasTexture(canvasTex);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crearTexturaTableroHerramientasM3() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#3b4a5f';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(15,23,42,0.55)';
  for (let y = 10; y < 256; y += 20) {
    for (let x = 10; x < 512; x += 20) {
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Llave inglesa
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(40, 60, 120, 14);
  ctx.beginPath(); ctx.arc(40, 67, 20, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(160, 67, 16, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3b4a5f';
  ctx.fillRect(28, 62, 22, 10);
  // Martillo
  ctx.fillStyle = '#b45309';
  ctx.fillRect(225, 60, 14, 150);
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(195, 40, 70, 24);
  // Destornillador
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(300, 50, 24, 70);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(309, 120, 6, 100);
  // Alicate
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(380, 110, 12, 100);
  ctx.fillRect(402, 110, 12, 100);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(382, 50, 10, 62);
  ctx.fillRect(402, 50, 10, 62);
  // Llave combinada
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(60, 160, 130, 12);
  ctx.beginPath(); ctx.arc(60, 166, 16, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(190, 166, 14, 0, Math.PI * 2); ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crearTexturaLetreroGarajeM3() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 160;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 1024, 160);
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 1008, 144);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 88px Segoe UI, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('GARAJE CUTEBOT', 512, 84);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crearTexturaPersianaM3() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(0, 0, 64, 128);
  for (let y = 0; y < 128; y += 16) {
    ctx.fillStyle = 'rgba(15,23,42,0.35)';
    ctx.fillRect(0, y, 64, 3);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(0, y + 3, 64, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function cajaM3(grupo, ancho, alto, fondo, material, x, y, z, sombra = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(ancho, alto, fondo), material);
  m.position.set(x, y, z);
  m.castShadow = sombra;
  m.receiveShadow = true;
  grupo.add(m);
  return m;
}

function crearGarajeM3() {
  const garaje = new THREE.Group();
  const ancho = G_ANCHO;
  const fondo = G_FONDO;
  const alto = G_ALTO;
  const base = G_BASE;
  const t = G_GROSOR;

  // ---------- Materiales ----------
  const texBloquesM3 = crearTexturaBloquesM3();
  const matParedM3 = new THREE.MeshStandardMaterial({ map: texBloquesM3, bumpMap: texBloquesM3, bumpScale: 1.2, roughness: 0.88 });
  const matZocaloM3 = new THREE.MeshStandardMaterial({ color: '#475569', roughness: 0.8 });
  const matAcero = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.6 });
  const matAcero2 = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.4, metalness: 0.7 });
  const matTechoM3 = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.7, metalness: 0.2 });
  const matTechoTapa = new THREE.MeshStandardMaterial({ color: '#64748b', roughness: 0.75 });
  const matAmbar = new THREE.MeshStandardMaterial({ color: '#f59e0b', roughness: 0.45 });
  const matNegro = new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 });
  const matAmarilloPiso = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.6 });
  const matRojo = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.45, metalness: 0.3 });
  const matMadera = new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.7 });
  const matAzul = new THREE.MeshStandardMaterial({ color: '#2563eb', roughness: 0.4, metalness: 0.4 });
  const matCarton = new THREE.MeshStandardMaterial({ color: '#b08968', roughness: 0.9 });
  const matCarton2 = new THREE.MeshStandardMaterial({ color: '#c9a37a', roughness: 0.9 });
  const matVidrio = new THREE.MeshStandardMaterial({
    color: '#bae6fd', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.28
  });
  const matMarco = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.5 });
  const matPersiana = new THREE.MeshStandardMaterial({ map: crearTexturaPersianaM3(), roughness: 0.5, metalness: 0.4 });

  // ---------- Piso (textura SOLO dentro del garaje) ----------
  const pisoGaraje = new THREE.Mesh(
    new THREE.BoxGeometry(ancho, base, fondo),
    new THREE.MeshStandardMaterial({
      map: crearTexturaPisoGarajeM3(),
      roughness: 0.7,
      metalness: 0.15
    })
  );
  pisoGaraje.position.set(0, Y_PISO_M3 + base / 2, 0);
  pisoGaraje.receiveShadow = true;
  garaje.add(pisoGaraje);

  // Marcas del cajón de estacionamiento
  [-21, 21].forEach((x) => cajaM3(garaje, 0.8, 0.1, 64, matAmarilloPiso, x, base + 0.05, 2, false));
  cajaM3(garaje, 42.8, 0.1, 0.8, matAmarilloPiso, 0, base + 0.05, -30, false);
  // Franja de precaución en la entrada
  const nFranjas = 16;
  const wFranja = ancho / nFranjas;
  for (let i = 0; i < nFranjas; i++) {
    cajaM3(
      garaje, wFranja, 0.25, 2, i % 2 === 0 ? matAmbar : matNegro,
      -ancho / 2 + wFranja * (i + 0.5), base + 0.12, fondo / 2 - 1.2, false
    );
  }

  // ---------- Paredes ----------
  // Pared trasera + zócalo + franja ámbar
  cajaM3(garaje, ancho, alto, t, matParedM3, 0, base + alto / 2, -fondo / 2 + t / 2);
  cajaM3(garaje, ancho - 2 * t, 9, 0.5, matZocaloM3, 0, base + 4.5, -fondo / 2 + t + 0.25, false);
  cajaM3(garaje, ancho - 2 * t, 1.2, 0.5, matAmbar, 0, base + 10, -fondo / 2 + t + 0.25, false);

  // Paredes laterales con ventana
  const zV = -6;      // centro de la ventana (en Z)
  const wV = 26;      // ancho de la ventana
  const yV0 = 16;     // altura inferior de la ventana
  const yV1 = 30;     // altura superior de la ventana
  [-1, 1].forEach((s) => {
    const xW = s * (ancho / 2 - t / 2);
    cajaM3(garaje, t, yV0, fondo, matParedM3, xW, base + yV0 / 2, 0);
    cajaM3(garaje, t, alto - yV1, fondo, matParedM3, xW, base + (yV1 + alto) / 2, 0);
    const zA = -fondo / 2;
    const zB = zV - wV / 2;
    const zC = zV + wV / 2;
    const zD = fondo / 2;
    cajaM3(garaje, t, yV1 - yV0, zB - zA, matParedM3, xW, base + (yV0 + yV1) / 2, (zA + zB) / 2);
    cajaM3(garaje, t, yV1 - yV0, zD - zC, matParedM3, xW, base + (yV0 + yV1) / 2, (zC + zD) / 2);
    // Vidrio y marco de la ventana
    cajaM3(garaje, 0.3, yV1 - yV0, wV, matVidrio, xW, base + (yV0 + yV1) / 2, zV, false);
    cajaM3(garaje, t + 0.6, 0.9, wV, matMarco, xW, base + yV0, zV, false);
    cajaM3(garaje, t + 0.6, 0.9, wV, matMarco, xW, base + yV1, zV, false);
    cajaM3(garaje, t + 0.6, yV1 - yV0, 0.9, matMarco, xW, base + (yV0 + yV1) / 2, zV - wV / 2, false);
    cajaM3(garaje, t + 0.6, yV1 - yV0, 0.9, matMarco, xW, base + (yV0 + yV1) / 2, zV + wV / 2, false);
    cajaM3(garaje, t + 0.6, yV1 - yV0, 0.7, matMarco, xW, base + (yV0 + yV1) / 2, zV, false);
    cajaM3(garaje, t + 0.6, 0.7, wV, matMarco, xW, base + (yV0 + yV1) / 2, zV, false);
    // Zócalo interior
    cajaM3(garaje, 0.5, 9, fondo - t, matZocaloM3, s * (ancho / 2 - t - 0.25), base + 4.5, t / 2, false);
  });

  // ---------- Frente: columnas, dintel con letrero y puerta enrollable levantada ----------
  [-1, 1].forEach((s) => {
    const xC = s * (ancho / 2 - 2);
    cajaM3(garaje, 4, alto, 4, matAcero, xC, base + alto / 2, fondo / 2 - 2);
    cajaM3(garaje, 4.4, 3, 4.4, matAmbar, xC, base + 3, fondo / 2 - 2, false);
    cajaM3(garaje, 4.4, 3, 4.4, matAmbar, xC, base + 9, fondo / 2 - 2, false);
    // Rieles de la puerta
    cajaM3(garaje, 1.4, alto - 8, 1.2, matAcero2, s * (ancho / 2 - 6.5), base + (alto - 8) / 2, fondo / 2 - 4.5, false);
  });
  cajaM3(garaje, ancho, 8, 3, matParedM3, 0, base + alto - 4, fondo / 2 - 1.5);
  const letrero = cajaM3(
    garaje, 44, 5.5, 0.6,
    new THREE.MeshStandardMaterial({ map: crearTexturaLetreroGarajeM3(), roughness: 0.4 }),
    0, base + alto - 4, fondo / 2 + 0.3, false
  );
  letrero.receiveShadow = false;
  // Cortina de la puerta enrollable (casi toda enrollada arriba)
  cajaM3(garaje, ancho - 12, 6, 0.8, matPersiana, 0, base + alto - 11, fondo / 2 - 4.5, false);

  // ---------- Techo ----------
  cajaM3(garaje, ancho + 4, 2, fondo + 4, matTechoM3, 0, base + alto + 1, 0);
  cajaM3(garaje, ancho + 4.6, 0.8, fondo + 4.6, matTechoTapa, 0, base + alto + 2.4, 0);

  // ---------- Iluminación: 2 lámparas fluorescentes ----------
  const matTubo = new THREE.MeshStandardMaterial({ color: '#fef9c3', emissive: '#fef08a', emissiveIntensity: 2.4 });
  [-14, 18].forEach((z) => {
    cajaM3(garaje, 34, 0.6, 2.2, matTubo, 0, base + alto - 0.4, z, false);
    const luz = new THREE.PointLight('#fffbeb', 850, 90, 2);
    luz.position.set(0, base + alto - 4, z);
    garaje.add(luz);
  });

  // ---------- Mesa de trabajo con tablero de herramientas ----------
  const zBanco = -fondo / 2 + t + 5;
  cajaM3(
    garaje, 30, 16, 0.6,
    new THREE.MeshStandardMaterial({ map: crearTexturaTableroHerramientasM3(), roughness: 0.7 }),
    -26, base + 26, -fondo / 2 + t + 0.3, false
  );
  cajaM3(garaje, 36, 1.6, 10, matMadera, -26, base + 13, zBanco);
  [[-16.5, -3.5], [16.5, -3.5], [-16.5, 3.5], [16.5, 3.5]].forEach(([dx, dz]) => {
    cajaM3(garaje, 1.8, 12.2, 1.8, matAcero, -26 + dx, base + 6.1, zBanco + dz);
  });
  cajaM3(garaje, 32, 0.8, 8, matAcero, -26, base + 5, zBanco);
  // Caja de herramientas, tornillo de banco y tarjetas micro:bit sobre la mesa
  cajaM3(garaje, 10, 4.5, 5, matRojo, -36, base + 16.05, zBanco);
  cajaM3(garaje, 6, 0.6, 0.6, matNegro, -36, base + 18.6, zBanco, false);
  cajaM3(garaje, 5, 3, 4, matAcero2, -14, base + 15.3, zBanco);
  cajaM3(garaje, 4, 0.4, 3.2, matNegro, -25, base + 14, zBanco - 1, false);
  cajaM3(garaje, 4, 0.4, 3.2, matNegro, -22, base + 14, zBanco + 1.5, false);
  cajaM3(garaje, 4, 0.12, 0.8, matAmbar, -25, base + 14.25, zBanco - 1 + 1.2, false);
  cajaM3(garaje, 4, 0.12, 0.8, matAmbar, -22, base + 14.25, zBanco + 1.5 + 1.2, false);

  // ---------- Estante con cajas ----------
  const zEst = -fondo / 2 + t + 4.5;
  [12.5, 41.5].forEach((x) => cajaM3(garaje, 1.4, 30, 1.4, matAcero, x, base + 15, zEst));
  [8, 17, 26].forEach((y) => cajaM3(garaje, 30, 0.8, 7, matAcero2, 27, base + y, zEst));
  [
    [17, 8, 6, 5, 5, matCarton], [24, 8, 7, 4, 5, matCarton2], [34, 8, 8, 6, 5, matCarton],
    [18, 17, 8, 5, 5, matCarton2], [27, 17, 6, 6, 5, matCarton], [36, 17, 7, 4, 5, matCarton2],
    [20, 26, 7, 6, 5, matCarton], [31, 26, 9, 5, 5, matCarton2]
  ].forEach(([x, y, w, h, d, mat]) => cajaM3(garaje, w, h, d, mat, x, base + y + 0.4 + h / 2, zEst));
  // Latas de aceite en el estante
  [[39, 26], [41, 17]].forEach(([x, y]) => {
    const lata = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 3.4, 16), matAmbar);
    lata.position.set(x, base + y + 0.4 + 1.7, zEst);
    lata.castShadow = true;
    garaje.add(lata);
  });

  // ---------- Pila de llantas, barril y extintor ----------
  const matNeumatico = new THREE.MeshStandardMaterial({ color: '#0b0f19', roughness: 0.85 });
  for (let k = 0; k < 3; k++) {
    const llanta = new THREE.Mesh(new THREE.TorusGeometry(4.6, 1.9, 14, 28), matNeumatico);
    llanta.rotation.x = Math.PI / 2;
    llanta.position.set(37, base + 1.9 + k * 3.8, 17);
    llanta.castShadow = true;
    llanta.receiveShadow = true;
    garaje.add(llanta);
  }
  const rin = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 0.4, 24), matAcero2);
  rin.position.set(37, base + 1.9 + 2 * 3.8 + 1.4, 17);
  garaje.add(rin);

  const barril = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 9, 22), matAzul);
  barril.position.set(38, base + 4.5, -22);
  barril.castShadow = true;
  barril.receiveShadow = true;
  garaje.add(barril);
  [2, 7].forEach((y) => {
    const aro = new THREE.Mesh(new THREE.CylinderGeometry(3.75, 3.75, 0.6, 22), matAcero2);
    aro.position.set(38, base + y, -22);
    garaje.add(aro);
  });

  const extintor = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 7, 16), matRojo);
  extintor.position.set(ancho / 2 - t - 1.6, base + 13, 30);
  extintor.castShadow = true;
  garaje.add(extintor);
  cajaM3(garaje, 1.2, 1.4, 1.2, matNegro, ancho / 2 - t - 1.6, base + 17.2, 30, false);

  // ---------- Gabinete rodante de herramientas (lado izquierdo) ----------
  cajaM3(garaje, 9, 18, 12, matRojo, -ancho / 2 + t + 4.5, base + 9, 18);
  [4, 9, 14].forEach((y) => {
    cajaM3(garaje, 0.4, 0.4, 10.6, matNegro, -ancho / 2 + t + 9.2, base + y, 18, false);
    cajaM3(garaje, 0.6, 0.6, 3.2, matAcero2, -ancho / 2 + t + 9.4, base + y + 1.6, 18, false);
  });

  // ---------- Reloj en la pared trasera ----------
  const relojCara = new THREE.Mesh(
    new THREE.CylinderGeometry(3.6, 3.6, 0.5, 28),
    new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 })
  );
  relojCara.rotation.x = Math.PI / 2;
  relojCara.position.set(2, base + 30, -fondo / 2 + t + 0.3);
  garaje.add(relojCara);
  cajaM3(garaje, 0.4, 2.6, 0.2, matNegro, 2, base + 30.9, -fondo / 2 + t + 0.65, false);
  cajaM3(garaje, 2.2, 0.4, 0.2, matNegro, 3, base + 30, -fondo / 2 + t + 0.65, false);

  // Textura de block con tamaño real (8 x 4 unidades por bloque) en todas las paredes
  garaje.traverse((o) => {
    if (o.isMesh && o.material === matParedM3) ajustarUVsMundo(o.geometry, 16);
  });

  return garaje;
}

// Textura de paredes de block (aparejo trabado)
function crearTexturaBloquesM3() {
  const T = 512;
  const c = document.createElement('canvas');
  c.width = T; c.height = T;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6b7788';   // mortero
  ctx.fillRect(0, 0, T, T);
  const bw = 256, bh = 128;
  for (let f = 0; f < 4; f++) {
    const off = (f % 2) * (bw / 2);
    for (let col = -1; col < 3; col++) {
      const x = col * bw + off, y = f * bh;
      ctx.fillStyle = `hsl(212, 14%, ${57 + Math.random() * 9}%)`;
      ctx.fillRect(x + 4, y + 4, bw - 8, bh - 8);
      ctx.fillStyle = 'rgba(255,255,255,0.20)';   // bisel superior
      ctx.fillRect(x + 4, y + 4, bw - 8, 4);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';         // sombra inferior
      ctx.fillRect(x + 4, y + bh - 8, bw - 8, 4);
      for (let i = 0; i < 160; i++) {             // poros del concreto
        ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(30,40,55,0.13)';
        ctx.fillRect(x + 6 + Math.random() * (bw - 14), y + 6 + Math.random() * (bh - 14), 2, 2);
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = renderizador.capabilities.getMaxAnisotropy();
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Figuras del micro:bit (según las imágenes de referencia). 1 = LED encendido
const FORMAS_MICROBIT_M3 = {
  feliz: [
    [0, 0, 0, 0, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [1, 0, 0, 0, 1],
    [0, 1, 1, 1, 0]
  ],
  triste: [
    [0, 0, 0, 0, 0],
    [0, 1, 0, 1, 0],
    [0, 0, 0, 0, 0],
    [0, 1, 1, 1, 0],
    [1, 0, 0, 0, 1]
  ],
  corazon: [
    [0, 1, 0, 1, 0],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 0, 1, 0, 0]
  ],
  fantasma: [
    [0, 1, 1, 1, 0],
    [1, 0, 1, 0, 1],
    [1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1],
    [1, 0, 1, 0, 1]
  ],
  calavera: [
    [0, 1, 1, 1, 0],
    [1, 0, 1, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 0],
    [0, 1, 1, 1, 0]
  ],
  // Mano que hace la seña de "te amo" (pulgar, índice y meñique arriba)
  amor: [
    [0, 1, 0, 0, 1],
    [0, 1, 0, 0, 1],
    [1, 1, 1, 1, 1],
    [0, 1, 1, 1, 1],
    [0, 0, 1, 1, 0]
  ]
};

const contenidoMesa3 = new THREE.Group();
contenidoMesa3.position.set(0, ALTO_MESA + 0.05, 0);
mesa3.add(contenidoMesa3);

// ---------- Garaje centrado sobre la mesa ----------
const garajeM3 = crearGarajeM3();
garajeM3.position.set(0, 0, 0);
contenidoMesa3.add(garajeM3);

// ---------- Cutebot grande y detallado dentro del garaje (reutiliza tu mismo Cutebot) ----------
const robotM3 = crearCutebotDetallado(false);
const cutebotM3 = robotM3.cutebot;

// ================= INTERACCIÓN CUTEBOT MESA 3 =================

const rotacionBaseCutebotM3 =
    -THREE.MathUtils.degToRad(24);

let rotacionObjetivoCutebotM3 =
    rotacionBaseCutebotM3;

let ladoGiroCutebotM3 = false;

const ANCHO_ROBOT_M3 = 32;
let cajaRobot = new THREE.Box3().setFromObject(cutebotM3);
const escalaRobotM3 = ANCHO_ROBOT_M3 / cajaRobot.getSize(new THREE.Vector3()).x;
cutebotM3.scale.setScalar(escalaRobotM3);
// Ligeramente girado hacia la izquierda, como se modelan los autos (vista 3/4)
cutebotM3.rotation.y = -THREE.MathUtils.degToRad(24);
cutebotM3.updateMatrixWorld(true);
cajaRobot = new THREE.Box3().setFromObject(cutebotM3);
const centroRobot = cajaRobot.getCenter(new THREE.Vector3());
// Centrado en el garaje y apoyado sobre su piso
cutebotM3.position.set(-centroRobot.x, G_BASE - cajaRobot.min.y, -centroRobot.z);
contenidoMesa3.add(cutebotM3);

// Señalamiento para descubrir el movimiento interactivo del Cutebot.
const senalMesa3 = crearSenalamientoTocar(
  '¡DA CLIC EN EL CUTEBOT!',
  'Haz clic para verlo girar y moverse',
  43
);
senalMesa3.position.set(0, G_ALTO + 18, -2);
contenidoMesa3.add(senalMesa3);

// ---------- Faros LED con brillo de luz real ----------
function crearTexturaBrilloM3() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function crearTexturaHazM3() {
  // Degradado a lo largo del cono: intenso en el faro y se desvanece al alejarse
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const texBrilloM3 = crearTexturaBrilloM3();
const matNucleoM3 = new THREE.SpriteMaterial({
  map: texBrilloM3, transparent: true, blending: THREE.AdditiveBlending,
  depthWrite: false, toneMapped: false, fog: false
});
const matHaloM3 = new THREE.SpriteMaterial({
  map: texBrilloM3, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending,
  depthWrite: false, toneMapped: false, fog: false
});
const matHazM3 = new THREE.MeshBasicMaterial({
  map: crearTexturaHazM3(), transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending,
  depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false
});

// El haz llega hasta la orilla de la mesa y se desvanece (no flota fuera de ella)
const zFaroM3 = cutebotM3.position.z + 0.96 * escalaRobotM3;
const largoHazM3 = THREE.MathUtils.clamp(PROF_MESA / 2 - zFaroM3 + 4, 18, 44);

const spotsFarosM3 = [];
[-0.38, 0.38].forEach((x) => {
  // Pivote con escala inversa: así el brillo y el haz se miden en unidades reales de la mesa
  const pivote = new THREE.Group();
  pivote.position.set(x, 0.47, 0.96);
  pivote.scale.setScalar(1 / escalaRobotM3);
  pivote.rotation.x = 0.07; // el haz baja un poquito hacia el piso
  cutebotM3.add(pivote);

  const halo = new THREE.Sprite(matHaloM3);
  halo.scale.set(50, 50, 1);
  pivote.add(halo);

  const nucleo = new THREE.Sprite(matNucleoM3);
  nucleo.scale.set(16, 16, 1);
  pivote.add(nucleo);

  const geoHaz = new THREE.ConeGeometry(largoHazM3 * 0.36, largoHazM3, 32, 1, true);
  geoHaz.translate(0, -largoHazM3 / 2, 0); // vértice del cono en el faro
  const haz = new THREE.Mesh(geoHaz, matHazM3);
  haz.rotation.x = -Math.PI / 2; // abre hacia el frente (+Z)
  haz.renderOrder = 2;
  pivote.add(haz);

  // Luz real que ilumina el piso del garaje, la mesa y las paredes
  const luz = new THREE.SpotLight(0xff2020, 3500, 140, Math.PI / 5, 0.65, 2);
  luz.position.set(x, 0.47, 0.96);
  const objetivo = new THREE.Object3D();
  objetivo.position.set(x * 0.5, -0.05, 6);
  cutebotM3.add(objetivo);
  luz.target = objetivo;
  cutebotM3.add(luz);
  spotsFarosM3.push(luz);
});

const COLOR_BLANCO_M3 = new THREE.Color(0xffffff);
const _colorTmpM3 = new THREE.Color();
function setColorFarosM3(hex) {
  const color = _colorTmpM3.set(hex).clone();
  const lente = robotM3.matFaroBlancoRGB;
  lente.color.copy(COLOR_BLANCO_M3).lerp(color, 0.25);
  lente.emissive.copy(color).lerp(COLOR_BLANCO_M3, 0.3);
  lente.emissiveIntensity = 4.5;
  matNucleoM3.color.copy(color).lerp(COLOR_BLANCO_M3, 0.55);
  matHaloM3.color.copy(color);
  matHazM3.color.copy(color);
  spotsFarosM3.forEach((l) => l.color.copy(color));
  robotM3.matLedInferior.color.copy(color);
}

// ---------- Matriz LED 5x5 del micro:bit del Cutebot ----------
function setFormaMicrobitM3(forma) {
  const patron = FORMAS_MICROBIT_M3[forma] || FORMAS_MICROBIT_M3.feliz;
  for (let r = 0; r < 5; r++) {
    for (let c = 0; c < 5; c++) {
      robotM3.ledsMatriz[r * 5 + c].color.set(patron[r][c] === 1 ? 0xff4040 : 0x3a1515);
    }
  }
}

setColorFarosM3('#ff2020');
setFormaMicrobitM3('feliz');

// ---------- Menú de la Mesa 3 (mismo estilo que los de las mesas 1 y 2) ----------
const btnMenuMesa3 = document.getElementById('btn-menu-mesa3');
const panelMesa3 = document.getElementById('panel-mesa3');
const btnCerrarMesa3 = document.getElementById('cerrar-panel-mesa3');

btnMenuMesa3?.addEventListener('click', () => {
  if (!panelMesa3 || !btnMenuMesa3) return;
  const abrir = panelMesa3.classList.contains('panel-oculto');
  panelMesa3.classList.toggle('panel-oculto', !abrir);
  btnMenuMesa3.classList.toggle('activo', abrir);
  if (abrir) irAVista('mesa3');
});

btnCerrarMesa3?.addEventListener('click', () => {
  panelMesa3?.classList.add('panel-oculto');
  btnMenuMesa3?.classList.remove('activo');
});

document.querySelectorAll('#selector-color-faros-m3 .btn-faro-m3').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#selector-color-faros-m3 .btn-faro-m3').forEach((b) => b.classList.remove('activo'));
    btn.classList.add('activo');
    setColorFarosM3(btn.dataset.color);
  });
});

document.querySelectorAll('#selector-forma-microbit-m3 .btn-forma-m3').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#selector-forma-microbit-m3 .btn-forma-m3').forEach((b) => b.classList.remove('activo'));
    btn.classList.add('activo');
    setFormaMicrobitM3(btn.dataset.forma);
  });
});

// El botón "Explorar" de la Mesa 3 sigue a su mesa igual que los de las mesas 1 y 2
function actualizarBotonMesa3EnAnimar() {
  if (!btnMenuMesa3) return;
  const posM3 = new THREE.Vector3(POS_MESA_3_X, 0, PROF_MESA / 2 + 8).project(camara);
  btnMenuMesa3.style.left = `${(posM3.x * 0.5 + 0.5) * window.innerWidth}px`;
  btnMenuMesa3.style.top = `${Math.min((-posM3.y * 0.5 + 0.5) * window.innerHeight + 18, window.innerHeight - 54)}px`;
  btnMenuMesa3.style.bottom = 'auto';
}