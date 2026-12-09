export function crearMarcador(scene, canasta) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const textura = new THREE.CanvasTexture(canvas);

  const panel = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.8),
    new THREE.MeshBasicMaterial({ map: textura, transparent: true })
  );
  // Encima del tablero, mirando hacia la cancha
  panel.position.set(0, 4.6, canasta.zTablero);
  if (canasta.haciaDentro < 0) panel.rotation.y = Math.PI;
  scene.add(panel);

  const datos = { puntos: 0, canastas: 0, tiros: 0, ultimo: "" };

  function dibujar() {
    ctx.fillStyle = "rgba(10, 20, 40, 0.85)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#ff5a1f";
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 90px Arial";
    ctx.fillText(datos.puntos + " PTS", canvas.width / 2, 95);
    ctx.font = "36px Arial";
    ctx.fillText(
      "Canastas " + datos.canastas + " / Tiros " + datos.tiros,
      canvas.width / 2, 180
    );
    if (datos.ultimo) {
      ctx.fillStyle = "#ffcc00";
      ctx.font = "bold 30px Arial";
      ctx.fillText(datos.ultimo, canvas.width / 2, 225);
    }
    textura.needsUpdate = true; // avisa a three.js de que el canvas ha cambiado
  }

  dibujar();

  return {
    tiro() {
      datos.tiros++;
      datos.ultimo = "";
      dibujar();
    },
    canasta(puntos) {
      datos.puntos += puntos;
      datos.canastas++;
      datos.ultimo = puntos === 3 ? "¡TRIPLE!" : "¡CANASTA!";
      dibujar();
    },
  };
}