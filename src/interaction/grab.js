import { RADIO_BALON } from "../world/balls.js";
import { lanzar, coger } from "../physics/physics.js";

export function crearAgarre(scene, controllerL, controllerR, objects, rayo, marcador, radioMano) {
  // Si el boton de agarrar de cada mano esta pulsado
  let checkGrabbingL = false;
  let checkGrabbingR = false;
  // El balon llego con el rayo: hay que volver a pulsar para lanzarlo
  let esperarNuevoGatillo = false;

  /// EVENTOS ///
  // Mano derecha: agarrar y lanzar con el gatillo o con el boton lateral
  ["selectstart", "squeezestart"].forEach((evento) => {
    controllerR.addEventListener(evento, () => (checkGrabbingR = true));
  });
  ["selectend", "squeezeend"].forEach((evento) => {
    controllerR.addEventListener(evento, () => {
      checkGrabbingR = false;
      soltar(controllerR);
    });
  });

  // Mano izquierda, boton lateral: agarrar y lanzar normal (de cerca)
  controllerL.addEventListener("squeezestart", () => (checkGrabbingL = true));
  controllerL.addEventListener("squeezeend", () => {
    checkGrabbingL = false;
    soltar(controllerL);
  });

  // Mano izquierda, gatillo: rayo o lanzar
  controllerL.addEventListener("selectstart", () => {
    if (llevaBalon(controllerL)) return;
    // Si el rayo trae un balon, al soltar este gatillo no se lanza todavia
    if (rayo.disparar()) esperarNuevoGatillo = true;
  });
  controllerL.addEventListener("selectend", () => {
    if (esperarNuevoGatillo) {
      esperarNuevoGatillo = false;
      return;
    }
    soltar(controllerL);
  });

  /// AGARRAR ///
  // Si un balon esta dentro del radio de la mano, pasa a ser hijo del mando
  // (attach mantiene su posicion relativa, como en el PDF)
  function CheckObjects(controller) {
    // Si esta mano ya lleva un balon, no coge otro
    if (llevaBalon(controller)) return;

    const manoPos = new THREE.Vector3();
    controller.getWorldPosition(manoPos);
    const otraMano = controller === controllerL ? controllerR : controllerL;

    for (const balon of objects) {
      const balonPos = new THREE.Vector3();
      balon.getWorldPosition(balonPos);
      // Radio de la mano + radio del balon
      if (balonPos.distanceTo(manoPos) <= radioMano + RADIO_BALON) {
        // PASE ENTRE MANOS: si lo lleva la otra mano, se lo quitamos.
        // La otra mano deja de "buscar" balon hasta que vuelva a pulsar,
        // asi no se lo estan quitando la una a la otra en cada frame.
        if (balon.parent === otraMano) {
          if (otraMano === controllerL) checkGrabbingL = false;
          else checkGrabbingR = false;
        }
        coger(balon);
        controller.attach(balon);
        return;
      }
    }
  }

  function llevaBalon(controller) {
    return objects.some((b) => b.parent === controller);
  }

  /// SOLTAR ///
  // El balon vuelve a la escena y sale con la velocidad de la mano
  function soltar(controller) {
    for (const balon of objects) {
      if (balon.parent === controller) {
        scene.attach(balon);
        lanzar(balon, controller);
        marcador.tiro();
      }
    }
  }

  // Se llama en cada frame desde render()
  function actualizar() {
    if (checkGrabbingR) CheckObjects(controllerR);
    if (checkGrabbingL) CheckObjects(controllerL);
  }

  return { actualizar };
}