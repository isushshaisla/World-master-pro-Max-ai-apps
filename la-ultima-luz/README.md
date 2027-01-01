# La ultima luz

Demo jugable en Godot 4 creada para navegador, escritorio y móvil.

## Publicar en la web

Sube todo el contenido de `build/web/` a la carpeta pública de tu hosting. El sitio debe servirse con HTTPS.

## Jugar

- Movimiento: `WASD` o flechas
- Impulso breve con invulnerabilidad: `Mayús`, `Espacio` o botón táctil «Impulso» (recarga: 2,2 s)
- Pausa: `Esc` o `P`; `R` devuelve al inicio
- Al ganar o perder: `Espacio` vuelve a jugar; `R` regresa a la portada
- Móvil: controla el movimiento desde el círculo táctil inferior izquierdo

Objetivo: recuperar los seis fragmentos sin permitir que la luz llegue a cero y entrar al portal. El impulso aturde a los enemigos; recoge fragmentos para recuperar luz. El mejor tiempo se guarda localmente en el dispositivo.

## Exportar

En Godot 4.3, abre `la-ultima-luz/project.godot`, instala las plantillas de exportación y usa `Proyecto > Exportar > Web`. La configuración incluida genera `build/web/index.html`.
