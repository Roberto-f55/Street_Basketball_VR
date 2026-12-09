import { GLTFLoader } from "https://unpkg.com/three@0.126.0/examples/jsm/loaders/GLTFLoader.js";

export const RADIO_BALON = 0.12; // un balon real mide unos 24 cm de diametro

// Donde esta el carro (a la derecha del punto de inicio del jugador)
const CARRO = { x: 1.0, z: -7.4, alto: 0.9, largo: 1.5, fondo: 0.4 };
const NUM_BALONES = 5;

// Crea el carro y los balones. Cada balon se mete en "objects" para poder
// agarrarlo, y guarda en userData su sitio en el carro para volver a el.
export function crearBalones(scene, objects) {
  crearCarro(scene);

  new GLTFLoader().load("./resources/basket_ball.glb", (gltf) => {
    const modelo = gltf.scene;

    // No sabemos a que escala viene el modelo: lo medimos y lo ajustamos
    const caja = new THREE.Box3().setFromObject(modelo);
    const medidas = new THREE.Vector3();
    caja.getSize(medidas);
    const escala = (RADIO_BALON * 2) / Math.max(medidas.x, medidas.y, medidas.z);
    modelo.scale.setScalar(escala);

    // Centramos el modelo en su origen (por si el pivote no esta en el centro)
    const centro = new THREE.Vector3();
    caja.getCenter(centro);
    modelo.position.sub(centro.multiplyScalar(escala));

    for (let i = 0; i < NUM_BALONES; i++) {
      // Grupo contenedor: su posicion es el centro real del balon
      const balon = new THREE.Group();
      balon.add(modelo.clone());
      balon.name = "balon";

      // Sitio del balon en el carro (repartidos a lo largo)
      const separacion = CARRO.largo / NUM_BALONES;
      const x = CARRO.x - CARRO.largo / 2 + separacion * (i + 0.5);
      balon.userData.casa = new THREE.Vector3(x, CARRO.alto + RADIO_BALON, CARRO.z);

      // Datos para la fisica (physics.js)
      balon.userData.velocidad = new THREE.Vector3();
      balon.userData.anterior = new THREE.Vector3();
      balon.userData.enVuelo = false;   // false = quieto en el carro o en la mano
      balon.userData.tiempoQuieto = 0;

      balon.position.copy(balon.userData.casa);
      scene.add(balon);
      objects.push(balon);
    }
  });
}

// Carro: una bandeja con borde y cuatro patas
function crearCarro(scene) {
  const material = new THREE.MeshStandardMaterial({ color: 0x2b5ca8, metalness: 0.4, roughness: 0.5 });
  const carro = new THREE.Group();

  // Bandeja
  const bandeja = new THREE.Mesh(new THREE.BoxGeometry(CARRO.largo, 0.04, CARRO.fondo), material);
  bandeja.position.y = CARRO.alto - 0.02;
  carro.add(bandeja);

  // Bordes delante y detras para que "sujeten" los balones
  [-1, 1].forEach((s) => {
    const borde = new THREE.Mesh(new THREE.BoxGeometry(CARRO.largo, 0.08, 0.03), material);
    borde.position.set(0, CARRO.alto + 0.04, s * (CARRO.fondo / 2));
    carro.add(borde);
  });

  // Patas
  [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
    const pata = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, CARRO.alto, 8), material);
    pata.position.set(sx * (CARRO.largo / 2 - 0.05), CARRO.alto / 2, sz * (CARRO.fondo / 2 - 0.05));
    carro.add(pata);
  });

  carro.position.set(CARRO.x, 0, CARRO.z);
  scene.add(carro);
}