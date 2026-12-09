import {VRButton} from "https://unpkg.com/three@0.126.0/examples/jsm/webxr/VRButton.js";

import { XRControllerModelFactory } from
    "https://unpkg.com/three@0.126.0/examples/jsm/webxr/XRControllerModelFactory.js";

// Cancha (suelo, lineas y bordillo)
import { crearCancha } from "./world/court.js";
// Canastas (poste, tablero, aro y red)
import { crearCanastas } from "./world/hoop.js";
// Carro y balones (modelo GLB)
import { crearBalones } from "./world/balls.js";
// Rayo de la mano izquierda
import { crearRayo } from "./interaction/ray.js";
// Fisica: lanzamiento, gravedad, rebotes y canasta
import { actualizarManos, actualizarBalones } from "./physics/physics.js";
// Agarrar, soltar/lanzar y pase entre manos (y los botones de los mandos)
import { crearAgarre } from "./interaction/grab.js";
// Marcador
import { crearMarcador } from "./world/scoreboard.js";

let camera, scene, renderer;

let textureLoader = new THREE.TextureLoader();

let controllerL, controllerR;

let controllerActionRadius = 0.1;

// Grupo que mueve al jugador (camara + mandos), como en el anexo del PDF
const userRig = new THREE.Group();

// Objetos que cuentan como suelo (para el teletransporte mas adelante)
let floor = [];

// Objetos que se pueden agarrar (los balones)
let objects = [];

// Datos de cada canasta (aro, tablero...) para la fisica
let canastas = [];

let marcador;

// Rayo (mano izquierda) y agarre
let rayo, agarre;

// Reloj para saber cuanto tiempo pasa entre frames (la fisica lo necesita)
const clock = new THREE.Clock();

initConfiguration();
initScene()
function initConfiguration() {
  const container = document.createElement("div");
  document.body.appendChild(container)
  // Scene
  scene = new THREE.Scene()

  // Sky (panoramica del patio industrial)
  const textureSky = textureLoader.load(
    "./resources/sky.jpg"
    );

  const materialSky = new THREE.MeshBasicMaterial({
    map: textureSky,
    side: THREE.DoubleSide,
  });

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(30, 32, 32),
    materialSky
  );

  // Evita que la panoramica se vea en espejo desde dentro
  sky.scale.set(-1, 1, 1);
  // Centrar la panoramica a la altura de los ojos (la foto se tomo a esa altura)
  sky.position.y = 1.6;

  scene.add(sky);

  // Cancha completa (suelo, lineas y bordillo) -> court.js
  floor = [crearCancha(scene, textureLoader)];

  // Una canasta en cada fondo -> hoop.js
  canastas = crearCanastas(scene);

  // Marcador encima de la canasta del fondo -> scoreboard.js
  marcador = crearMarcador(scene, canastas[0]);

  // Carro con los balones -> balls.js
  crearBalones(scene, objects);

  // Camera
  camera = new THREE.PerspectiveCamera(
    70,
    window.innerWidth / window.innerHeight,
    0.01,
    40
  )
  camera.position.set(0, 1.6, 0);
  // three.js renderer
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight)

  // -----> Enable the renderer for WebXR
  renderer.xr.enabled = true;

  /// CONTROLADORES ///
  var controllerModelFactory = new XRControllerModelFactory();
  controllerL = renderer.xr.getControllerGrip(0);
  controllerR = renderer.xr.getControllerGrip(1);

  const material = new THREE.MeshPhongMaterial({
  shininess: 6, flatShading: true, transparent: 1, opacity: 0.8,
  });

  const model1 =
  controllerModelFactory.createControllerModel(controllerL, material);
  controllerL.add(model1);

  const model2 =
  controllerModelFactory.createControllerModel(controllerR);
  controllerR.add(model2);

  /// ESFERA PARA LOS CONTROLADORES
  // Sphere that follow the controller
    const materialSphereHand = new THREE.MeshPhongMaterial({
        color: new THREE.Color("rgb(255,255,255)"),
        shininess: 1,
        flatShading: true,
        transparent: true,
        opacity: 0.2,
    });

    var sphereR = new THREE.Mesh(new THREE.SphereGeometry(controllerActionRadius, 20,
        20),materialSphereHand.clone());
    controllerR.add(sphereR);

    var sphereL = new THREE.Mesh(new THREE.SphereGeometry(controllerActionRadius, 20,
        20),materialSphereHand.clone());
    controllerL.add(sphereL);

  /// JUGADOR (userRig) ///
  // Camara y mandos van dentro del grupo: moviendo el grupo nos movemos nosotros.
  // Empezamos cerca de la canasta del fondo, junto al carro de balones.
  userRig.add(camera);
  userRig.add(controllerL);
  userRig.add(controllerR);
  userRig.position.set(0, 0, -7);
  scene.add(userRig);

  /// RAYO (mano izquierda) -> ray.js ///
  rayo = crearRayo(scene, renderer, userRig, controllerL, objects, floor);

  /// AGARRAR, LANZAR Y BOTONES -> grab.js ///
  agarre = crearAgarre(scene, controllerL, controllerR, objects, rayo, marcador, controllerActionRadius);

  container.appendChild(renderer.domElement)

  // Add the VR button to the body of the DOM
  document.body.appendChild(VRButton.createButton(renderer));

  renderer.setAnimationLoop(render);
}
function initScene() {
  // Luz neutra (antes tenia el suelo amarillento/verdoso)
  var light = new THREE.HemisphereLight(
    0xffffff, // Sky Color
    0x444444, // Ground Color
    1 // Intensity
  );
  light.position.set(0.5, 1, 0.25);
  scene.add(light)

  // Luz tipo sol para dar algo de contraste al suelo
  const sol = new THREE.DirectionalLight(0xffffff, 0.6);
  sol.position.set(5, 10, 5);
  scene.add(sol);
}

/// MOVERSE CON EL JOYSTICK (anexo del PDF) ///
function moverConJoystick(dt) {
  const session = renderer.xr.getSession();
  if (!session) return;

  const velocidad = 2; // metros por segundo
  for (const source of session.inputSources) {
    if (!source.gamepad) continue;
    // En las Meta Quest el stick esta en los ejes 2 y 3
    const xAxis = source.gamepad.axes[2] || 0;
    const yAxis = source.gamepad.axes[3] || 0;
    if (Math.abs(xAxis) < 0.1 && Math.abs(yAxis) < 0.1) continue;

    const moveVector = new THREE.Vector3(xAxis, 0, yAxis).multiplyScalar(velocidad * dt);

    // Nos movemos hacia donde mira la cabeza (solo el giro horizontal)
    const euler = new THREE.Euler(0, 0, 0, "YXZ");
    euler.setFromQuaternion(camera.quaternion);
    euler.x = 0;
    euler.z = 0;
    moveVector.applyQuaternion(new THREE.Quaternion().setFromEuler(euler));

    userRig.position.add(moveVector);
  }
}

/// NO ATRAVESAR EL SUELO ///
// La posicion de la cabeza la pone el visor y no se puede bloquear, pero si
// podemos subir al jugador entero (userRig) para compensar: asi la cabeza
// nunca baja de ALTURA_MINIMA y no se ve la escena por debajo del suelo.
const ALTURA_MINIMA = 0.4; // metros
function noAtravesarSuelo() {
  // camera.position es la posicion de la cabeza dentro del userRig
  const alturaCabeza = camera.position.y;
  userRig.position.y = Math.max(0, ALTURA_MINIMA - alturaCabeza);
}

function render() {
  // Tiempo desde el frame anterior (limitado por si la pestaña se congela)
  const dt = Math.min(clock.getDelta(), 0.05);

  moverConJoystick(dt);
  noAtravesarSuelo();

  rayo.actualizar(dt);

  agarre.actualizar();

  actualizarManos([controllerL, controllerR], dt);
  actualizarBalones(objects, canastas, dt, (puntos) => marcador.canasta(puntos));

  renderer.render(scene, camera);
}