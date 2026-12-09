const ANCHO = 15; // metros (eje X)
const LARGO = 28; // metros (eje Z)

// Crea la cancha completa y la añade a la escena.
// Devuelve el plano del suelo (nos servira mas adelante para el teletransporte).
export function crearCancha(scene, textureLoader) {
  const suelo = crearSuelo(scene, textureLoader);
  crearLineas(scene);
  crearBordillo(scene);
  return suelo;
}

// ---------- Suelo ----------
function crearSuelo(scene, textureLoader) {
  // La ruta se resuelve respecto a index.html, no respecto a este archivo
  const textureGround = textureLoader.load("./resources/floor.jpg", (texture) => {
    texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
    texture.repeat.set(5, 9);
    // three.js lo limita solo al maximo que soporte el dispositivo
    texture.anisotropy = 16;
  });

  const materialGround = new THREE.MeshStandardMaterial({
    map: textureGround,
    // Tinte azulado que compensa el tono marron de la textura de asfalto
    // y la deja gris neutro, como el hormigon de la foto.
    // Mas claro: 0xc0d0ec  |  Mas oscuro: 0x90a0b8
    color: 0xa8b8d4,
  });

  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(ANCHO, LARGO),
    materialGround
  );
  plane.rotation.set(-Math.PI / 2, 0, 0);
  plane.receiveShadow = true;
  scene.add(plane);
  return plane;
}

// ---------- Lineas (dibujadas en un canvas, medidas FIBA) ----------
function crearLineas(scene) {
  const S = 70; // pixeles por metro
  const canvas = document.createElement("canvas");
  canvas.width = ANCHO * S;
  canvas.height = LARGO * S;
  const ctx = canvas.getContext("2d");

  // Pasa de metros (centro de la cancha = 0,0) a pixeles del canvas
  const px = (x) => (x + ANCHO / 2) * S;
  const pz = (z) => (z + LARGO / 2) * S;

  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 0.08 * S;

  // Perimetro
  ctx.strokeRect(px(-ANCHO / 2) + 3, pz(-LARGO / 2) + 3, ANCHO * S - 6, LARGO * S - 6);

  // Linea central y circulo central
  ctx.beginPath();
  ctx.moveTo(px(-ANCHO / 2), pz(0));
  ctx.lineTo(px(ANCHO / 2), pz(0));
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(px(0), pz(0), 1.8 * S, 0, Math.PI * 2);
  ctx.stroke();

  // Cada mitad: zona, tiro libre y triple
  // lado = -1 (fondo, z negativa) o 1 (delante, z positiva)
  [-1, 1].forEach((lado) => {
    const fondo = lado * (LARGO / 2);          // linea de fondo
    const haciaDentro = -lado;                 // direccion hacia el centro
    const aro = fondo + haciaDentro * 1.575;   // centro del aro

    // Zona (4,9 x 5,8 m)
    const zFinZona = fondo + haciaDentro * 5.8;
    ctx.strokeRect(px(-2.45), pz(Math.min(fondo, zFinZona)), 4.9 * S, 5.8 * S);

    // Semicirculo de tiro libre
    ctx.beginPath();
    if (lado === -1) ctx.arc(px(0), pz(zFinZona), 1.8 * S, 0, Math.PI);
    else ctx.arc(px(0), pz(zFinZona), 1.8 * S, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Triple: rectas en las esquinas + arco de 6,75 m
    const dz = Math.sqrt(6.75 * 6.75 - 6.6 * 6.6);
    const zCorte = aro + haciaDentro * dz;
    ctx.beginPath();
    ctx.moveTo(px(-6.6), pz(fondo));
    ctx.lineTo(px(-6.6), pz(zCorte));
    ctx.moveTo(px(6.6), pz(fondo));
    ctx.lineTo(px(6.6), pz(zCorte));
    ctx.stroke();

    const a = Math.atan2(dz, 6.6);
    ctx.beginPath();
    if (lado === -1) ctx.arc(px(0), pz(aro), 6.75 * S, a, Math.PI - a);
    else ctx.arc(px(0), pz(aro), 6.75 * S, Math.PI + a, Math.PI * 2 - a);
    ctx.stroke();
  });

  const texLineas = new THREE.CanvasTexture(canvas);
  texLineas.anisotropy = 16; // lineas lejanas nitidas

  const lineas = new THREE.Mesh(
    new THREE.PlaneGeometry(ANCHO, LARGO),
    new THREE.MeshStandardMaterial({
      map: texLineas,
      transparent: true,
      depthWrite: false,
    })
  );
  lineas.rotation.set(-Math.PI / 2, 0, 0);
  lineas.position.y = 0.01; // un pelin por encima del asfalto
  scene.add(lineas);
}

// ---------- Bordillo (disimula el corte con la foto) ----------
function crearBordillo(scene) {
  const materialBorde = new THREE.MeshStandardMaterial({ color: 0xdddddd });
  const alto = 0.15, grosor = 0.3;
  const mx = ANCHO / 2, mz = LARGO / 2;
  const bordes = [
    // [ancho, largo, x, z]
    [ANCHO + grosor * 2, grosor, 0, -mz - grosor / 2], // fondo
    [ANCHO + grosor * 2, grosor, 0,  mz + grosor / 2], // delante
    [grosor, LARGO, -mx - grosor / 2, 0],              // izquierda
    [grosor, LARGO,  mx + grosor / 2, 0],              // derecha
  ];
  bordes.forEach(([w, d, x, z]) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, alto, d), materialBorde);
    b.position.set(x, alto / 2, z);
    scene.add(b);
  });
}