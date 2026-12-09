# Canasta VR: minijuego de baloncesto con WebXR y Three.js

**Autor:** Roberto Rodríguez Guillén\
**Demo (CodeSandbox):** https://codesandbox.io/p/sandbox/affectionate-sound-z657nw \
**Vídeo de captura:** https://youtu.be/jxU-6WysvW0

Minijuego de baloncesto en **realidad virtual** desarrollado con **Three.js** y **WebXR**. El jugador aparece en una cancha callejera junto a un carro de balones: puede **coger los balones con las dos manos, pasárselos de una mano a otra y lanzarlos** a canasta con el movimiento real del brazo. Los balones caen con gravedad, botan en el suelo y rebotan en el tablero y en el aro. Un marcador cuenta canastas, tiros y triples.

---

## 1. Descripción del trabajo realizado

### Motivación

Quería que la escena fuera un sitio reconocible y que tuviera un objetivo claro, no solo objetos que se pueden mover. La idea fue una cancha de baloncesto en una ciudad: en lugar de figuras sueltas, balones; y en lugar de dejarlos en cualquier sitio, encestarlos. Para que lanzar tuviera sentido, el balón tenía que salir con la fuerza real del brazo, así que la parte central del trabajo acabó siendo una **física hecha a mano**, sin motor de físicas.

### Contenido de la escena

| Elemento | Detalle |
|---|---|
| **Cielo** | Panorámica de 360° de un patio industrial (Poly Haven) sobre una esfera. Se invierte con `scale.set(-1, 1, 1)` para que no se vea en espejo desde dentro, y se centra a 1,6 m, la altura de los ojos a la que se tomó la foto. |
| **Cancha** | Plano de 15 × 28 m (medida reglamentaria) con textura de asfalto (ambientCG). La textura se tiñe con el color del material para que su tono encaje con el hormigón gris de la foto, y usa `anisotropy` para que no se emborrone de lejos. |
| **Líneas** | Dibujadas con la API 2D de `canvas` (`arc`, `strokeRect`, `lineTo`) con medidas FIBA: perímetro, línea y círculo central, zonas, tiros libres y triples a 6,75 m. Se colocan en un plano transparente justo encima del asfalto. |
| **Bordillo** | Cuatro cajas alrededor de la cancha que disimulan el corte entre el suelo 3D y el suelo de la foto. |
| **Canastas** | Una en cada fondo, construidas con primitivas: poste (`CylinderGeometry`), brazo y tablero (`BoxGeometry`), aro (`TorusGeometry`) a 3,05 m y red (cilindro abierto en `wireframe`). El tablero se dibuja en un `canvas` con su borde y su cuadrado rojos. |
| **Carro de balones** | Bandeja a la altura de la cintura con cinco balones, al lado de donde empieza el jugador. |
| **Balones** | Modelo GLB cargado con `GLTFLoader`. Como no se conoce su escala, se mide con `Box3` y se ajusta a 24 cm de diámetro, el tamaño real. |
| **Marcador** | Panel encima del tablero dibujado en un `canvas`. Al cambiar el resultado se redibuja y se marca `needsUpdate`. |

### Agarrar, lanzar y pasar

- Cada mando tiene una esfera semitransparente que marca su radio de acción.
- Al pulsar cerca de un balón, el balón pasa a ser hijo del mando con `attach`, que conserva su posición relativa.
- **Lanzamiento.** En cada fotograma se guarda cuánto se ha movido cada mando y se calcula su velocidad (desplazamiento / tiempo), suavizada para que un fotograma suelto no estropee el tiro. Al soltar, el balón vuelve a la escena con esa velocidad multiplicada por un pequeño impulso.
- **Pase entre manos.** Una mano puede coger el balón que lleva la otra. La mano que lo pierde deja de buscar balones hasta que se vuelve a pulsar, para que no se lo quiten la una a la otra en cada fotograma.

### Rayo y teletransporte

La mano izquierda lanza un rayo con `Raycaster` en la dirección en la que apunta el mando:

- En cada fotograma se comprueba qué toca: se pone **verde** sobre un balón y **azul** sobre el suelo, y se corta en el punto de impacto. Sobre el suelo aparece un círculo que marca el destino del teletransporte.
- Al pulsar sobre un balón, el balón **viene volando** hacia la mano, girando, y al llegar se engancha al mando.
- Al pulsar sobre el suelo, el jugador se teletransporta a ese punto. La cámara y los mandos están dentro de un grupo (`userRig`), y moverlo mueve al jugador entero.

### Física

Toda la física está hecha a mano, a partir de la velocidad de cada balón y del tiempo entre fotogramas (`THREE.Clock`):

- **Gravedad** de 9,8 m/s².
- **Suelo.** Al tocarlo, el balón invierte su velocidad vertical y pierde parte de ella (rebote del 65 %). El rozamiento frena el balón al rodar, y por debajo de cierta velocidad deja de botar.
- **Tablero.** Es un plano vertical: si el balón lo alcanza dentro de sus medidas, se invierte su velocidad hacia el fondo.
- **Aro.** Se busca el punto del aro más cercano al balón. Si la distancia es menor que el radio del balón más el grosor del aro, se saca el balón y se refleja la parte de la velocidad que iba contra el aro. Así se producen los rebotes en el borde.
- **Canasta.** Cuenta cuando el balón cruza la altura del aro **de arriba abajo** y por dentro de él. Si el tiro se lanzó desde más de 6,75 m del aro, vale **3 puntos**.
- **Recuperar balones.** Si un balón se queda parado 2 segundos en el suelo, o sale muy lejos, vuelve solo a su sitio en el carro.

Se comprobó simulando lanzamientos desde la posición inicial: entran tanto canastas limpias como rebotadas en el tablero o en el aro.

### Comodidad en VR

- **No atravesar el suelo.** La posición de la cabeza la marca el visor y no se puede bloquear (si se forzara, la imagen dejaría de seguir a la cabeza y provocaría mareo). En su lugar se sube todo el `userRig` lo necesario para que la cabeza nunca quede por debajo de 40 cm del suelo.
- **El jugador empieza a unos 5 m del aro**, junto al carro, para poder lanzar nada más entrar.

### Problemas encontrados

- **El rayo salía apuntando hacia arriba.** Estaba colocado en `getControllerGrip`, que sigue la orientación de la empuñadura, inclinada respecto a la dirección en la que se apunta. Se solucionó colocándolo en `getController`, que da la dirección real del mando.
- **El cielo se veía en espejo.** Al mirar una esfera desde dentro, la imagen queda invertida y los letreros se leen al revés. Se corrigió escalando la esfera con `-1` en el eje X.
- **El suelo no encajaba con la foto.** Con un plano de 60 × 60 m el suelo 3D tapaba todo el suelo de la panorámica y se notaba un corte brusco. Al reducirlo al tamaño real de una cancha, alrededor se ve el suelo de la propia foto, y el bordillo disimula la unión. Además, la textura de asfalto tenía un tono marrón que no pegaba con el hormigón gris; se compensó con un tinte azulado en el color del material, que se multiplica con la textura.
- **La luz teñía el suelo.** La luz hemisférica original (amarillenta por arriba, azul oscuro por abajo) dejaba el suelo verdoso. Se cambió por una luz hemisférica neutra y una luz direccional que hace de sol.

### Controles

| Acción | Cómo |
|---|---|
| Coger un balón de cerca | Acercar la mano y pulsar el **gatillo** (derecha) o el **botón lateral** (cualquier mano) |
| Lanzar | Mantener pulsado, mover el brazo y **soltar** |
| Pasar el balón a la otra mano | Acercar la otra mano al balón y pulsar |
| Atraer un balón lejano | **Gatillo izquierdo** apuntando a un balón (rayo verde) |
| Teletransportarse | **Gatillo izquierdo** apuntando al suelo (rayo azul y círculo de destino) |
| Moverse | **Joystick** |

### Estructura del proyecto

```
index.html                  # Página; carga three.js y src/script.js
resources/
├── sky.jpg                 # Panorámica 360° del patio
├── floor.jpg               # Textura de asfalto
└── basket_ball.glb         # Modelo del balón
src/
├── script.js               # Escena, cámara, mandos, joystick y bucle
├── world/
│   ├── court.js            # Suelo, líneas y bordillo
│   ├── hoop.js             # Canastas
│   ├── balls.js            # Carro y balones
│   └── scoreboard.js       # Marcador
├── interaction/
│   ├── grab.js             # Agarrar, lanzar y pase entre manos
│   └── ray.js              # Rayo y teletransporte
└── physics/
    └── physics.js          # Gravedad, rebotes y canastas
```

Los nombres de las carpetas y los archivos están en inglés; los nombres de las variables y funciones propias, los comentarios y este README, en español.

### Arquitectura

- **`world/`** solo crea objetos en la escena. Cada archivo exporta una función (`crearCancha`, `crearCanastas`, `crearBalones`, `crearMarcador`) y algunas medidas que necesita la física (`RADIO_BALON`, `ALTURA_ARO`, `TABLERO`...).
- **`physics/`** no sabe nada de los mandos: recibe balones, canastas y el tiempo transcurrido, y mueve los balones.
- **`interaction/`** conecta los botones de los mandos con la física y el rayo.
- **`script.js`** crea la escena y el `userRig`, llama a cada módulo y, en cada fotograma, actualiza en orden: movimiento, rayo, agarre, velocidad de las manos y física.

---

## 2. Fuentes utilizadas

### Recursos
- **Panorámica del cielo:** *Overcast Industrial Courtyard*, Poly Haven (CC0) — https://polyhaven.com/a/overcast_industrial_courtyard
- **Textura del suelo:** *Asphalt033*, ambientCG (CC0) — https://ambientcg.com/a/Asphalt033
- **Modelo del balón:** *Basketball*, de Poly by Google (CC-BY), vía Poly Pizza — https://poly.pizza

### Librerías
- **Three.js r126** — https://threejs.org/, con `VRButton`, `XRControllerModelFactory` y `GLTFLoader` de `examples/jsm`, cargados desde unpkg.

### Documentación consultada
- Guion de WebXR de la asignatura de Informática Gráfica.
- Ejemplos de escenas VR de la asignatura de Informática Gráfica (ULPGC): https://codesandbox.io/p/sandbox/escena-vr-ig-finish-h6qcvv y https://codesandbox.io/p/sandbox/escena-vr-ig-finish-ampliado-forked-jv9lnr
- Documentación de Three.js: https://threejs.org/docs/
- Medidas oficiales de la pista y la canasta: Reglamento de baloncesto de la FIBA.
- Uso de la IA (Claude, de Anthropic) como asistente en la física de lanzamiento y rebotes

---

## 3. Vídeo de ejecución

https://youtu.be/jxU-6WysvW0 — captura del juego en funcionamiento: agarrar y lanzar, pase entre manos, rayo, teletransporte y canastas.

---

## 4. Cómo ejecutarlo

- **Con gafas de VR** (Meta Quest): abrir el enlace de la demo en el navegador de las gafas y pulsar **ENTER VR**.
- **En el ordenador:** instalar la extensión **Immersive Web Emulator** en Chrome — https://github.com/meta-quest/immersive-web-emulator —, abrir la demo y pulsar **ENTER VR**. Los mandos se mueven arrastrándolos y los botones se pulsan desde el panel del emulador.
- **En el móvil:** abrir la demo y pulsar **ENTER VR** para verla en modo visor. Sin mandos solo se puede mirar alrededor.

---

## 5. Posibles mejoras

- **Modo móvil:** tocar la pantalla para coger el balón al que se mira y volver a tocar para lanzarlo hacia delante.
- Sonidos de bote, de aro y de canasta.
- Modo contrarreloj (por ejemplo, un concurso de triples de 60 segundos) con récord guardado.
- Que los balones choquen entre sí y con el carro.
- Manos con modelo propio en lugar de los mandos.
