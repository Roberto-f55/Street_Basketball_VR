import { coger } from "../physics/physics.js";

const LARGO_RAYO = 10;
const VELOCIDAD_BALON = 10; // m/s al venir hacia la mano
const COLOR = { nada: 0xffcc00, balon: 0x33ff66, suelo: 0x33ccff };

export function crearRayo(scene, renderer, userRig, controllerL, objects, floor) {
  // getController (no getControllerGrip) da la direccion real en la que apunta
  // el mando. Con el "grip" el rayo sale torcido hacia arriba.
  const apuntador = renderer.xr.getController(0);
  userRig.add(apuntador);

  // Linea del rayo (como en el PDF)
  const linea = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, -1),
    ]),
    new THREE.LineBasicMaterial({ color: COLOR.nada })
  );
  linea.scale.z = LARGO_RAYO;
  apuntador.add(linea);

  // Circulo que marca el destino del teletransporte
  const marca = new THREE.Mesh(
    new THREE.RingGeometry(0.2, 0.26, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: COLOR.suelo })
  );
  marca.visible = false;
  scene.add(marca);

  const raycaster = new THREE.Raycaster();
  const tempMatrix = new THREE.Matrix4();
  let apuntado = null;        // { tipo: "balon" | "suelo", balon, punto }
  let balonViniendo = null;   // balon que vuela hacia la mano

  // Cada frame: miramos que toca el rayo y actualizamos color, largo y marca
  function actualizar(dt) {
    tempMatrix.identity().extractRotation(apuntador.matrixWorld);
    raycaster.ray.origin.setFromMatrixPosition(apuntador.matrixWorld);
    raycaster.ray.direction.set(0, 0, -1).applyMatrix4(tempMatrix);

    apuntado = null;
    const libres = objects.filter((b) => b.parent === scene && b !== balonViniendo);
    const hitBalon = raycaster.intersectObjects(libres, true)[0];
    const hitSuelo = raycaster.intersectObjects(floor)[0];

    if (hitBalon && hitBalon.distance < LARGO_RAYO) {
      // El rayo toca una pieza del modelo: subimos hasta el grupo del balon
      let balon = hitBalon.object;
      while (!objects.includes(balon)) balon = balon.parent;
      apuntado = { tipo: "balon", balon };
      linea.scale.z = hitBalon.distance;
    } else if (hitSuelo && hitSuelo.distance < LARGO_RAYO) {
      apuntado = { tipo: "suelo", punto: hitSuelo.point };
      linea.scale.z = hitSuelo.distance;
    } else {
      linea.scale.z = LARGO_RAYO;
    }

    linea.material.color.setHex(apuntado ? COLOR[apuntado.tipo] : COLOR.nada);
    marca.visible = !!apuntado && apuntado.tipo === "suelo";
    if (marca.visible) marca.position.copy(apuntado.punto).setY(0.02);

    // Si mientras venia lo ha cogido la otra mano, dejamos de moverlo
    if (balonViniendo && balonViniendo.parent !== scene) balonViniendo = null;

    // Balon volando hacia la mano
    if (balonViniendo) {
      const mano = new THREE.Vector3();
      controllerL.getWorldPosition(mano);
      const hacia = mano.sub(balonViniendo.position);
      const dist = hacia.length();
      if (dist < 0.15) {
        controllerL.attach(balonViniendo); // ya ha llegado: a la mano
        balonViniendo = null;
      } else {
        balonViniendo.position.addScaledVector(hacia.divideScalar(dist), Math.min(VELOCIDAD_BALON * dt, dist));
        balonViniendo.rotation.y += 10 * dt; // gira mientras viene
      }
    }
  }

  // Al pulsar el gatillo
  function disparar() {
    if (!apuntado || balonViniendo) return false;
    if (apuntado.tipo === "balon") {
      coger(apuntado.balon); // deja de moverse por fisica
      balonViniendo = apuntado.balon;
      return true; // avisamos de que viene un balon
    }
    // Teletransporte (anexo del PDF)
    userRig.position.x = apuntado.punto.x;
    userRig.position.z = apuntado.punto.z;
    return false;
  }

  return { actualizar, disparar };
}