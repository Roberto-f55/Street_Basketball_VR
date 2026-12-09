const LARGO = 28;                 // largo de la cancha (igual que en court.js)
export const ALTURA_ARO = 3.05;   // altura reglamentaria del aro
export const RADIO_ARO = 0.225;   // aro de 45 cm de diametro
export const TABLERO = { ancho: 1.8, alto: 1.05, abajo: 2.9 }; // medidas del tablero

// Crea una canasta en cada fondo.
// Devuelve un array con los datos de cada canasta (centro del aro, posicion del
// tablero...). La fisica los usa para los rebotes y para contar puntos.
export function crearCanastas(scene) {
  const canastas = [];
  [-1, 1].forEach((lado) => {
    canastas.push(crearCanasta(scene, lado));
  });
  return canastas;
}

// lado = -1 (fondo, z negativa) o 1 (delante, z positiva)
function crearCanasta(scene, lado) {
  const fondo = lado * (LARGO / 2);   // linea de fondo
  const haciaDentro = -lado;          // direccion hacia el centro de la cancha

  const canasta = new THREE.Group();

  // ---------- Poste (detras de la linea de fondo) ----------
  const metal = new THREE.MeshStandardMaterial({ color: 0x333a40, metalness: 0.6, roughness: 0.4 });
  const zPoste = fondo - haciaDentro * 1.0;
  const poste = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.4, 16), metal);
  poste.position.set(0, 1.7, zPoste);
  canasta.add(poste);

  // ---------- Tablero (1,80 x 1,05 m, a 1,20 m dentro de la linea de fondo) ----------
  const zTablero = fondo + haciaDentro * 1.2;

  // Brazo que une el poste con el tablero
  const largoBrazo = Math.abs(zTablero - zPoste);
  const brazo = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, largoBrazo), metal);
  brazo.position.set(0, 3.3, (zTablero + zPoste) / 2);
  canasta.add(brazo);

  const tablero = new THREE.Mesh(
    new THREE.BoxGeometry(TABLERO.ancho, TABLERO.alto, 0.05),
    new THREE.MeshStandardMaterial({
      map: texturaTablero(),
      transparent: true,
      opacity: 0.9,
    })
  );
  tablero.position.set(0, TABLERO.abajo + TABLERO.alto / 2, zTablero);
  canasta.add(tablero);

  // ---------- Aro (TorusGeometry) ----------
  const zAro = fondo + haciaDentro * 1.575;
  const aro = new THREE.Mesh(
    new THREE.TorusGeometry(RADIO_ARO, 0.012, 8, 32),
    new THREE.MeshStandardMaterial({ color: 0xff5a1f })
  );
  aro.rotation.x = -Math.PI / 2; // tumbado, en horizontal
  aro.position.set(0, ALTURA_ARO, zAro);
  canasta.add(aro);

  // Pieza que une el aro con el tablero
  const soporte = new THREE.Mesh(
    new THREE.BoxGeometry(0.05, 0.03, Math.abs(zAro - zTablero) - RADIO_ARO),
    aro.material
  );
  soporte.position.set(0, ALTURA_ARO, (zTablero + (zAro - haciaDentro * RADIO_ARO)) / 2);
  canasta.add(soporte);

  // ---------- Red (cono abierto en modo wireframe) ----------
  const red = new THREE.Mesh(
    new THREE.CylinderGeometry(RADIO_ARO, RADIO_ARO * 0.6, 0.4, 12, 4, true),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true })
  );
  red.position.set(0, ALTURA_ARO - 0.2, zAro);
  canasta.add(red);

  scene.add(canasta);

  return {
    aro: new THREE.Vector3(0, ALTURA_ARO, zAro), // centro del aro
    zTablero: zTablero,                          // cara del tablero
    haciaDentro: haciaDentro,                    // hacia donde mira el tablero
  };
}

// Tablero blanco con el borde y el cuadrado rojos, dibujado en un canvas
function texturaTablero() {
  const canvas = document.createElement("canvas");
  canvas.width = 360;   // 1,80 m -> 200 px por metro
  canvas.height = 210;  // 1,05 m
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.strokeStyle = "#d62828";
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);  // borde
  ctx.lineWidth = 8;
  ctx.strokeRect(121, 90, 118, 90);                              // cuadrado (59 x 45 cm)

  return new THREE.CanvasTexture(canvas);
}