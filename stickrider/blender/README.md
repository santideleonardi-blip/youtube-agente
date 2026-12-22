# Prueba de StickRider en Blender (22/12/2026)

Prototipo, NO lo usa la corrida diaria. Escena del campo de día renderizada con Blender (Cycles): pasto 3D de hojas
de verdad, árboles con corteza y copa de racimos de hojas reales (`public/pbr/veg/`), cielo HDRI, cordillera nevada
lejos con niebla de distancia, y el personaje dibujado (toon.ts) como una lámina con su secuencia de cuadros.
A Santi le gustó.

Cómo correrlo:
1. `pip install bpy` (Blender 5.3 como módulo de Python; Python 3.13).
2. Cuadros del personaje: `mkdir -p /tmp/sr_char && npx esbuild entry.ts --bundle --format=iife --outfile=bundle.js && NODE_PATH=$(npm root -g) node shoot.js 150`
3. `python3 scene.py 540 12 1 120 /tmp/sr_out/f` (ancho, muestras, cuadro desde, hasta, prefijo de salida).

Tiempos medidos en el contenedor (2 CPU, sin placa de video): ~90 s por cuadro a 540x960 con 12 muestras.
Un video entero así no entra en GitHub Actions; hace falta una placa de video (en una NVIDIA, segundos por cuadro).
Lecciones: el pelo de partículas instancia con el eje Y del objeto hacia arriba si `rotation_mode = "OB_Y"` (el
pasto quedaba acostado con Z); las copas van como geometría directa (con partículas emisoras quedaban en columnas).
