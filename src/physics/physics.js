import { RADIO_BALON } from "../world/balls.js";
import { RADIO_ARO, TABLERO } from "../world/hoop.js";

const GRAVEDAD = 9.8;            // m/s^2
const REBOTE_SUELO = 0.65;       // cuanta velocidad conserva al botar (0..1)
const ROZAMIENTO_SUELO = 0.85;   // frena el balon al rodar
const REBOTE_TABLERO = 0.6;
const REBOTE_ARO = 0.5;
const IMPULSO_LANZAMIENTO = 1.3; // multiplica la velocidad de la mano al soltar
const SEGUNDOS_PARA_VOLVER = 2;  // tiempo parado en el suelo antes de volver al carro
const DISTANCIA_TRIPLE = 6.75;

// ---------- Velocidad de las manos ----------
// Cada frame miramos cuanto se ha movido el mando. Asi, al soltar el balon,
// sabemos a que velocidad iba la mano y se lo pasamos al balon.
export function actualizarManos(mandos, dt) {
  mandos.forEach((mando) => {
    const pos = new THREE.Vector3();
    mando.getWorldPosition(pos);

    if (!mando.userData.anterior) {
      mando.userData.anterior = pos.clone();
      mando.userData.velocidad = new THREE.Vector3();
      return;
    }
    // velocidad instantanea = desplazamiento / tiempo
    const instantanea = pos.clone().sub(mando.userData.anterior).divideScalar(dt);
    // la suavizamos un poco para que un frame raro no estropee el tiro
    mando.userData.velocidad.lerp(instantanea, 0.5);
    mando.userData.anterior.copy(pos);
  });
}

// ---------- Lanzar ----------
// Se llama al soltar el gatillo con un balon en la mano
export function lanzar(balon, mando) {
  balon.userData.velocidad
    .copy(mando.userData.velocidad || new THREE.Vector3())
    .multiplyScalar(IMPULSO_LANZAMIENTO);
  balon.userData.enVuelo = true;
  balon.userData.tiempoQuieto = 0;
  balon.userData.contado = false;
  // Desde donde se lanza (para saber si es triple)
  balon.userData.desde = balon.position.clone();
  balon.userData.anterior.copy(balon.position);
}

// Coger un balon: deja de moverse por fisica
export function coger(balon) {
  balon.userData.enVuelo = false;
  balon.userData.velocidad.set(0, 0, 0);
}

// ---------- Actualizar todos los balones ----------
// alEncestar(puntos) se llama cada vez que un balon entra por un aro
export function actualizarBalones(balones, canastas, dt, alEncestar) {
  balones.forEach((balon) => {
    const d = balon.userData;
    if (!d.enVuelo) return; // en el carro o en la mano: no hacemos nada

    d.anterior.copy(balon.position);

    // Gravedad y movimiento
    d.velocidad.y -= GRAVEDAD * dt;
    balon.position.addScaledVector(d.velocidad, dt);

    // Giro del balon segun hacia donde va (solo estetico)
    balon.rotation.x += d.velocidad.z * dt * 3;
    balon.rotation.z -= d.velocidad.x * dt * 3;

    canastas.forEach((canasta) => {
      chocarTablero(balon, canasta);
      chocarAro(balon, canasta);
      comprobarCanasta(balon, canasta, alEncestar);
    });

    chocarSuelo(balon, dt);

    // Si se queda parado un rato, o se va muy lejos, vuelve al carro
    const lejos = Math.abs(balon.position.x) > 14 || Math.abs(balon.position.z) > 20;
    if (d.tiempoQuieto > SEGUNDOS_PARA_VOLVER || lejos) volverAlCarro(balon);
  });
}

function chocarSuelo(balon, dt) {
  const d = balon.userData;
  if (balon.position.y < RADIO_BALON) {
    balon.position.y = RADIO_BALON;
    if (d.velocidad.y < 0) d.velocidad.y = -d.velocidad.y * REBOTE_SUELO;
    // si el bote es muy pequeño, deja de botar
    if (d.velocidad.y < 0.3) d.velocidad.y = 0;
    d.velocidad.x *= ROZAMIENTO_SUELO;
    d.velocidad.z *= ROZAMIENTO_SUELO;
  }
  // Contamos cuanto tiempo lleva casi parado en el suelo
  const enSuelo = balon.position.y <= RADIO_BALON + 0.01;
  if (enSuelo && d.velocidad.length() < 0.3) d.tiempoQuieto += dt;
  else d.tiempoQuieto = 0;
}

// El tablero es un plano vertical: si el balon lo atraviesa, rebota hacia atras
function chocarTablero(balon, canasta) {
  const p = balon.position;
  const v = balon.userData.velocidad;
  const dentroX = Math.abs(p.x) < TABLERO.ancho / 2;
  const dentroY = p.y > TABLERO.abajo && p.y < TABLERO.abajo + TABLERO.alto;
  if (!dentroX || !dentroY) return;

  // distancia del centro del balon a la cara del tablero (positiva = lado de la cancha)
  const dist = (p.z - canasta.zTablero) * canasta.haciaDentro;
  const vaHaciaTablero = v.z * canasta.haciaDentro < 0;
  if (vaHaciaTablero && dist < RADIO_BALON + 0.025 && dist > -0.2) {
    v.z = -v.z * REBOTE_TABLERO;
    p.z = canasta.zTablero + canasta.haciaDentro * (RADIO_BALON + 0.025);
  }
}

// El aro es un circulo: buscamos su punto mas cercano al balon y,
// si el balon lo toca, lo empujamos hacia fuera y rebota
function chocarAro(balon, canasta) {
  const p = balon.position;
  const v = balon.userData.velocidad;
  const c = canasta.aro;

  // Direccion horizontal desde el centro del aro hasta el balon
  const horizontal = new THREE.Vector3(p.x - c.x, 0, p.z - c.z);
  if (horizontal.lengthSq() < 1e-6) return;
  horizontal.normalize();

  // Punto del aro mas cercano al balon
  const puntoAro = c.clone().addScaledVector(horizontal, RADIO_ARO);
  const normal = p.clone().sub(puntoAro);
  const dist = normal.length();
  const radioChoque = RADIO_BALON + 0.012; // radio del balon + grosor del aro

  if (dist < radioChoque && dist > 1e-6) {
    normal.divideScalar(dist);
    // sacamos el balon del aro
    p.copy(puntoAro).addScaledVector(normal, radioChoque);
    // reflejamos la parte de la velocidad que va contra el aro
    const contra = v.dot(normal);
    if (contra < 0) v.addScaledVector(normal, -(1 + REBOTE_ARO) * contra);
  }
}

// Canasta = el balon cruza la altura del aro de arriba abajo, por dentro del aro
function comprobarCanasta(balon, canasta, alEncestar) {
  const d = balon.userData;
  if (d.contado) return;
  const y = canasta.aro.y;
  const cruzaHaciaAbajo = d.anterior.y >= y && balon.position.y < y;
  if (!cruzaHaciaAbajo) return;

  const dx = balon.position.x - canasta.aro.x;
  const dz = balon.position.z - canasta.aro.z;
  if (Math.sqrt(dx * dx + dz * dz) < RADIO_ARO) {
    d.contado = true;
    // Triple si se lanzo desde mas de 6,75 m del aro (medido en el suelo)
    const desde = d.desde || balon.position;
    const distTiro = Math.hypot(desde.x - canasta.aro.x, desde.z - canasta.aro.z);
    alEncestar(distTiro > DISTANCIA_TRIPLE ? 3 : 2);
  }
}

export function volverAlCarro(balon) {
  const d = balon.userData;
  d.enVuelo = false;
  d.velocidad.set(0, 0, 0);
  d.tiempoQuieto = 0;
  balon.rotation.set(0, 0, 0);
  balon.position.copy(d.casa);
}