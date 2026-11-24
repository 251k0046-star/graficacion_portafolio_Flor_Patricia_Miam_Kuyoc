import * as THREE from 'three'; 
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

//renderizar canvas
const canvas = document.querySelector('#canvas');

//crear la escena
const escena = new THREE.Scene();
escena.background = new THREE.Color(0x87CEEB);

//crear la cámara
const camara = new THREE.PerspectiveCamera(
    60, 
    window.innerWidth / window.innerHeight, 
    0.1, 
    1000
);

camara.position.set(0, 5, 12);

//crear el renderizador
const renderizador = new THREE.WebGLRenderer({canvas, antialias: true});
renderizador.setSize(window.innerWidth, window.innerHeight);
renderizador.setPixelRatio(window.devicePixelRatio);

renderizador.shadowMap.enabled = true;
renderizador.shadowMap.type = THREE.PCFShadowMap;

//luz ambiental

const luzAmbiental = new THREE.AmbientLight(0xffffff, 0.4);

escena.add(luzAmbiental);

const luzDireccional = new THREE.DirectionalLight(0xffffff, 0.8);
luzDireccional.position.set(5, 10, 2);
luzDireccional.castShadow = true;
luzDireccional.shadow.mapSize.width = 2048;
luzDireccional.shadow.mapSize.height = 2048;
luzDireccional.shadow.bias = -0.0005;
escena.add(luzDireccional);

const control = new OrbitControls(camara, renderizador.domElement);
control.enableDamping = true;
control.dampingFactor = 0.05;

const texturaLoader = new THREE.TextureLoader();


const geometriaCubo = new THREE.BoxGeometry(1, 1, 1);
const materialCubo = new THREE.MeshStandardMaterial({
    color: 0xBA9D8A,
    map: texturaLoader.load('https://threejs.org/examples/textures/crate.gif'),
    roughness: 0.7,
    metalness: 0.1
});
const cubo = new THREE.Mesh(geometriaCubo, materialCubo);
escena.add(cubo);
cubo.castShadow = true;


const pedestalArriba = 1.0;
const pedestalAbajo = 2.0;
const pedestalAltura = 0.8;
const separaciónPedestal = 0.8;
const pedestalSegmentos = 5;
const geometriaPedestal = new THREE.CylinderGeometry(pedestalArriba, pedestalAbajo, pedestalAltura, pedestalSegmentos);
const materialPedestal = new THREE.MeshStandardMaterial({color: 0x808080});
const pedestal = new THREE.Mesh(geometriaPedestal, materialPedestal);
pedestal.position.y = 0;
pedestal.castShadow = true;
pedestal.receiveShadow = true; //Recibir sombras
escena.add(pedestal);

const esferaRadio = 0.5;
const esferasegmentos = 32;
const geometriaEsfera = new THREE.SphereGeometry(esferaRadio, esferasegmentos, esferasegmentos);
const materialEsfera = new THREE.MeshStandardMaterial({color: 0xFFF28A});
const esfera = new THREE.Mesh(geometriaEsfera, materialEsfera);
esfera.position.y = 4.0;
esfera.castShadow = true;
esfera.receiveShadow = true; //Recibir sombras
escena.add(esfera);

cubo.position.y = 1 + separaciónPedestal;


const texturaPasto = texturaLoader.load('https://threejs.org/examples/textures/terrain/grasslight-big.jpg');
texturaPasto.wrapS = THREE.RepeatWrapping;
texturaPasto.wrapT = THREE.RepeatWrapping;
texturaPasto.repeat.set(10, 10);

const geometriaSuelo = new THREE.PlaneGeometry(30, 30);
const materialSuelo = new THREE.MeshStandardMaterial({
    map: texturaPasto,
    roughness: 0.9
});
const suelo = new THREE.Mesh(geometriaSuelo, materialSuelo);
suelo.rotation.x = -Math.PI / 2;
suelo.position.y = -0.1; // debajo de la base del pedestal
suelo.receiveShadow = true;
escena.add(suelo);

// árboles 
function crearArbol(x, z) {
    const arbol = new THREE.Group();

    const tronco = new THREE.Mesh(
        new THREE.CylinderGeometry(0.15, 0.22, 1.2, 8),
        new THREE.MeshStandardMaterial({ color: 0x6b4226, roughness: 0.9 })
    );
    tronco.position.y = 0.6;
    tronco.castShadow = true;
    tronco.receiveShadow = true;
    arbol.add(tronco);

    const copaAbajo = new THREE.Mesh(
        new THREE.ConeGeometry(0.9, 1.8, 8),
        new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.8 })
    );
    copaAbajo.position.y = 1.9;
    copaAbajo.castShadow = true;
    copaAbajo.receiveShadow = true;
    arbol.add(copaAbajo);

    const copaArriba = new THREE.Mesh(
        new THREE.ConeGeometry(0.65, 1.4, 8),
        new THREE.MeshStandardMaterial({ color: 0x40916c, roughness: 0.8 })
    );
    copaArriba.position.y = 2.9;
    copaArriba.castShadow = true;
    copaArriba.receiveShadow = true;
    arbol.add(copaArriba);

    arbol.position.set(x, -0.1, z);
    escena.add(arbol);
}

crearArbol(-3.2, -2.5);
crearArbol(3.5, -3.0);
crearArbol(-3.8, 2.2);
crearArbol(3.0, 2.5);


window.addEventListener('resize', () => {
    camara.aspect = window.innerWidth / window.innerHeight;
    camara.updateProjectionMatrix();
    renderizador.setSize(window.innerWidth, window.innerHeight);
    renderizador.setPixelRatio(window.devicePixelRatio);
});

function animar() {

    cubo.rotation.y += 0.01; 
    cubo.rotation.x += 0.01;
    esfera.rotation.x += 0.01;

    control.update();
    renderizador.render(escena, camara);
}
renderizador.setAnimationLoop(animar);