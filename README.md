# Frontend — Seguimiento de placares

La interfaz web que usan **logística** (ver el progreso de las órdenes) y el **operario de la máquina Rover** (escanear piezas cortadas). Habla con el [backend](../backend/README.md) por HTTP — nunca accede a TeoWin ni a la base de datos directamente. Además de seguir la producción, sirve para **consultar y anotar la documentación digital**: hojas de corte por orden, y nota de pedido, remisión, listados y planos por pedido.

> Si nunca tocaste este proyecto, empezá por **"Cómo levantarlo"**. El resto es referencia.

---

## Índice

1. [Stack tecnológico](#stack-tecnológico)
2. [Estructura de carpetas](#estructura-de-carpetas)
3. [Variables de entorno](#variables-de-entorno)
4. [Cómo levantarlo](#cómo-levantarlo)
   - [Flujo de ramas (git)](#flujo-de-ramas-git)
5. [Cámara y HTTPS — por qué hace falta Caddy](#cámara-y-https--por-qué-hace-falta-caddy)
6. [Manual de usuario, vista por vista](#manual-de-usuario-vista-por-vista)
7. [Documentación digital y anotaciones](#documentación-digital-y-anotaciones)
8. [Diseño visual](#diseño-visual)
9. [Problemas comunes](#problemas-comunes)

---

## Stack tecnológico

| Pieza | Qué es | Por qué se eligió |
|---|---|---|
| **Next.js** (App Router) | Framework de React que corre tanto en el servidor como en el navegador | Permite que las páginas carguen datos del backend del lado del servidor (más simple y más seguro que hacerlo todo desde el navegador) |
| **TypeScript** | JavaScript con tipos | Menos errores tontos |
| **shadcn/ui** | Componentes de interfaz (botones, tablas, diálogos) ya armados | No hay que reinventar cada componente visual desde cero |
| **Tailwind CSS** | Estilos por clases utilitarias | Rápido de escribir y de mantener consistente |
| **React Hook Form + Zod** | Formularios y su validación | Un solo lugar define qué es un dato válido |
| **pdfjs-dist** (pdf.js) | Dibuja los PDF en la pantalla (en un `<canvas>`) | Los navegadores de las tablets no muestran PDFs embebidos de forma confiable (iOS Safari solo la primera hoja, Android Chrome ninguna). Se usa la build *legacy* para que funcione en navegadores viejos |
| **three.js** | Dibuja las escenas 3D de los pedidos en un `<canvas>` (WebGL) con cámara orbital | Es el motor del visor de escenas de TeoWin (solo lectura); solo se usa en esa pantalla |
| **@zxing/browser** | Lectura de códigos de barras usando la cámara del navegador | Es lo que permite escanear sin un lector físico dedicado |
| **Caddy** | Servidor que agrega HTTPS por delante de esta app | La cámara del navegador **no funciona sin HTTPS** — ver la sección dedicada más abajo |

---

## Estructura de carpetas

```
app/frontend/
├── app/                        # Cada carpeta acá adentro es una URL (App Router de Next.js)
│   ├── page.tsx                 # "/"            → Vista 1: listado de órdenes
│   ├── ordenes/[id]/page.tsx     # "/ordenes/<uuid>"  → Vista 2: pedidos de una orden
│   ├── pedidos/[id]/page.tsx     # "/pedidos/<uuid>"  → Vista 3: módulos de un pedido
│   ├── modulos/[id]/page.tsx     # "/modulos/<uuid>"  → Vista 4: piezas de un módulo
│   ├── escaneo/page.tsx          # "/escaneo"      → Vista 5: cámara para escanear
│   ├── ordenes/[id]/hojas-corte/  # Hojas de corte: lista + carga (page.tsx), visor ([hojaId]/page.tsx) y proxy de subida (subir/route.ts)
│   ├── pedidos/[id]/documentos/[docId]/page.tsx  # Visor de un documento del pedido (+ documentos/subir/route.ts, proxy de subida)
│   ├── pedidos/[id]/planos/[planoId]/page.tsx    # Visor de un plano (+ planos/subir/route.ts)
│   ├── pedidos/[id]/escenas/[escenaId]/page.tsx  # Visor 3D de una escena (+ escenas/subir/route.ts, proxy de subida)
│   ├── texturas-3d/[catalogo]/[material]/route.ts # Route handler: proxy de las texturas de las escenas 3D hacia el backend
│   ├── hojas-corte/[id]/ · documentos-pedido/[id]/ · planos-pedido/[id]/   # Route handlers: proxys de /archivo y /anotaciones hacia el backend (el navegador no habla con el backend)
│   ├── planillas/                 # Termolaminado: [estacion]/page.tsx (inicio de un tipo de planilla: entra directo o elige la estación de trabajo) y [estacion]/[estacionTrabajoId]/page.tsx (formulario de Lijado/Encolado/PVC de esa estación), registros/, indicadores/, trazabilidad/, detalle/[id]/, configuracion/ (estados de producción y estaciones de trabajo)
│   ├── planillas-api/             # Route handlers proxy del formulario (guardado de la planilla, fotos, sugerencias de pedido y estados) y del tope por pedido: pedidos-termolaminado/ (lista con total, cargado y restante; `/<código>` para uno) y pedidos-vigentes/ (pedidos cargados en la app, para Reproceso)
│   ├── usuarios/page.tsx          # "/usuarios" (usuarios.gestionar): personas, PIN, rol y estaciones de trabajo; alta, edición, baja y reactivación
│   ├── planificacion/             # Planificaciones (independientes de las estaciones): page.tsx (Termolaminado: una tabla por semana; Calidad: seis días de lunes a sábado; marcado de estados y alta/edición de filas para técnica)
│   ├── planificacion-api/         # Route handlers proxy de la planificación (pedidos, pedido, buscar, reordenar) y del importador: importar/previsualizar/route.ts (reenvía el .xlsx multipart, máx. 5 MB) e importar/confirmar/route.ts (JSON)
│   ├── red/estado/route.ts       # Endpoint que consulta el comprobador de red (responde si el frontend y el backend están vivos)
│   ├── loading.tsx               # Pantalla de carga (tres puntos) mientras una página pide sus datos
│   └── layout.tsx                # Estructura común a todas las páginas (fuente, tema, notificaciones)
├── modules/                     # Un módulo por concepto de negocio (igual criterio que el backend)
│   ├── orden/                     # Listado y acciones de la orden, y la carga en dos pasos: agregar-orden-dialog.tsx (el diálogo), resolver-diferencias.tsx (despiece/partida/manual por módulo), lib/resoluciones.ts (cuentas del total en vivo), actions/previsualizar-orden.action.ts y create-orden.action.ts
│   ├── pedido/
│   ├── modulo/
│   ├── pieza/                     # Escaneo (escaner-camara.tsx), historial de la sesión (historial-escaneo.tsx + hooks/use-historial-escaneo.ts), tabla de piezas
│   ├── hoja-corte/                # Visor de PDF/imágenes (hoja-corte-visor.tsx), capa de anotaciones, barra de herramientas, hook use-anotaciones. Lo reutilizan documentos y planos
│   ├── documento-pedido/          # Documentación del pedido: tipos, carga con verificación (lib/analizar-pdf.ts), listado
│   ├── plano-pedido/              # Planos del pedido: carga, miniaturas, listado
│   ├── escena-pedido/             # Escenas 3D del pedido (.3d de TeoWin), solo lectura: listado, carga, eliminar y visor three.js (components/escena-visor.tsx)
│   ├── planilla/                  # Planillas de Termolaminado: formulario con borrador automático (planilla-form.tsx), fotos de PVC (fotos-fila.tsx), operarios, filtros, tipos; selector-pedido.tsx (elegir pedido con su «Quedan N de M»), etiqueta-tipo.tsx y lib/tipos-registro.ts (tipos de registro: textos y colores)
│   ├── usuario/                   # Usuarios (personas): listado con filtros y PIN visible/oculto (usuarios-lista.tsx), alta/edición/cambio de PIN (usuario-dialog.tsx), server actions y tipos
│   ├── estacion-trabajo/          # Estaciones de trabajo (termolaminado1, mecanizado1…): listado (estaciones-config.tsx), alta/edición con planillas, estado y operarios (estacion-dialog.tsx), server actions y tipos
│   ├── planificacion/             # Planificaciones: selector de planificación, tablas compactas con drag and drop (por semana o por día), buscador por N° TW, diálogo de carga con N° TW validado contra los pedidos (aviso y confirmación si no existe), marcado de estados y observaciones de los usuarios con historial (server actions), importador desde Excel de 4 pasos (importar-dialog.tsx, importar-hoja.tsx, lib/importar.ts) y tipos
│   └── auth/                       # Login por PIN: acción de login/logout y pantalla con teclado numérico
├── components/
│   ├── barra-navegacion.tsx       # Barra superior global (en el layout, con sesión): enlaces según permisos + usuario; nav-links.tsx resalta la página actual. Alto fijo `--barra-h` (globals.css): las pantallas completas (visores, escaneo) lo descuentan
│   ├── ui/                       # Componentes genéricos de shadcn/ui (botón, tabla, diálogo...) sin lógica de negocio
│   ├── estado-badge.tsx           # La "etiqueta" de color del estado: Pendiente (outline blanco), En proceso/En producción (bronce), Finalizado/Cortada/Lista (verde)
│   ├── confirm-action-button.tsx  # Botón + diálogo Aceptar/Cancelar. TODA acción que modifica datos pasa por acá (con `requireText`, además exige tipear una palabra)
│   ├── seleccion-multiple.tsx      # Lista de casillas de 44 px para elegir varios (estaciones de un usuario, operarios de una estación)
│   ├── column-filter.tsx           # Filtro de columna estilo Excel (lista de valores con checkbox + búsqueda)
│   ├── network-guard.tsx           # Comprobador de red: cubre la app con un aviso si el dispositivo no llega al servidor
│   ├── volver-link.tsx            # Botón "volver" único de la app (variantes claro, acento y vidrio); usarlo siempre en vez de links de texto
│   ├── logo-neostone.tsx          # Logo de Neostone (public/logo-neostone.png, blanco sobre transparente; se tiñe al carbón de la paleta con filtros CSS). Se ve en el login y en la barra de navegación
│   └── loading-dots.tsx            # Tres puntos que crecen y se achican (carga de páginas y botones)
├── proxy.ts                        # Puerta de entrada: sin sesión vigente, todo redirige a /login (salvo /login y /red/estado)
├── app/login/page.tsx              # Pantalla de PIN
├── lib/api/api-client.ts          # El único lugar del código del *servidor* que hace fetch() hacia el backend (JSON). Reenvía el token de sesión; un 401 redirige a /login
├── lib/api/proxy-json.ts          # Reenvía pedidos JSON del navegador al backend (anotaciones), con el token de sesión
├── lib/auth/                       # permisos.ts (claves de permiso, `puede()`, tipo `Sesion` con `apellido` y `estaciones`, `nombreCompleto()`), sesion.ts (cookie, getSesion, requireSesion, authHeaders)
├── lib/pdfjs.ts                   # Carga perezosa de pdf.js (solo en el navegador) y su worker
└── .env.local / .env.example
```

Dentro de cada `modules/<algo>/` vas a encontrar siempre:

```
<algo>/
├── types/         # La forma de los datos (TypeScript)
├── schemas/         # Validación de formularios (Zod)
├── actions/           # Funciones que llaman al backend para crear/modificar algo (Server Actions de Next.js)
└── components/         # Las piezas de interfaz de ese módulo (tablas, botones, diálogos)
```

Las tablas con acciones tienen un componente `*-acciones.tsx` (`orden-acciones`: archivar y eliminar; `pieza-acciones`: finalizar y volver a pendiente) con los botones de su fila; todos se construyen con `ConfirmActionButton`. Módulos y pedidos son de solo lectura.

**Regla importante**: ningún componente llama al backend directamente — del lado del servidor todo pasa por `lib/api/api-client.ts` o por una `action`. Eso hace que, si el día de mañana cambia cómo se llama al backend, solo hay que tocar un lugar (la autenticación por PIN ya se resolvió ahí: `api-client.ts` agrega el token de la sesión).

**Excepción deliberada (documentación digital)**: el navegador necesita pedir PDFs/imágenes y guardar anotaciones sin pasar por un Server Action (los Server Actions limitan el cuerpo a 1 MB y los archivos pesan más). Para eso hay *route handlers* de Next.js (`app/hojas-corte/…`, `app/documentos-pedido/…`, `app/planos-pedido/…` y los `subir/route.ts`) que actúan de **proxy**: el navegador le habla al frontend por `fetch('/…')` y el frontend le habla al backend. El backend nunca se expone directo (Caddy solo publica el frontend). Si algún día se agrega autenticación, esos route handlers son el segundo lugar a tocar.

---

## Variables de entorno

Copiá `.env.example` a `.env.local` y completá:

| Variable | Para qué sirve | Ejemplo |
|---|---|---|
| `API_URL` | Dónde está el backend | `http://localhost:4000/api` |

El login (PIN) no necesita variables acá: la clave de sesión (`SESSION_SECRET`) vive solo en el `.env` del backend. `API_URL` **no** lleva el prefijo `NEXT_PUBLIC_` a propósito: solo se usa del lado del servidor (páginas y Server Actions), nunca desde el navegador — así el backend no queda expuesto directamente a quien abra las herramientas de desarrollador del navegador.

---

## Cómo levantarlo

Necesitás el [backend](../backend/README.md) corriendo primero (en otra terminal).

```powershell
cd app\frontend
npm install       # solo la primera vez, o cuando cambien las dependencias
npm run dev       # levanta el servidor de desarrollo
```

Vas a ver `Ready` y la URL `http://localhost:3000`. Con eso ya podés abrir la app **desde esta misma PC**.

Si necesitás usar la cámara (Vista 5) desde una **tablet**, hace falta un paso extra — seguí leyendo.

---

## Placares y Cocinas (rama `feature/extension-cocinas`)

La app sirve a **placares y cocinas**. Cada orden, pedido y módulo muestra su **línea** con un badge (`components/linea-badge.tsx`; una orden o pedido mixto muestra los dos) y el listado de órdenes tiene el filtro **Todas / Placares / Cocinas** (`?linea=`). La documentación adicional del pedido depende de `pedido.lineas` (`tiposAdicionalesDe` en `modules/documento-pedido/types/documento-pedido.types.ts`): placares ofrece escandallo, herrajes y accesorios; cocinas, solo herrajes y accesorios (no hay escandallo de cocinas); un pedido mixto ve ambos. El flujo de escaneo y de piezas es el mismo para las dos líneas. El visor 3D usa colores por catálogo (`COLOR_MATERIAL_CAT`), lista en el panel «Módulos» solo los módulos de producción (catálogos 3, 4 y comerciales de 6 dígitos; lámparas, electrodomésticos, decoración y puertas de paso se dibujan en la escena completa pero no se listan ni se aíslan) y tiene la casilla **«Mesada»** para ocultar la encimera (aparece solo si la escena tiene mesada). En el detalle de la orden, la columna de la tabla de pedidos se llama **«Modulación»** y muestra un ícono de horno (cocinas) o de armario (placares), dibujados en `components/iconos-linea.tsx` porque lucide-react no los trae. Detalle en `diseño.md` §16.

## Partida del módulo

En el detalle de un pedido, **mantener presionado (~500 ms) un módulo** abre un popup con su «Partida» de TeoWin (capítulo, referencia, descripción, L/H/P, unidades y, si el usuario es de gestión —admin, gerencia, técnica—, variantes, precio y total) sobre un fondo blureado; se cierra tocando fuera de la card, con Escape o con el botón de cerrar. Un toque corto sigue entrando al despiece, y el gesto se cancela si el dedo se mueve más de ~10 px. Con teclado: Shift+Enter o «I» sobre la fila. Un módulo sin partida avisa «Sin partida cargada». En `/modulos/[id]` la partida es el encabezado sobre el despiece. Los usuarios de fábrica nunca reciben los importes y la pantalla no muestra esas filas. Componentes: `modules/modulo/components/partida-card.tsx` (compartida), `partida-popup.tsx`, `partida-encabezado.tsx`; hook `lib/use-long-press.ts`; formato es-AR en `lib/numeros.ts`. Detalle en `diseño.md` §16.6.

## Flujo de ramas (git)

Detalle en `diseño.md` §15 (vale para este repo y el otro).

- **`main`** es producción. Solo recibe merges de `dev` (`--no-ff`) cuando el usuario lo pide y lo autoriza; el push de `main` también es solo con autorización.
- **`dev`** es la rama de integración: se levanta contra la base de prueba `Neostone_test` y no se desarrolla directo sobre ella.
- **Ramas de trabajo** (una por cambio y por repo; los commits van en español): `fix/<tema>`, `feature/<tema>` y `docs/<tema>` salen de `dev`, se prueban contra `Neostone_test` y vuelven a `dev` con merge `--no-ff`. No se borran ramas sin pedido.
- **Base de datos**: toda migración nueva (aditiva, con `down.sql`) se prueba primero en `Neostone_test`; en `Neostone` (producción) solo se aplica cuando el usuario lo pide expresamente, con respaldo previo (`pg_dump`) y verificación de solo lectura después. Nunca se siembran datos de prueba en producción.
- **Limpieza de ramas**: una rama de trabajo ya mergeada a `dev` se puede borrar en local (`git branch -d`); su contenido queda en `dev` y `main`. El 19/11/2026 se borraron todas las locales (quedan solo `dev` y `main`); en GitHub siguen `feature/extension-cocinas`, `feature/seguimiento-termolaminado` y `feature/visor-escenas-3d` como historial. El resto del flujo no cambia: ramas nuevas siempre desde `dev`.

## En el servidor de producción (SRVTEOWIN)

Detalle en `diseño.md` §20 e instructivo en `infra/deploy/LEEME.txt`.

- Desde las tablets, celulares y PC de la red se entra por **`https://192.168.3.143`** (la IP fija de SRVTEOWIN; las tablets Android no resuelven el nombre `srvteowin`). La primera vez el navegador avisa del certificado local: se acepta, o se instala `C:\Neostone\certificado-para-tablets.crt`.
- La app arranca sola al prender el servidor. Las versiones nuevas se publican a mano con `deploy.bat`, que trae `main` de GitHub: lo que no está en `main` no llega al servidor.
- Este frontend corre como el servicio `neostone-frontend` con `next start -H 127.0.0.1 -p 3000` y `API_URL=http://127.0.0.1:4000/api`; solo Caddy (443) atiende a la red.

---

## Cámara y HTTPS — por qué hace falta Caddy

Los navegadores **bloquean el acceso a la cámara** en cualquier página que no esté servida por HTTPS (con la única excepción de `http://localhost`, que cuenta como "seguro" aunque no tenga HTTPS — por eso desde esta PC funciona sin nada extra). Una tablet entrando por la IP de la red local (`http://192.168.x.x:3000`) **nunca** va a poder prender la cámara, sin importar qué tan bien esté programado el resto de la app.

La solución: **Caddy**, un servidor liviano que se pone "delante" de esta app y le agrega HTTPS con un certificado autofirmado (válido para uso interno, no necesita ser de una autoridad pública).

### Cómo levantarlo

```powershell
cd infra
& "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\CaddyServer.Caddy_Microsoft.Winget.Source_8wekyb3d8bbwe\caddy.exe" run --config Caddyfile
```

(El [`Caddyfile`](../../infra/Caddyfile) está en la raíz del proyecto, no acá en el frontend, porque en el futuro también va a servir para el backend en el servidor de producción.)

Con Caddy corriendo (y el backend + frontend también corriendo), desde la tablet entrás por:

```
https://<IP de esta PC>/
```

La primera vez, el navegador de la tablet va a avisar que el certificado no es de una autoridad conocida (es autofirmado) — hay que tocar "Avanzado" → "Continuar de todos modos" **una sola vez**. Después de eso, la cámara funciona con normalidad.

### ⚠️ La IP de esta PC cambió: paso a paso

Si la red le asigna la IP por DHCP (lo más común), la IP puede cambiar cada vez que la PC se reconecta. La IP está escrita en **dos archivos** y hay que actualizar ambos; si queda una IP vieja, la app falla de una de estas formas:

| Síntoma | Qué quedó con la IP vieja |
|---|---|
| La tablet no abre `https://<IP>/` (no responde o "conexión no privada" sin opción de continuar) | [`infra/Caddyfile`](../../infra/Caddyfile) |
| La página carga pero **los botones no responden, escanear o agregar una orden no hace nada, o la cámara queda en negro** | [`next.config.ts`](next.config.ts): `allowedDevOrigins` no cubre la IP (bloqueo de seguridad de Next.js, no es un bug). Se ve en la terminal del frontend como `Blocked cross-origin request to Next.js dev resource` |

Todos los comandos se corren en PowerShell **parados en la carpeta raíz del proyecto** (`seguimiento-placares`).

**1. Averiguar la IP nueva de la PC**

```powershell
Get-NetIPAddress -AddressFamily IPv4 | Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.254.*' } | Select-Object InterfaceAlias, IPAddress
```

Usá la que figura en el adaptador conectado a la red de la fábrica (típicamente `Ethernet` o `Wi-Fi`, algo como `192.168.3.xxx`). Si hay más de una, es la que la tablet puede alcanzar. (También sirve `ipconfig` → "Dirección IPv4".) En los pasos siguientes, `192.168.3.NNN` es la IP **nueva**.

**2. Actualizar el Caddyfile** — [`infra/Caddyfile`](../../infra/Caddyfile)

Cambiá la IP en la línea del sitio (y, si querés, en el comentario de arriba). `localhost` se deja:

```
localhost, 192.168.3.NNN {
	tls internal
	reverse_proxy localhost:3000
}
```

Tiene que figurar **la IP explícita** (no un `:443` genérico): con ella Caddy emite el certificado para esa IP.

**3. Actualizar `next.config.ts`** — [`next.config.ts`](next.config.ts)

**Normalmente no hace falta tocarlo**: el archivo ya permite toda la red de la fábrica con un patrón por rango, así que mientras la IP siga siendo `192.168.3.x` este paso se saltea:

```ts
allowedDevOrigins: ["192.168.3.*"],
// ...
serverActions: { allowedOrigins: ["192.168.3.*"] },
```

Solo hay que editarlo si la PC pasa a otro rango (por ejemplo `192.168.10.x`: usar `"192.168.10.*"`) — en ese caso hay que reiniciar `npm run dev` (paso 5).

> ⚠️ **No usar un `"*"` suelto.** En esta versión de Next un `*` reemplaza **una sola** etiqueta del nombre de host, y una IP tiene cuatro (`192.168.3.167`), así que `"*"` no la cubre. Con eso el dev server bloquea sus recursos de desarrollo desde la tablet (en la terminal aparece `Blocked cross-origin request to Next.js dev resource /_next/hmr from "192.168.3.x"`): la página carga, pero **los botones no responden y la cámara queda en negro**, porque el JavaScript no se activa. El patrón correcto es el de arriba, con la IP completa o con `*` reemplazando solo el último número.

**4. Validar y recargar Caddy** (sin reiniciarlo ni cortar nada)

Correlo desde la **carpeta raíz del proyecto** (`seguimiento-placares`, no desde `app\frontend`), porque `infra\Caddyfile` es una ruta relativa a ella:

```powershell
cd "D:\Claude Projects\seguimiento-placares"
$caddy = "$env:LOCALAPPDATA\Microsoft\WinGet\Packages\CaddyServer.Caddy_Microsoft.Winget.Source_8wekyb3d8bbwe\caddy.exe"
& $caddy validate --config infra\Caddyfile --adapter caddyfile
& $caddy reload --config infra\Caddyfile
```

Debe decir `Valid configuration`. Los renglones rojos con `"level":"info"` que aparecen en PowerShell son solo el log de Caddy, no un error. Si Caddy no estaba corriendo, levantalo como se explica más arriba (`caddy run --config Caddyfile`, ahí sí desde la carpeta `infra`).

**5. Reiniciar el frontend** — `next.config.ts` no se recarga solo

En la terminal donde corre `npm run dev` (carpeta `app\frontend`): `Ctrl + C` y volver a correr:

```powershell
npm run dev
```

El backend no necesita reinicio.

**6. Comprobar desde la PC**

```powershell
curl.exe -k -s -o NUL -w "HTTP %{http_code}`n" https://192.168.3.NNN/
```

Debe dar `HTTP 200`. Si da `502`, falta levantar el frontend (paso 5); si no responde, revisá el Caddyfile (paso 2) y que el puerto 443 esté abierto en el firewall de Windows (`New-NetFirewallRule -DisplayName "Caddy HTTPS 443" -Direction Inbound -Protocol TCP -LocalPort 443 -Action Allow`, una sola vez, como administrador).

**7. En cada tablet: aceptar el certificado de la IP nueva**

Entrá por `https://192.168.3.NNN/`. Como el certificado es autofirmado y ahora es para otra IP, el navegador vuelve a avisar: **"Avanzado" → "Continuar de todos modos"** (una sola vez por tablet). Después la cámara y el escaneo funcionan igual. Conviene actualizar el acceso directo / marcador de la tablet con la IP nueva.

**8. Prueba final**: agregá o abrí una orden y escaneá una pieza desde la tablet. Si la página carga pero no pasa nada al escanear o agregar, repasá el paso 3 y que se haya reiniciado `npm run dev` (paso 5).

**Para no repetir esto: reserva DHCP o IP fija.** Pedirle a sistemas que reserven en el router/switch de la fábrica la IP de esta PC (por su dirección MAC) hace que la IP nunca más cambie, y no hay que volver a tocar ninguno de los dos archivos ni re-aceptar el certificado en las tablets. Es la solución de fondo; este paso a paso es solo el parche cuando la IP ya cambió.

---

## Manual de usuario, vista por vista

### Ingreso con PIN y roles

Al abrir la app aparece la pantalla de **PIN** (teclado numérico en pantalla; **con la tablet apaisada** —pantalla horizontal de hasta 800 px de alto— se parte en dos columnas, logo/título/puntos del PIN a un lado y el teclado al otro, para no tener que scrollear; en vertical queda en una columna; con teclado físico también sirve, con Enter para ingresar). El PIN identifica a **una persona** (cada operario tiene el suyo; las estaciones de trabajo no tienen login). Con un PIN incorrecto avisa y limpia el campo; tras 8 errores seguidos se bloquea unos minutos.

- Si alguien con la sesión vigente entra directo a `/login` (por ejemplo desde un acceso directo tras cerrar el navegador), la app lo manda al inicio en vez de mostrarle el PIN; la sesión se valida contra el backend, así que con un token vencido o inválido, o con el backend caído, se ve el ingreso normal.
- La sesión dura **12 horas** (configurable en el backend) y se guarda en una cookie que el navegador no puede leer. En la **barra de navegación** (arriba, en todas las pantallas) se ve **quién está conectado** (nombre y apellido; en pantallas anchas, también su rol y sus estaciones de trabajo), con el botón **Salir**. Si la sesión vence, o si dan de baja al usuario mientras la usa, la app lo manda otra vez al ingreso de PIN.
- Las personas (nombre, apellido, PIN, rol y estaciones) **se administran desde la app**, en **Usuarios** (ver abajo). Los roles y sus permisos siguen en la base (ver el [README del backend](../backend/README.md#9-usuarios-roles-y-permisos)).
- **La app muestra solo lo que el rol puede hacer** (y el backend lo vuelve a validar en cada acción):

| Rol | Qué ve y qué puede hacer |
|---|---|
| `admin` / `tecnica` | Todo: agregar, archivar y eliminar órdenes; escanear y marcar piezas; subir y eliminar documentación; anotar y borrar anotaciones |
| `fabrica` (operarios) | Ver órdenes, pedidos, módulos, despieces y documentación; **Escanear** y **Finalizado / Pendiente** por pieza; **anotar** sobre los documentos (puede deshacer lo que anota en esa sesión, pero **no** borrar anotaciones ya guardadas); **completar las planillas de Termolaminado de sus estaciones de trabajo** y ver sus registros. No ve "Agregar orden", Archivar ni Eliminar, ni subir/eliminar documentos |
| `gerencia` | Solo lectura: no ve "Escanear" (entrar a `/escaneo` lo devuelve al listado), ni botones de piezas, ni "Anotar", ni subir/eliminar. Ve los registros, indicadores y la planificación de Termolaminado. Desde 2026-12-18 tiene su propia barra (ver abajo) y entra directo a Indicadores |

La barra de navegación es **mobile first**: en celular y tablet (menos de 1024 px) muestra logo, usuario, «Salir» (solo ícono en celular) y un botón **Menú** que despliega todas las secciones agrupadas en botones grandes (se cierra con Escape, tocando afuera o al elegir una); desde 1024 px cada área es un **menú desplegable** con sus *Planillas* y su *Consulta* (**Termolaminado**: Lijado, Encolado, PVC y Registros; **Calidad**: Escanear, Parte Diario, Reclamos y Registros; `diseño.md` §23.25) y la **tuerca** de la derecha agrupa **Configuración de Fábrica** y **Configurar Usuarios** (`components/nav-links.tsx`; alto fijo `--barra-h` 3.5rem; `diseño.md` §23.24). Suma, según los permisos: en Termolaminado, **Lijado · Encolado · PVC** (solo los tipos de planilla de las estaciones de trabajo del usuario; técnica y admin, que no tienen estación, ven los tres y eligen la estación al entrar), **Planificación** (entrada propia, fuera del grupo Termolaminado: cada uno ve la de sus estaciones, p. ej. la de Calidad), **Registros**, **Indicadores** (entrada única fuera de los grupos, con pestañas Calidad y Termolaminado; solo técnica, gerencia y admin; `fabrica` no los ve), bajo la tuerca, para técnica **Configuración de Fábrica** (estados de producción y estaciones de trabajo) y, con `usuarios.gestionar` (técnica y admin), **Configurar Usuarios**.

**Gerencia** (solo lectura) tiene otra barra: **Indicadores** · **Estaciones de trabajo** (menú con Termolaminado › Registros, Calidad › Registros y Reclamos, Armado › Registros) · **Planificación** · **Órdenes**. No ve Escanear ni Parte Diario (lo mismo está en Indicadores y Registros). Al ingresar, y tocando el logo, va a **Indicadores › Calidad**. Ver `diseño.md` §25.

### Usuarios (`/usuarios`, técnica y admin)

Cada **usuario es una persona** (operario, técnica, gerencia o admin) con su **nombre y apellido**, su **PIN** y su **rol**. Las **estaciones de trabajo** (termolaminado1, mecanizado1…) no tienen login: se crean en Termolaminado › **Configurar** y a cada persona se le asignan las estaciones en las que trabaja (puede estar en varias; técnica, gerencia y admin pueden no tener ninguna). Las estaciones definen qué planillas completa y qué estado marca en la planificación.

- **Listado**: nombre y apellido, rol, estaciones, **PIN** y último acceso. **Ocultar PIN / Mostrar PIN** tapa o muestra los PIN de todo el listado (por ejemplo, si hay alguien mirando la pantalla). Filtros: **Estación** (todas, sin estación o una en particular), **Estado** (activos —por defecto—, dados de baja o todos) y **Buscar** por nombre o apellido.
- **Nuevo usuario** y **Editar**: nombre, apellido, PIN (de **4 a 10 números**, con el ojo para verlo u ocultarlo), rol y estaciones (casillas). **PIN** abre solo el cambio de PIN. El PIN no puede ser el de otra persona y no puede haber dos personas con el mismo nombre y apellido (sin importar mayúsculas): si pasa, el formulario muestra el motivo en rojo y no se cierra.
- **Roles**: técnica puede dar cualquier rol menos **admin**; **nadie crea usuarios admin desde la app** (el alta de un admin se hace por base), solo un admin edita admins (técnica ni siquiera los ve en el listado). Nadie puede cambiar su propio rol: el selector de tu propia fila está bloqueado.
- **Dar de baja** (con confirmación) deja a la persona sin acceso a la app, pero **no la borra** (sus estaciones quedan asignadas): las planillas que completó conservan su nombre. Se ve con el filtro «Dados de baja» y **Reactivar** le devuelve el acceso con su rol y sus estaciones. Nadie puede darse de baja a sí mismo (su fila dice «Vos» y el botón está deshabilitado).

### Tokens del MCP (`/usuarios` › pestaña «Tokens del MCP», solo admin)

El **MCP** deja que Claude (Claude Code o Claude Desktop) consulte la app desde una PC de la fábrica. Para eso la PC necesita un **token**: una clave que actúa con el rol de una persona (admin, técnica o gerencia; fábrica no). Solo el **admin** los administra; en `/usuarios` aparece la pestaña **«Tokens del MCP»** (el resto de los roles no la ve). Todo es de solo lectura, salvo la carga de órdenes y archivos, que solo puede hacer el admin y desde Claude Code. Detalle en `diseño.md` §22 y en el [README del backend](../backend/README.md#mcp-rama-featuremcp).

- **Lista**: por token se ve la persona y su rol, el nombre (por ejemplo «PC oficina técnica»), el comienzo del token (`nst_abcd…`; el resto no se puede ver), quién y cuándo lo creó, cuándo **vence**, el **último uso** (o «Nunca») y su **estado**: **Activo** (verde), **Vencido** (ámbar) o **Revocado** (rojo). Arriba van los activos, los que vencen antes primero. Si a un token activo le faltan **7 días o menos**, aparece un aviso en **ámbar** debajo de la fecha («Faltan N días», «Falta 1 día» o «Vence hoy»): conviene extenderlo o regenerarlo antes.
- **Nuevo token**: elegí la persona (solo aparecen usuarios activos que pueden usar el MCP), un nombre que diga en qué PC va y los **días de duración** (60 por defecto; de 1 a 365). Los tokens **siempre vencen**.
- **El secreto se muestra una sola vez**: al crear o regenerar se abre un diálogo con el **token** y el **comando listo** para conectar Claude Code (ya trae la dirección de la app y el token), cada uno con su botón **Copiar**. Dice «No se vuelve a mostrar»: copialo antes de cerrar; al cerrar, la app lo descarta. Si se pierde, hay que regenerar.
- **Regenerar**: el token actual deja de funcionar y se crea uno nuevo para la misma persona y con el mismo nombre (se muestra una sola vez). Después hay que volver a conectar la PC con el comando nuevo.
- **Extender**: elegí la nueva fecha de vencimiento (desde mañana hasta casi un año). No está disponible en un token revocado.
- **Revocar**: el token deja de funcionar ya mismo y queda en la lista como revocado.
- **Eliminar**: desaparece de la lista y, si estaba activo, deja de funcionar. No se puede deshacer.
- Cada acción pide confirmación, como el resto de la app.

**Cómo se conecta una PC** (pasos simples; el admin da el token y el comando):

1. El admin crea el token en esta pestaña y te pasa el **comando** que muestra el diálogo (es privado: contiene el token, no lo compartas ni lo pegues en chats).
2. La PC tiene que estar en la **red de la fábrica** y tiene que **confiar en el certificado** de la app: en Windows, con la carpeta `infra\certificado-portable` (doble clic en `instalar-certificado.bat`). Para Claude Code, además, hay que definir la variable de entorno `NODE_EXTRA_CA_CERTS` con la ruta del archivo `.crt` (`certificado-para-tablets.crt`); lo hace quien administra la PC.
3. Abrí una terminal en esa PC, pegá el comando y Enter. Tiene esta forma:

   ```
   claude mcp add --transport http --scope user seguimiento <URL de la app>/api/mcp --header "Authorization: Bearer <token>"
   ```

4. Abrí Claude Code y preguntale cosas de la app («¿qué le falta cargar a la orden 264703?»). Si responde que el token es inválido, vencido o revocado, pedile al admin uno nuevo.

Claude solo sabe lo que está cargado en la app (órdenes, documentación, planificación y planillas): si algo no aparece, lo dice. Cuando le pidas un archivo, te devuelve un **link** a la pantalla correspondiente en vez del archivo.

### Aviso de red

La app exige que el dispositivo esté en la red de Neostone SA. Como un navegador no puede leer el nombre del Wi-Fi, lo que se comprueba es que el servidor sea alcanzable: cada 5 segundos la app consulta `/red/estado`, y tras 2 fallos seguidos cubre toda la pantalla con un aviso hasta que vuelva la conexión (se recupera sola):

- **"No estás conectado a la red de Neostone SA"**: el dispositivo no llega al servidor (Wi-Fi caído, otra red).
- **"No se puede comunicar con el servidor"**: el dispositivo llega al frontend pero el backend no responde.

No valida desde qué red entra el dispositivo (una VPN o datos móviles que lleguen al servidor pasarían). Ver `components/network-guard.tsx`.

### Confirmación en cada acción

Todo botón que modifica datos (finalizar o volver a pendiente una pieza, archivar, eliminar una orden, dar de baja o reactivar un usuario, desactivar o reactivar una estación) abre primero un diálogo con **Cancelar** / **Aceptar**. La acción recién se ejecuta al aceptar; mientras corre, el botón muestra los tres puntos animados. Si el backend la rechaza, aparece un aviso con el motivo. Eliminar una orden pide además escribir la palabra `confirmar`.

### Solo las piezas se marcan a mano

Los únicos botones de estado están en la Vista 4, por pieza: **Finalizado** (la marca como cortada; se deshabilita si ya lo está) y **Pendiente** (deshace el corte; se deshabilita si está pendiente). El estado de módulos, pedidos y órdenes **no se toca a mano: se calcula solo** a partir de las piezas y se actualiza en todas las vistas:

- Con la primera pieza cortada, el módulo, el pedido y la orden pasan a "En producción" / "En proceso".
- Cuando **todas** las piezas de un módulo están cortadas, el módulo pasa a "Finalizado"; cuando todos los módulos de un pedido están finalizados, el pedido; y cuando todos los pedidos, la orden pasa a "Lista".
- Al deshacer una pieza, lo finalizado deja de estarlo; y si no queda ninguna pieza cortada, el módulo (y su pedido y su orden, si no tienen nada más avanzado) vuelven a "Pendiente".

Las piezas que nunca pasan por el escaneo de Rover (fondos, paneles sin etiqueta) se dan por cortadas con su botón "Finalizado", para poder cerrar el módulo.

### Vista 1 — Listado de órdenes (`/`)

La pantalla principal. Muestra una tabla con las órdenes de fabricación sincronizadas desde TeoWin que **no están archivadas**: número de orden, descripción, cantidad de pedidos y estado.

- **Buscador**: arriba de la tabla. Filtra mientras se escribe, por número de orden (el corto o el de fabricación), por **número de pedido** o por descripción; no distingue mayúsculas ni acentos. Si la orden apareció por un pedido, debajo de la descripción se ve cuál coincidió ("Pedido S1-00909"). Solo busca entre las órdenes de la vista actual (activas o archivadas). En la tablet, al tocar Enter el teclado se contrae (lo mismo en el buscador de los filtros de columna de la Vista 4).
- **Botón "Agregar orden"** (carga en dos pasos, `modules/orden`): escribís el número de orden de fabricación (el de la etiqueta de corte, ej. `263.500.002` → `263500002`) y tocás **Revisar orden**; esto llama a `POST /ordenes/previsualizar` y **no carga nada**. Si el número no existe en TeoWin, ya estaba cargada, no tiene piezas de corte o falló la lectura de las partidas, avisa con el mensaje del servidor.
  - **Sin diferencias** entre el despiece y la partida (termolaminado): se muestra un resumen y **Cargar orden** (con confirmación) trae pedidos, módulos y piezas.
  - **Con diferencias** (o módulos «sin piezas de corte»: la partida los marca termolaminados pero TeoWin no los manda a cortar): aparece el aviso «El despiece no coincide con la partida» y, por pedido, la lista de módulos con su id, descripción, cantidad según despiece y según partida. Por cada uno se elige **Despiece**, **Partida** o **Manual** (entero, 0 o más; botones grandes para tablet). Se ve el **total de termolaminado del pedido en vivo**. **Cargar orden** queda deshabilitado hasta resolver todos; al confirmar se envían las `resoluciones` en `POST /ordenes`. Si el servidor responde 422 con módulos pendientes, quedan marcados en rojo. Si se cancela o se cierra, no queda nada cargado.
  - **Módulos ocultos en 3D**: si la orden tiene artículos marcados «ocultos en 3D» en TeoWin, arriba de todo aparece el aviso informativo «Módulos que TeoWin no corta», con la lista por pedido (módulo, descripción y `FAMILIA/ARTÍCULO`). TeoWin no los despieza ni los manda a cortar, así que revisá si se cortan por fuera. Es solo un aviso: no bloquea la carga. Si además uno de esos módulos tiene diferencia, en la lista de diferencias muestra «Artículo oculto en 3D: TeoWin no lo despieza ni lo manda a cortar.». Si la orden no tiene ocultos, no aparece. Detalle en `diseño.md` §21.13.
  - El total **queda fijo**: solo se cambia eliminando la orden y volviéndola a cargar. Se ve en la tabla de módulos (columna «Termolaminado»), en el detalle del módulo (origen, y quién y cuándo lo resolvió) y en el pedido (`termo_total`); las órdenes cargadas antes de este cambio no muestran nada.
- **Botón "Escanear"**: lleva a la Vista 5 (cámara).
- **Botón "Ver archivadas" / "Ver activas"**: alterna entre el listado principal y las órdenes archivadas (`/?archivadas=1`).
- **Por fila**:
  - **Archivar** / **Desarchivar**: oculta la orden del listado principal (o la trae de vuelta). No la elimina ni cambia su estado: sus piezas se siguen pudiendo escanear.
  - **Cesto** (ícono, sin texto): elimina la orden con un borrado lógico (pide escribir `confirmar`). La orden, sus pedidos, módulos y piezas quedan marcados como eliminados pero el historial se conserva; las etiquetas ya impresas dejan de ser válidas; TeoWin no se toca. Después se puede volver a agregar el mismo número.
- Click en el número de orden o en la descripción → entra a la Vista 2 de esa orden.
- **Reordenar la cartera** (con `ordenes.gestionar`): cada fila tiene un asa (⋮⋮) a la izquierda para arrastrarla y cambiar su lugar (mouse, dedo manteniendo apretado un instante, o teclado: espacio, flechas, espacio). El orden es **global y compartido**: lo ven todos los usuarios, también en las archivadas, y las órdenes nuevas van al final. Con el filtro por línea se reordena lo que se ve; con una búsqueda de texto escrita las asas se ocultan (borrá la búsqueda para ordenar). Si el servidor lo rechaza, la orden vuelve a su lugar y aparece un aviso.

### Vista 2 — Pedidos de una orden (`/ordenes/:id`)

Los pedidos que forman parte de la orden seleccionada: número de pedido, cliente/referencia, cantidad de módulos y estado.

- Click en el número de pedido o en el cliente → entra a la Vista 3 de ese pedido.
- **Botón "Hojas de corte"** (arriba, junto al estado de la orden): lleva a la pantalla de hojas de corte de la orden (ver [Documentación digital](#documentación-digital-y-anotaciones)).
- Solo lectura: el estado de cada pedido se calcula a partir de sus módulos. Cuando **todos** los pedidos de una orden quedan finalizados, la orden pasa sola a "Lista".

### Vista 3 — Detalle de un pedido (`/pedidos/:id`)

Cuatro secciones, con una **barra fija arriba** para saltar entre ellas (**Modulación**, **Documentación**, **Planos**, **Escenas 3D**; cada botón muestra su cantidad, resalta la sección que estás viendo, y la Documentación lleva un punto ámbar si falta la Nota de Pedido o el Detalle de Remisión):

- **Modulación**: los módulos (muebles) del pedido: id, descripción, cantidad de tipos de pieza, **Termolaminado** (piezas a termolaminar de ese módulo; «—» si la orden se cargó antes de esta función) y estado. Click en el id o en la descripción → Vista 4 de ese módulo. Solo lectura: el estado de cada módulo se calcula a partir de sus piezas. En el encabezado del pedido se ve el **total de termolaminado del pedido** (`termo_total`); ese total incluye los módulos «sin piezas de corte» (los que la partida marca termolaminados pero TeoWin no manda a cortar): no aparecen como filas de la tabla porque no tienen piezas que seguir, pero su cantidad ya está sumada.
- **Documentación**: Nota de Pedido y Detalle de Remisión (obligatorios, se marca "Falta cargar" si no están) y documentación adicional (escandallo, herrajes, accesorios).
- **Planos**: los planos del pedido (no todos los pedidos los llevan).
- **Escenas 3D**: las escenas `.3d` de TeoWin del pedido, para ver en 3D (ver [Escenas 3D](#escenas-3d-de-teowin)).

Ver [Documentación digital](#documentación-digital-y-anotaciones).

### Vista 4 — Piezas de un módulo (`/modulos/:id`)

El detalle más fino: cada pieza física de ese módulo con **Código** (el de la etiqueta; "—" si la pieza no tiene etiqueta), **Familia**, **Artículo**, **Descripción**, **Color**, **Medidas** y **Estado** individual (Pendiente / Cortada).

- **Filtros estilo Excel** en Familia, Artículo, Descripción, Color, Medidas y Estado (no en Código ni en la acción). Cada ícono de embudo abre una lista de valores con checkbox y un buscador. Los filtros se **combinan** entre columnas y son **dinámicos**: las opciones de cada columna se recalculan según los otros filtros activos. Arriba de la tabla se ve el conteo ("10 de 40 piezas") y un botón para limpiar todo.
- **Termolaminado del módulo**: debajo del título, cuántas piezas se termolaminan, cómo se decidió (según despiece, según partida o cargado a mano) y, si hubo que resolver una diferencia, qué decía el despiece y qué la partida, quién la resolvió y cuándo. No se muestra en órdenes cargadas antes de esta función.
- **Finalizado / Pendiente** por pieza (la única acción de estado manual). "Finalizado" marca la pieza como cortada a mano: se usa para las piezas que **nunca pasan por el escaneo de Rover** (fondos, tapajuntas, paneles sin etiqueta) — es la única forma de darlas por resueltas.

### Vista 5 — Escaneo (`/escaneo`)

Pantalla completa pensada para tablet: la cámara ocupa toda la pantalla y, a la derecha, un **sidebar transparente con el historial de la sesión** que se superpone a la imagen (las tarjetas tienen estilo "vidrio": translúcidas y desenfocadas, con un leve tinte verde o amarillo; la lista se desplaza con el dedo y la cámara sigue visible y activa entre tarjetas) ("modo continuo": no hay que tocar nada entre un escaneo y otro, la cámara queda siempre escuchando).

- **Mira**: un rectángulo con esquinas marcadas y una línea de barrido, con el resto de la imagen atenuada, para apuntar el código de barras. Es solo una guía visual: el lector busca el código en todo el cuadro.
- Apunta la cámara al código de barras de la etiqueta de corte (siempre 7 dígitos).
- **Motor de lectura**: `BarcodeDetector` nativo si el navegador lo tiene (celulares Android, muy rápido), si no zxing. `/escaneo?debug=1` muestra una franja con el motor, la cámara y la resolución.
- **Cooldown de 3 s**: después de cada lectura válida, la cámara ignora cualquier código durante 3 segundos (cuenta desde que responde el servidor).
- Al reconocer un código válido se agrega arriba del sidebar una **tarjeta** con el resumen (orden, pedido, pieza, medidas, color, código y el módulo con su id entre paréntesis). Hay **una tarjeta por pieza**: si se vuelve a escanear la misma, su tarjeta sube al principio con el resultado más reciente. El historial guarda hasta 100 piezas.
  - **Verde** ("Pieza registrada"): la pieza era nueva. Pasa a "Cortada", y si era la primera de ese módulo/pedido/orden, todos suben de "Pendiente" a "En producción" (o "En proceso" en la orden).
  - **Amarillo** ("Pieza ya escaneada anteriormente"): la pieza ya estaba cortada; no cambia nada.
- **Tocar una tarjeta** lleva al despiece del módulo (Vista 4) con esa pieza **resaltada y centrada** en la tabla; en esa pantalla, "← Volver al escaneo" regresa a la cámara y el historial sigue ahí.
- **El historial dura lo que dura la sesión de login** y vive solo en el navegador del dispositivo (no se guarda en la base). Se borra al **cerrar sesión (Salir)**, al **iniciar sesión de nuevo** (otra sesión no hereda el historial) y cuando la sesión **vence** (12 h; si la pantalla está abierta se limpia en el momento). Recargar la página o cerrar la pestaña **no** lo borra mientras la sesión siga vigente.
- **En pantallas angostas** (menos de 768 px, ej. tablet vertical) el sidebar es un panel que se abre con el botón **"Escaneadas (N)"** (arriba a la derecha), que toma el color del último escaneo (verde o amarillo).
- Si el código no corresponde a ninguna pieza (o pertenece a una orden eliminada), aparece un cartel de error arriba de la cámara (no se agrega tarjeta) — la cámara sigue funcionando, no hay que reiniciar nada. Si la cámara no se puede usar, el aviso reemplaza a la cámara pero el sidebar sigue visible.
- **Botón "Volver"** (esquina superior izquierda, siempre visible sobre la imagen de la cámara): vuelve a la Vista 1.

---

## Documentación digital y anotaciones

Permite consultar en la tablet, y **anotar**, los documentos que antes bajaban en papel.

### Dónde está cada cosa

| Qué | Dónde | Cómo se carga |
|---|---|---|
| **Hojas de corte** (PDF) | Vista 2, botón "Hojas de corte" (`/ordenes/:id/hojas-corte`) | "Cargar hoja de corte": nombre + PDF. Una orden puede tener varias (ej. MDP y MDF, cada una con su nombre) |
| **Nota de Pedido**, **Detalle de Remisión** (obligatorios) | Vista 3, sección Documentación | Botón "Subir" de cada tarjeta |
| **Escandallo de Placares**, **Herrajes de Producción** y **Accesorios de Instalación** (Placares o Cocinas) | Vista 3, "Documentación adicional" | Se elige el tipo (se autoselecciona al reconocer el título del PDF) y se sube. Herrajes y accesorios de Placares y de Cocinas son tipos distintos porque salen de reportes distintos |
| **Planos** (imagen JPG/PNG/WEBP o PDF) | Vista 3, sección Planos | Archivo + nombre + módulo (opcional) |

Se pueden cargar varios del mismo tipo (ej. una remisión parcial), con un nombre opcional. Eliminar pide confirmación y es un borrado lógico (se puede volver a cargar).

### Verificación al subir

Antes de subir un PDF de TeoWin, la app lee su primera hoja y **bloquea** la carga si:

- es de otra orden (hojas de corte: busca `Orden NNN`), o de otro pedido (documentos: busca el código `NN-NNNNN`), o
- parece ser de otro tipo que el elegido (por el título: "Nota de Pedido", "Detalle de Remisión", "Escandallo", "Herrajes…", "Accesorios…", y "Placares"/"Cocinas").

Si el PDF no tiene texto (un escaneo) no se puede verificar y se deja pasar. Los planos son imágenes: no se verifican.

### El visor

Se abre con **Abrir**. Muestra todas las hojas en una columna con scroll; solo dibuja las cercanas a la pantalla (una orden puede tener 80 hojas).

- **Arriba**: Volver, título, número de hoja (se puede escribir un número y Enter para saltar), zoom − / + (50 % a 300 %), "ajustar al ancho" y **Anotar**.
- Las anotaciones siempre se **ven**; solo se pueden crear tocando **Anotar** (así el operario no dibuja sin querer). Lo que se anota **no se guarda al instante**: queda en la pantalla hasta tocar **Listo**, que guarda todo y vuelve al modo lectura. **Descartar** (aparece si hay cambios) tira lo no guardado; si hay cambios sin guardar, **Volver** y cerrar la pestaña avisan antes de perderlos.
- **Herramientas** (modo Anotar): **Mover** (scroll y zoom con normalidad), **Lápiz**, **Resaltador** (translúcido), **Texto** (tocá un lugar, escribí y Enter), **Borrar** (tocá una anotación para quitarla) y **Deshacer** (revierte, paso a paso, lo que se hizo *en esta sesión de edición*: nunca toca lo que ya estaba guardado). Cuatro colores y tres grosores. Con Lápiz o Resaltador el dedo **dibuja** (no scrollea): para moverte, pasá a "Mover".
- **Notas del documento**: en modo Anotar se pueden agregar notas que valen para todo el documento (ej. "Págs. 77 a 80: MDF, bajan aparte"). Se muestran **siempre**, en una franja amarilla arriba.
- **Varias tablets**: las anotaciones se guardan en el servidor al tocar **Listo** y cada visor abierto se refresca cada 20 segundos (lo que otro dispositivo todavía no guardó no se ve).
- El archivo original **nunca se modifica**: las anotaciones se dibujan encima. Se guardan con coordenadas relativas al tamaño de la página (se ven igual con cualquier zoom o dispositivo).
- **Permisos**: el botón **Anotar** solo aparece con el permiso `documentacion.anotar` (admin, tecnica y fabrica); **Borrar** (la herramienta y la X de las notas) sobre anotaciones **ya guardadas**, solo con `documentacion.anotaciones.eliminar` (admin y tecnica); esos borrados también se aplican recién al tocar **Listo** y se pueden deshacer antes. **Deshacer** lo tienen todos los que pueden anotar, pero solo sobre cambios de la sesión en curso. Subir y eliminar documentos requiere `documentacion.gestionar`. Gerencia solo ve. No se registra quién anotó.

### Para quien programa

- `modules/hoja-corte/components/hoja-corte-visor.tsx` es **el visor de todos los documentos** (a pesar del nombre): recibe `src`, `anotacionesUrl`, `tipoArchivo` (`"pdf"` por defecto, `"imagen"` para planos) y los permisos `puedeAnotar` / `puedeEliminarAnotaciones` (ambos `false` por defecto: sin ellos el visor es de solo lectura). Cada página que lo usa los calcula con `puede(sesion, PERMISOS.…)`.
- Las anotaciones usan `hooks/use-anotaciones.ts` (altas y bajas optimistas con reversión, refresco periódico) y se dibujan en una capa SVG por página (`anotaciones-capa.tsx`).
- Para sumar otro tipo de documento: tabla + rutas en el backend, route handlers proxy, y reutilizar el visor pasándole su `anotacionesUrl`.

### Escenas 3D de TeoWin

Cada pedido puede tener una o más **escenas 3D** (el archivo `.3d` que TeoWin guarda por pedido), solo para ver: **no se anotan**.

- **Subir** (permiso `documentacion.gestionar`): en la sección **Escenas 3D** del pedido, elegir el `.3d`, ponerle un nombre y **Subir**. El backend lo interpreta al recibirlo; si no es un `.3d` válido o no tiene nada que mostrar, avisa. **Eliminar** (cesto) pide confirmación y es un borrado lógico; se puede volver a cargar.
- **Límite de tamaño**: hasta 40 MB. Como la subida pasa por `proxy.ts`, Next.js bufferea el body y por defecto lo corta en 10 MB sin avisar (la escena quedaba truncada); por eso `next.config.ts` define `experimental.proxyClientMaxBodySize: "45mb"` (mayor que el límite del backend). Si se sube el límite del backend, subir también este valor.
- **Abrir** (permiso `documentacion.ver`): muestra la sala (suelo y paredes interiores) con los muebles. **Arrastrar** gira, **rueda o pellizco** acerca, **dos dedos / botón derecho** desplaza. **Escena completa** o un **módulo** aislado desde la lista (el número es el mismo de la tabla de Modulación); **Paredes** las oculta; **Reencuadrar** vuelve a la vista inicial. Las paredes son de una sola cara, así que desde afuera se ve a través de ellas.
- **Cajones y puertas**: **Abrir cajones / Cerrar cajones** abre o cierra todos los cajones; el botón de **puertas** recorre *cerradas → hoja 1 abierta → hoja 2 abierta → cerradas*. También se puede **tocar un cajón o una hoja** para abrirla o cerrarla (un toque, no un arrastre). Parte siempre cerrado.
- **Texturas**: los materiales se ven con su textura real (melaminas de Placares, papel pintado, cemento, parquet); mientras cargan, o si una textura no existe, se ve el color medio del material. Se pidieron por catálogo (4 Placares, 3 Cocinas, 641 decoración).
- **Revestimientos de baldosas**: paredes y piso con patrón de baldosas (ej. cemento 200×200) se ven con la textura entera en cada baldosa y una junta oscura, como en TeoWin; un piso sin material se ve gris claro.
- **Puertas con bisagra**: el botón **Abrir puertas batientes** las abre todas (o tocar una hoja). El lado de la bisagra se calcula respecto del mueble (la hoja derecha de un mueble de cocina está girada 180°). Los tiradores marcados como invisibles en TeoWin no se dibujan. Las puertas de paso de vidrio se ven translúcidas.
- **Puertas de paso**: la pared tiene un hueco donde va la puerta (se ve el vidrio y su marco). Las paredes se dibujan solo de un lado: desde afuera de la sala no se ven.
- **Vista frontal**: botón que mira la escena de frente y a la altura de la vista (como el editor de TeoWin); sirve para comparar con una captura. Se ven también cortinas, barandas, maderas, tubos y vidrios (mallas); la foto de paisaje se ve sin sombras.
- **Mesada**: casilla que muestra u oculta la mesada y las losas de encimera; **arranca destildada** (es decorativa y TeoWin no siempre la muestra). Solo aparece si la escena tiene mesada.
- **Tiras de canto negras** (marcos de puertas): se dibujan como una caja del tamaño de la tira.
- **Alcance**: muebles, paredes, pisos, zócalos, encimeras, ventanas y puertas de paso (con hueco en la pared), griferías, cortinas y la decoración de los catálogos de TeoWin. No se dibujan los herrajes (bisagras, manillones) ni el marco de cada hoja de una puerta de paso. Los catálogos de decoración y equipamiento no se animan. Detalle: `diseño.md` §13.
- Para programar: el visor es `modules/escena-pedido/components/escena-visor.tsx` (three.js, sin dependencias de la lógica de negocio); recibe la geometría ya interpretada (`Escena3D`). Las texturas se piden por `/texturas-3d/<catálogo>/<código>`; el UV es por medida real (`TILE_*_MM`). Las animaciones son grupos de three.js (`Animable`) que `avanzarAnimaciones` desplaza; los colores de respaldo están en `COLOR_MATERIAL`.

---

## Seguimiento de Termolaminado

Parte diario digital de las tres subestaciones, en el orden del proceso: **Lijado → Encolado → PVC**. Detalle de las decisiones: `diseño.md` §14. Una planilla es de una **estación de trabajo** (`termolaminado1`…) y un día: los operarios de la estación entran cada uno con su PIN (rol `fabrica`) y completan la planilla de la estación.

### Cómo se completa una planilla (`Lijado`, `Encolado` o `PVC` en la barra)

- **Elección de estación**: la planilla es **una por estación de trabajo + tipo + día**. Si el usuario está en **una sola** estación con ese tipo de planilla, el botón de la barra entra directo (`/planillas/lijado/<estación>`); si está en **varias**, aparece una pantalla para **elegir en cuál** está trabajando, y en el formulario un enlace **Cambiar de estación**. El título dice la estación («Planilla de Lijado — termolaminado1»). Técnica y admin (sin estación propia) ven todas las estaciones que tienen esa planilla y pueden abrir y corregir la de cualquiera. Si el usuario no está en ninguna estación con ese tipo, la pantalla avisa que le pida a técnica que lo asigne.
- Se abre la planilla **de hoy** (la fecha se puede cambiar arriba; si ya hay una de ese día de esa estación, se abre esa). Cada **ítem** es un pedido trabajado: **N° de pedido** (mayúsculas, con sugerencias), **hora de inicio y fin** en formato de 24 horas (se escriben solo los números, `1545` → `15:45`; el botón **Ahora** pone la hora actual) y la **cantidad de piezas**. **PVC es distinto**: cada tarjeta es una **tanda de mesas** (lo que se armó entre una hora de inicio y una de fin). Se elige el **tamaño** con dos botones grandes (**Mesa chica** / **Mesa grande**) y la **cantidad de mesas**; debajo va la lista de **pedidos** de la tanda, cada uno con su **N° de pedido** (con sugerencias) y **cuántas piezas de ese pedido entraron en la tanda** (el total de la tanda es la suma de esas piezas, no es por mesa; por ejemplo 3 mesas grandes con 10 piezas de RO-01315, 5 de SN-00069 y 15 de 26-02345 son 30 piezas). **El N° de pedido no admite espacios** (la barra espaciadora no escribe nada y los espacios pegados se quitan): cada pedido va en su propia línea. **Agregar pedido** suma un pedido a la tanda (hasta 30) y la **×** lo quita; siempre queda al menos uno a la vista, y los pedidos que se dejan totalmente vacíos se descartan al guardar. Además: **Color** (código en mayúsculas, sin puntos, con sugerencias de los ya usados), **Colocación PVC**, **Corte y perfilado** y **Observaciones**. Arriba de la planilla de PVC se ven los **totales del día** (mesas chicas, mesas grandes y piezas) y cada tanda muestra su total de piezas. **Agregar ítem** (en PVC, **Agregar tanda de mesas**) suma una fila; **Quitar** la saca. Un día puede tener varias tandas (por tamaño, color u horario).
- **Nombre en pantalla (PVC)**: cada tanda de mesas se muestra como **«Registro N»** (título, botón «Agregar registro», totales, detalle, Registros e Indicadores). En este README y en el código se la sigue llamando «tanda».
- **Tipo de registro** (las tres planillas): al agregar un ítem (o una tanda en PVC) **primero se elige el tipo**, con botones grandes, una sola vez por registro. El tipo se ve siempre en una **etiqueta de color** junto al título del ítem, en **Registros**, en **Trazabilidad** y en el **detalle**. Cada tipo pide distintas cosas:
  - **Pedido**: el pedido **se elige de una lista con búsqueda** (botón «Elegir pedido»; no se puede escribir un código libre). La lista trae solo los pedidos **cargados en la app con piezas a termolaminar** y muestra **«Quedan N de M»** para esa planilla (Lijado, Encolado y PVC cuentan por separado, sin distinguir color; los borradores también cuentan). La cantidad **no deja escribir más de lo que queda**: se corta al máximo, el campo dice «Máx. N» y debajo se ve el contador. El máximo descuenta también lo ya tipeado en **otros ítems o tandas de la misma planilla** para ese pedido, aunque todavía no esté guardado (en PVC, también entre las líneas de una tanda). Ejemplo: pedido de 42, el martes se cargaron 22 en Lijado → el miércoles el máximo es 20. Un pedido sin piezas disponibles aparece como «No quedan» y no se puede elegir. Si el servidor igual rechaza el tope (otro dispositivo cargó en el medio), el aviso aparece **junto al registro** («quedan N de M, intentaste cargar X») y **no se pierde nada de lo tipeado**.
  - **Reproceso**: el pedido se elige de la lista de **pedidos cargados en la app** (búsqueda por 2 o más caracteres); la cantidad es libre.
  - **Reclamo**: código **HT-** seguido de números (el «HT-» ya está puesto; solo se escriben los números); cantidad libre.
  - **Muestras**: sin pedido (la app pone «MUESTRA»): solo la **cantidad de piezas** (en PVC, además **color** y **mesas**; una sola cantidad por tanda).
  - **Cantos**: **código de pedido libre**, **hora de inicio y de fin** (las dos obligatorias al guardar); sin cantidad ni mesas.
  - **Anterior**: los registros que ya existían antes de este cambio se muestran con la etiqueta «Anterior» y se corrigen como siempre (sin tope ni cambio de formulario). No se puede elegir «Anterior» para registros nuevos.
  - **Cambiar tipo** (botón en cada registro, salvo «Anterior»): se puede corregir el tipo mientras se edita, también en un registro ya guardado como borrador o guardado. Al cambiar se **borra el pedido o código elegido** (cada tipo lo elige distinto; pide confirmar si había uno) y se conservan horas, observaciones y cantidad. Un registro nuevo al que no se le eligió tipo **no se manda al servidor**; para guardar la planilla hay que elegirlo (o quitarlo).
  - Los errores del servidor (400 de formato o campos faltantes, 409 de tope) se muestran **en el registro afectado** además del aviso general, con la numeración de la pantalla («Ítem 2»).
  - La lista y los contadores salen de los proxies `app/planillas-api/pedidos-termolaminado` (`?estacion=&planilla_id=&q=`, y `/<código>`) y `app/planillas-api/pedidos-vigentes?q=`; el componente es `modules/planilla/components/selector-pedido.tsx` (los textos y colores de cada tipo, en `modules/planilla/lib/tipos-registro.ts`).
- **Borrador automático**: todo lo que se escribe se guarda solo en el servidor unos instantes después ("Borrador guardado …"); si se cierra la sesión, se apaga la tablet o se recarga la página, **lo cargado sigue ahí**. Mientras tanto la planilla figura como **Borrador**.
- **Guardar planilla** (botón flotante en la esquina inferior derecha del formulario, siempre a mano) la cierra (queda **Guardada**). Cada ítem necesita su **tipo** y lo que ese tipo pide (pedido o código, hora de inicio y cantidad; en Cantos, hora de inicio y de fin); si falta algo, avisa cuál. En PVC, cada tanda necesita hora de inicio, tamaño, cantidad de mesas (1 o más) y al menos un pedido con su cantidad de piezas, sin repetir el mismo pedido dentro de la tanda (el aviso empieza con «Fila N»). Una planilla guardada **se puede corregir**: se editan los datos y se toca **Guardar cambios**; la app conserva la **versión anterior** (quién, cuándo) y se ve en el historial del detalle (con las fotos de cada ítem, incluso de los que se quitaron en la corrección).
- **Fotos (solo PVC)**: en cada ítem (tanda de mesas, hasta 12 fotos), **Sacar foto** abre la cámara (o **Elegir de la galería**); se pueden subir varias, se ven como miniaturas, se amplían al tocarlas y se borran con la ×. La foto de la pieza se saca antes de termolaminar. En un ítem recién agregado **no hace falta guardar antes**: la foto queda como **Pendiente** en miniatura (solo en el equipo) y se sube sola cuando el ítem se guarda (borrador automático, o **Guardar cambios** si la planilla ya estaba guardada). **Las fotos no se pierden**: apenas se eligen quedan **guardadas en el equipo** y se borran de ahí solo cuando el servidor confirma que se subieron; si se cierra o recarga la pestaña (o el navegador la descarta), al volver a abrir la planilla de ese día las fotos de un ítem que existe **se suben solas**. Si falla la subida de una foto, no se cortan las demás: la que falló queda como **Pendiente** y arriba del formulario se ve **«N fotos sin subir»** con el botón **Reintentar**; también se reintenta en cada guardado. Si quedaron fotos sin subir, al tocar **Guardar planilla** la app avisa «se guardó, pero faltan N fotos» (no dice solo «Planilla guardada»), y al cambiar de fecha o tocar el enlace del historial pregunta antes de salir. Si hay fotos de un registro que nunca llegó a guardarse, aparece el aviso **«N fotos de un registro que no llegó a guardarse»**: se pueden **asignar** a un registro existente o **descartar** (pide confirmación). Si no se puede achicar una foto, avisa «No se pudo achicar la foto; se sube tal cual».
- **Avisos al guardar**: si la planilla no se puede guardar (falta un operario, falta elegir el tipo de un registro, falta la **hora de fin** de un registro —obligatoria al guardar la planilla, salvo en los «Anterior»; el borrador se guarda sin ella—, error del servidor, sin conexión), el aviso sale **en el medio de la pantalla** con el botón **Entendido**. El guardado automático del borrador no abre ese aviso por cada falla de red: muestra el mensaje en el formulario. Si la planilla **cambió en otra pestaña o equipo**, sale el aviso «Esta planilla cambió en otra pestaña o equipo. Recargá para ver lo último.» con el botón **Recargar**; mientras tanto el guardado automático se frena, para no pisar lo que cargó la otra persona (lo que estabas escribiendo en esta pestaña hay que volver a cargarlo).
- **Operarios**: en el encabezado hay un botón por cada **persona de la estación** (las que técnica le asignó en Configurar; botones de 44 px, se tildan al tocarlos) y se tocan los que trabajaron en esa planilla. El servidor manda ya la **preselección** y el bloqueo, y la app los muestra tal cual:
  - **Quien completa la planilla** (si es de la estación) aparece **tildado y bloqueado**: el botón lleva un **candado** y no se puede destildar. Quien entra a una planilla **ya empezada** se suma solo y también queda bloqueado; **los ya bloqueados siguen bloqueados** para todos (nadie saca a otro).
  - Al abrir una planilla **nueva**, vienen preseleccionados los operarios de la **última planilla del mismo tipo de esa estación** (guardada o borrador) en la que figuraste vos, salvo los dados de baja o que ya no están en la estación. Esos preseleccionados **sí se pueden quitar** (solo el usuario de la sesión queda bloqueado).
  - **Técnica y admin** (`planillas.configurar`) pueden cambiar todos los operarios, también los bloqueados, al corregir (no se auto-suman si no son de la estación).
  - Los nombres de planillas viejas (de antes de esta función, sin usuario asociado) se ven con candado como historia y no se tocan.
  - Si la estación **no tiene operarios**, el bloque lo dice («pedile a técnica que asigne personas a la estación») y no hay botones.
  El borrador automático y el cierre mandan los operarios elegidos como **ids de usuario**; el servidor recalcula el bloqueo en cada guardado y la app lo refleja. En registros y detalle se ven con su «Nombre Apellido».

### Planificación semanal (`Planificación`)

Una **planificación** es un cuadro de pedidos que carga la oficina técnica y es **independiente de las estaciones de trabajo** (y de los estados de producción). Hay un **catálogo fijo** con dos: **Termolaminado** y **Calidad**; cada una define el formato de sus filas. Las filas pertenecen a la planificación, no a una estación ni a su nombre. A cada estación se le **asigna** una planificación en Planillas › Configurar › Editar estación, campo **Planificación** (**Ninguna**, **Termolaminado** o **Calidad**): **varias estaciones pueden tener la misma** (hoy Termolaminado1, mañana Termolaminado2: las dos ven las mismas filas, marcas y observaciones) y una estación sin planificación asignada no ve ninguna. **Quién ve cuál**: técnica, gerencia y admin ven **todas** las planificaciones siempre (aunque ninguna estación la tenga, así técnica la carga antes de asignarla); el resto ve las asignadas a las **estaciones activas** de las que es miembro, sin repetir. Se ve en `/planificacion?plantilla=TERMOLAMINADO|CALIDAD&semana=AAAA-MM-DD&item=<id>` (la semana actual primero; flechas para cambiar de semana y lista de las que tienen datos; `item` resalta y lleva a una fila).

- **Termolaminado** se planifica **por semana (lunes a viernes)** en **una sola tabla**: Cliente, N° TW, Estado, N° Orden, Modelo, Color, Compromiso y Observaciones.
- **Calidad** se planifica **por día, de lunes a sábado**: seis secciones (Lunes a Sábado, cada una con su fecha y su botón **Agregar**), cada una con su tabla: Cliente, N° TW, Estado, N° Orden, Modelo, Módulos y Observaciones. El encabezado de la semana dice «Semana del lunes al sábado» con las fechas. Sin color ni compromiso. Al entrar a la **semana actual** de Calidad la pantalla baja sola hasta el **día de hoy** (según el reloj del dispositivo) y lo centra; el día de hoy lleva la etiqueta «Hoy». Si se llega desde el buscador, manda la fila buscada, y los domingos no hay día para centrar.
- **Cliente es texto libre** (no sale del pedido). El **N° TW** identifica el pedido: si coincide exacto con el código de un pedido de la app, la fila queda **asociada** (el N° de orden sale de la orden y Cliente, N° TW y N° Orden son links); si no, la fila queda **sin pedido asociado** y se ve con la etiqueta «Pedido no encontrado», sin links. Se puede editar después: si el N° TW pasa a coincidir con un pedido, se asocia sola. El N° TW no admite espacios.

- **Marcar estados**: a cada **estación de trabajo**, técnica le asigna un **estado de producción** (ej. «Listo Termolaminado»; varias estaciones pueden compartir el mismo); cualquier operario de la estación puede marcarlo. En cada fila, junto al N° TW, el usuario toca **Marcar «…»** cuando el pedido terminó en su estación (pide confirmación) y **Quitar marca** para deshacerlo. Si el usuario está en **varias estaciones con estados distintos**, la fila muestra **un botón por cada estado** que puede marcar («Marcar «Listo Termolaminado»», «Marcar «Listo Mecanizado»»…) y la app manda el `estado_id` elegido. Cada fila muestra los estados marcados con su **color**, y debajo de cada etiqueta **la fecha, la hora y quién lo marcó**; la fila se tiñe con el color del último estado marcado. Si ninguna de sus estaciones tiene estado (o no está en ninguna: técnica, gerencia, admin), ve la planificación pero no puede marcar y un aviso arriba lo dice.
- **Observaciones**: en la columna **Observaciones** de cada fila, la de técnica figura como «Técnica» y debajo las de los usuarios, cada una con **quién la escribió y cuándo**. Cualquier usuario toca **Observación**, escribe (hasta 500 caracteres) y guarda; no hace falta marcar un estado. Cada uno puede **editar** (lápiz, solo las suyas) y **borrar** (cesto, con confirmación) las propias; nadie puede tocar las de otros, salvo técnica, que puede borrar cualquiera. Nada se pierde: el botón **Historial** de la fila muestra cada alta, edición y borrado con quién y cuándo (incluye el texto anterior y las observaciones borradas).
- **Técnica** (permiso `documentacion.gestionar`) además **agrega, edita, quita y ordena** filas (botones **Agregar**, lápiz, cesto y asa). En el diálogo se carga **Cliente** (texto), **N° TW** (campo con buscador sobre los pedidos de la app, que además admite escribir un N° que no está en la lista), y modelo, color, fecha compromiso y observaciones (Termolaminado) o modelo, **cantidad de módulos** (entero, 0 o más) y observaciones (Calidad; el día es el de la sección desde donde se abrió). Al guardar un N° TW que **no existe en la app**, el diálogo avisa («El N° TW … no existe en la app») y ofrece **Corregir** (vuelve al formulario) o **Cargar sin pedido asociado** (pide confirmación). Al editar una fila que ya estaba sin pedido y no se cambió el N° TW, no se vuelve a preguntar.
- **Selector de planificación**: arriba, un botón por planificación visible (Termolaminado, Calidad); con una sola, igual se muestra su nombre en el título («Planificación semanal — Calidad»). La app no recuerda la última elegida. Para sumar otra planificación en el futuro hay que agregar su clave en `types/planificacion.types.ts` (`PlantillaPlanificacion` y `ETIQUETA_PLANTILLA`) y su formato en el backend.
- **Filtro por fecha de compromiso (estilo Excel)** (solo Termolaminado): el embudo junto al título «Compromiso» abre una lista con las fechas que hay en esa semana (y «Vacías»), con cuántas filas tiene cada una; se tildan las que se quieren ver y se toca **Aplicar**. Con filtro activo el embudo se ve oscuro, aparece «se muestran X de Y» con el botón **Quitar filtro**, y **se ocultan las asas** (no se puede reordenar una lista filtrada). El filtro es solo de pantalla: no se guarda ni lo ven otros usuarios, y se pierde al cambiar de semana.
- **Buscador por N° TW**: campo arriba a la derecha. Al tipear (con el campo vacío no pasa nada) lista las filas de esa planificación cuyo N° TW contiene el texto (estén asociadas a un pedido o no), con el cliente, la semana y, en Calidad, el día; al elegir una (o Enter para la primera) abre esa semana, baja hasta la fila y la resalta con un borde.
- **Links**: clic en **Cliente** o **N° TW** abre el pedido (`/pedidos/{id}`); clic en **N° Orden** abre la orden (`/ordenes/{id}`). Solo si la fila tiene pedido asociado; sin pedido se ven como texto y aparece la etiqueta «Pedido no encontrado».
- **Filas compactas**: una línea por fila en pantalla ancha; cliente y observaciones se recortan (el texto completo está al apoyar el puntero) y las observaciones tienen un botón con el ícono de globo (**Ver**, o la cantidad de comentarios de usuarios) que abre todas, el historial y el alta. Los estados marcados salen como etiquetas en la misma línea (con quién y cuándo). Todos los botones tienen al menos 44 px; en pantallas angostas la tabla se desplaza hacia los costados.
- **Ordenar con el dedo o el mouse** (solo técnica): cada fila tiene un asa (⋮⋮) a la izquierda. Se arrastra con el mouse, o con el dedo manteniendo apretada el asa un instante; con teclado: foco en el asa, espacio, flechas y espacio. En Termolaminado se ordena dentro de la semana; en Calidad, **dentro de cada día**. El cambio se ve al instante y se guarda al soltar (sin pedir confirmación); si el servidor lo rechaza, la fila vuelve a su lugar y aparece un aviso. Todos los usuarios ven el mismo orden.

#### Importar la planificación desde Excel (técnica)

Quien tiene `documentacion.gestionar` ve, arriba a la derecha de `/planificacion`, el botón **Importar planificación**. Carga de una vez la planificación de una semana desde el Excel **`Planificación DD-MM-AA.xlsx`** (modelo en la carpeta `plantillas/`). Es un diálogo de **cuatro pasos** y **no se escribe nada hasta confirmar en el último**; **Cancelar** (o cerrar) en cualquier paso deja todo como estaba. Está pensado para tablet y PC (botones de 44 px o más).

- **El nombre del archivo manda la semana.** Tiene que llevar la fecha `DD-MM-AA` (también vale `DD-MM-AAAA`, con `-`, `.` o `_`) en cualquier parte: `Planificación 26-10-26.xlsx`, `Planificación 29-10-2026 (2).xlsx`. Cualquier día de esa semana sirve: se toma el **lunes**. Sin fecha en el nombre, la app lo rechaza. Solo `.xlsx`, hasta 5 MB y 2000 filas. No se ejecutan fórmulas ni macros.
- **Cada hoja es una planificación.** La hoja se asocia por el **nombre de la planificación** (sin distinguir mayúsculas, acentos ni espacios de más): hoja «Termolaminado» → Termolaminado, hoja «Calidad» → Calidad; esa planificación define el formato de la hoja. No importa si existen estaciones ni cómo se llaman. Una hoja con otro nombre (por ejemplo «Corte») se **omite** con el aviso «No hay una planificación con ese nombre» y no frena a las demás; si dos hojas son de la misma planificación, se omite la segunda.
- **Formato de las hojas** (las columnas se ubican por el nombre del encabezado, no por posición; se toleran filas en blanco y columnas de más). **Termolaminado**: `CLIENTE`, `NUMERO TEOWIN` (o `NUM TEOWIN`, `N TW`), `MODELO`, `COLOR`, `COMPROMISO` (fecha o texto `dd/mm/aaaa`; si es inválida avisa y queda vacía) y `OBSERVACIONES`. **Calidad**: un bloque por día (títulos **Lunes** a **Sábado** en la columna A, con o sin tilde, y los encabezados en la fila siguiente) con `CLIENTE`, `NUM TEOWIN`, `MODELO`, `MODULOS` (entero de 0 o más; si no, avisa y queda vacío) y `OBSERVACIONES`. Las columnas `NUM ORD`/`NUM ORDEN` se **ignoran**: el N° de orden sale del pedido. Cliente es texto libre y se importa tal cual.
- **Paso 1 · Subir.** Se elige el archivo y se toca **Ver vista previa**.
- **Paso 2 · Vista previa.** Arriba, el nombre del archivo, la **semana detectada** y los avisos generales. Una pestaña por hoja: planificación de destino (o «omitida» y el motivo), el recuento («38 filas: 35 con pedido, 3 sin pedido, 1 duplicada») y una tabla con cada fila, su **estado** y sus avisos: **OK** (el N° TW coincide exacto con un pedido), **Sin pedido encontrado**, **Duplicada** (el mismo N° TW otra vez en la hoja, o el mismo día en Calidad: se carga **solo la primera**) o **Inválida** (por ejemplo, N° TW vacío o con espacios; no se carga). En las filas sin pedido o inválidas, el **N° TW es editable**: se corrige, se toca **Verificar** (o Enter) y la app lo busca; si existe, la fila queda asociada al pedido. Una fila con «ya cargada» ya está vigente en esa semana (importa en el paso 3).
- **Paso 3 · Decisiones.** Solo aparecen las preguntas que hacen falta, y hay que contestarlas todas: 1) si quedan N° TW sin pedido, **una sola respuesta para todo el archivo**: **Cargarlas igual, sin pedido asociado** (quedan con «Pedido no encontrado», como al cargar a mano) o **Excluir esas filas**; 2) por cada planificación cuya semana **ya tiene filas**, se muestra cuántas **filas, marcas de estado y observaciones de usuarios** tiene hoy y se elige: **Pisar**, **Agregar solo las filas nuevas** o **Cancelar** (esa planificación no se carga; las demás sí). La decisión es **por planificación**.
  - **Pisar** quita las filas de esa planificación y semana (se dejan de ver; queda registro en la base) y carga las del archivo. **Se pierden esas filas, sus marcas de estado y sus observaciones de la vista**: la app lo advierte en rojo.
  - **Agregar solo las filas nuevas** no toca las existentes: carga las que no estén ya (en Termolaminado, un N° TW que no está en la semana; en Calidad, un N° TW que no está ese mismo día) y las pone **al final** de su lista.
- **Paso 4 · Confirmar.** Resumen por planificación (filas a cargar, sin pedido, no cargadas y, si se pisa, lo que se pierde) y el botón **Cargar planificación**, que pide una confirmación más. El servidor **vuelve a revisar todo** y guarda **de una sola vez**: si algo falla, no queda nada a medias y se ve el motivo. Después aparece el **resultado por planificación** (cargadas, sin pedido, excluidas, ya estaban, quitadas, y los avisos) con un enlace **Ver planificación** a esa planificación y semana.

Route handlers proxy que usa el navegador (el backend nunca se expone; todos exigen sesión):

| Ruta del frontend | Backend | Para qué |
|---|---|---|
| `GET /planificacion-api/pedidos?q=` | `GET /planificacion/pedidos` | Lista de pedidos del campo N° TW del diálogo de fila (`documentacion.gestionar`) |
| `GET /planificacion-api/pedido?n_tw=` | `GET /planificacion/pedido` | Valida un N° TW tipeado: el pedido con ese código exacto o `null` (`documentacion.gestionar`) |
| `GET /planificacion-api/buscar?plantilla=&q=` | `GET /planificacion/buscar` | Buscador por N° TW: `[{ item_id, semana_inicio, dia, n_tw, cliente, sin_pedido }]` |
| `PUT /planificacion-api/reordenar` | `PUT /planificacion/reordenar` | Drag and drop de filas `{ plantilla, semana, dia?, ids }` (`dia` obligatorio en Calidad; 204) |
| `POST /planificacion-api/importar/previsualizar` | `POST /planificacion/importar/previsualizar` | Importador: sube el `.xlsx` (multipart, campo `archivo`, máx. 5 MB) y devuelve las filas interpretadas sin escribir nada (`documentacion.gestionar`) |
| `POST /planificacion-api/importar/confirmar` | `POST /planificacion/importar/confirmar` | Importador: `{ semana, sin_pedido, hojas: [{ plantilla, modo, filas }] }`; el servidor revalida y carga en una transacción |
| `PUT /ordenes-api/reordenar` | `PUT /ordenes/reordenar` | Drag and drop de la cartera `{ ids }` (204) |

La página `/planificacion` (servidor) consulta `GET /planificacion/planificaciones` (las planificaciones visibles: `[{ clave, nombre }]`) y `GET /planificacion?plantilla=&semana=` (`{ planificacion, semana_inicio, semanas, estados, mi_estado, mis_estados, items }`). La ruta vieja `GET /planificacion/estaciones` ya no se usa.

Las server actions de `modules/planificacion` siguen cargando/editando/quitando filas (`POST/PUT/DELETE /planificacion/items`), marcando estados y gestionando observaciones. El drag and drop usa `@dnd-kit/core`, `sortable`, `modifiers` y `utilities` (`components/filas-ordenables.tsx`, compartido por la planificación y la cartera).

### Registros, indicadores y trazabilidad (`planillas.ver`)

- **Registros**: **una tabla por planilla** (Lijado, Encolado y PVC, cada una con sus columnas; PVC muestra **una fila por tanda y pedido**: **Mesa** («Grande ×3»), N° de pedido, **piezas del pedido**, piezas de la tanda, color, horas, colocación, perfilado y **fotos** de la tanda; el recuento del encabezado de PVC cuenta **tandas** (no filas) y piezas y fotos sin duplicar), de la que se ve **una sola a la vez**: los botones de arriba (Lijado, Encolado, PVC) cambian de tabla con un deslizamiento horizontal y los filtros de cada una se conservan. Cada tabla suma la columna **Estación** (la estación de trabajo de la planilla), que se filtra con el embudo como las demás; el enlace **Abrir** lleva a la planilla de esa estación. Cada usuario de fábrica ve **solo las planillas de sus estaciones de trabajo** (sin estación con planillas, no ve Registros). Arriba se elige el rango de fechas (por defecto, los últimos 30 días). Cada tabla se filtra **por columna al estilo Excel** (ícono del embudo: lista de valores con checkbox y búsqueda, igual que en la tabla de piezas; las opciones de cada columna salen de las filas que cumplen los demás filtros) y su **recuento sigue a los filtros** ("3 de 20 registros · 5 de 261 piezas"; "Limpiar filtros" por tabla). Enlaces al **detalle** de la planilla (ítems, fotos ampliables, historial de correcciones) y, tocando un N° de pedido, a su trazabilidad.
- **Tipo de registro**: Registros (columna **Tipo**, filtrable como las demás), Trazabilidad y el detalle de la planilla muestran la etiqueta de color de cada registro (Pedido, Reproceso, Reclamo, Muestras, Cantos o Anterior).
- **Indicadores**: por estación (piezas, pedidos, días con carga, tiempo trabajado, piezas por hora; PVC suma sus **tandas**, **mesas chicas y grandes** y **mesas por hora**, con el tiempo de cada tanda contado una sola vez), un gráfico de **mesas de PVC por día** y piezas por día. Cuentan **todos los tipos de registro** y también los borradores, y cada estación muestra el **desglose por tipo** (registros y piezas de cada uno). El tiempo y las **piezas por hora** (y las mesas por hora) se calculan **solo con los registros que tienen hora de inicio y de fin**; si hay registros sin hora de fin, la tarjeta avisa cuántos quedaron afuera. Abajo, la situación de los pedidos del período: para cada uno se ve el **total del pedido** y, en cada planilla, cuánto se **cargó como «Pedido»** («12 de 20 · faltan 8» o «completo»). Estados: **Completo** (lo cargado llegó al total en las tres planillas), **En proceso** y **Sin total** (el pedido no está cargado en la app o no tiene piezas a termolaminar).
- **Trazabilidad de un pedido** (`/planillas/trazabilidad?pedido=`): por qué estaciones pasó, cuándo y cuántas piezas en cada una (arriba se ve el estado del pedido —Completo, En proceso o Sin total— y su total; en cada estación, cuánto se cargó como «Pedido» y cuánto falta; la tabla de registros indica además la estación de trabajo de cada planilla). En PVC cada registro muestra las piezas **de ese pedido** y el **tamaño y cantidad de mesas** de la tanda; las horas y fotos son las de la **tanda completa** (el tiempo no se reparte entre los pedidos de la tanda).
- **Configurar** (`planillas.configurar`, técnica): el catálogo de **estados de producción** (con el **color** de cada uno: paleta o selector libre) y las **estaciones de trabajo**. Cada estación (termolaminado1, mecanizado1, cortadora1…) muestra sus **planillas** (Lijado, Encolado, PVC), su **estado de producción** y sus **operarios**. **Nueva estación** y **Editar** abren un formulario con nombre (único), planillas, estado (o «Ninguno»), **planificación** (Ninguna, Termolaminado o Calidad: la que ven los operarios de la estación; varias estaciones pueden tener la misma) y operarios (casillas con las personas activas; los dados de baja que seguían asignados aparecen marcados «dado de baja» para poder quitarlos). Asignar operarios requiere además `usuarios.gestionar`; sin él se ven pero no se cambian. Una estación **no se borra**: **Desactivar** (con confirmación) hace que sus operarios dejen de ver sus planillas y su estado, y conserva sus planillas históricas; **Mostrar desactivadas** las lista y **Reactivar** la recupera. Los operarios ven los cambios al recargar la página. Los nombres de operarios ya no se cargan a mano: son las personas de la pantalla **Usuarios**. El contador de cada estado del catálogo cuenta **estaciones** («2 estaciones · 5 marcas»).

---

## Calidad — Fin de línea

Reemplaza el «Parte Diario de Producción» de papel. Pensado para la PC de Calidad con **lector de código de barras USB**.

### Planillas y quién carga
- Técnica marca en Configurar la estación con las planillas **«Fin de línea (Calidad)»** y/o **«Reclamos»** y le asigna los operarios (igual que Termolaminado).
- **Solo los operarios de esa estación cargan, y admin en todas.** Técnica y gerencia ven el parte, los reclamos y los indicadores en solo lectura; a gerencia el Parte Diario no le aparece en la barra (lo mismo está en Indicadores y Registros), aunque escribiendo la dirección lo abre igual en solo lectura (`diseño.md` §25).

### Escanear (`Escanear` en la barra, `/calidad/<estación>/escanear`)
- Para ver el trabajo del momento. El campo de escaneo está siempre listo: **etiqueta del módulo** (QR), etiqueta de una pieza o, si no se lee, **pedido + ID del módulo** (ej. `TR-01358_001 10`). El módulo queda **controlado** con fecha y hora (se guardan; se ven en el Parte Diario y los indicadores).
- Dos columnas: a la izquierda el **módulo escaneado** con una franja de color según el resultado (verde controlado, ámbar ya estaba, rojo error, gris cancelado), los botones **Cancelar** (con motivo) y **Ver pedido**, y la **partida grande** (medidas L/H/P arriba y el detalle en dos columnas). A la derecha el **pedido**: contador «Módulos N de M», la modulación con el estado **Control de Calidad** en los controlados y los **accesorios agrupados** (misma descripción y medidas: «1 de 2»).
- Solo tiene etiqueta lo que está en la modulación: un ID que no está en el pedido da error y no se registra. Si el pedido no está en la app, lo registra igual con los datos del QR.
- Cuando a un pedido solo le faltan accesorios, aparece la **revisión final** para confirmarlo como **pedido terminado**.
- **Historial 24 h**: botón en Escanear con los módulos que marcó el usuario en las últimas 24 horas, leídos del servidor (`GET /calidad/mis-controles`, `modules/calidad/hooks/use-historial-calidad.ts`): se ve igual en cualquier equipo o dirección. Los escaneos «Ya estaba» no aparecen (no se guardan). Ver `diseño.md` §23.20.
- **El lector solo funciona en Escanear**: en las demás pantallas, una ráfaga de teclas tan rápida como la del lector (3 o más teclas a menos de 40 ms) se ignora y aparece el aviso «Lectura del lector ignorada» con un botón **Ir a Escanear** (`components/guardia-lector.tsx`; libres: Escanear, el ingreso y el escaneo de piezas). Así sus TAB y su Enter no tocan botones al azar.

### Registros de Calidad (`Registros` del grupo Calidad, `/calidad/registros`)
Cada marca de Fin de línea día por día (rango desde/hasta, filtros por columna). El operario ve las de sus estaciones; admin, técnica y gerencia, todas. Ver `diseño.md` §23.17.

### Parte Diario (`Parte Diario`) y Reclamos (`Reclamos`)
- **Acabados** (controles y reclamos): Melamina, Melamina con vidrio, Termolaminado 3D, Termolaminado 3D con vidrio, Marco de aluminio y Marco de aluminio con vidrio (`diseño.md` §23.25).
- **Reclamos**: HT obligatorio y, **o bien** filas de módulos cargadas a mano (cantidad, tipo, acabado), **o bien** un **Número TeoWin** del que se traen todos sus módulos (excluyentes, §23.26). Indicadores de reclamos por tipo, acabado, modelo y origen, y tasa cada 100 módulos (`diseño.md` §23.24).
- El buscador de pedidos de Calidad (`buscador-pedido.tsx`) busca solo mientras se escribe, desde 2 caracteres, sin botón. En «Agregar un pedido terminado a mano» no aparecen los pedidos que ya figuran como terminados (§23.21). Ese buscador y «Marcar un módulo a mano» se ven siempre (sin desplegable), y los pedidos terminados del día enlazan a su detalle (§23.22).
- **Indicadores v2 (rama `feature/indicadores-v2`)**: /indicadores de Calidad con título, fórmula y tendencia esperada por métrica, comparación con el período anterior de igual duración, días trabajados (con producción) y horas productivas (9 h 20 min por día), segmentación por modelo o acabado y fechas cortas. Ver `diseño.md` §23.23.
- En Calidad, todo módulo de la app cuenta como módulo, aunque su capítulo en TeoWin sea «ACCESORIOS» (p. ej. zócalos Ciro+): ver `diseño.md` §23.19.
- Operarios y observaciones del Parte Diario se guardan solos (1,2 s) y también al salir de la pantalla, al ocultar la página o al cerrar (`keepalive`). Las fechas válidas van del 01/01/2020 a hoy.
- El **Parte Diario** queda como **registro del día**: lo controlado (el código de pedido abre su detalle si está en la app; con cancelar y marcar a mano), los pedidos terminados, las personas y las observaciones (se guardan solas). Botón **Ir a escanear**.
- **Reclamos**: pantalla propia por estación y fecha; no tienen etiqueta y se cargan a mano con el código `HT-`.

### Indicadores (`Indicadores` en la barra, `/indicadores`; técnica, gerencia y admin)
Una sola entrada en la barra (ya no hay «Indicadores» dentro de Termolaminado ni de Calidad). Abre por defecto **Calidad · terminados**; arriba, pestañas para pasar a **Termolaminado** (`/planillas/indicadores`) conservando las fechas (`components/pestanas-indicadores.tsx`). `/calidad/indicadores` redirige a `/indicadores`. Quien solo tiene `planillas.indicadores` va directo a Termolaminado.

Período con atajos (Hoy, Ayer, Esta semana, Semana pasada, Este mes, Mes pasado, Últimos 30 días) o desde/hasta, en una sola fila compacta (`FiltrosFecha` con `compacto`), y filtros por catálogo, modelo, terminación, tipo y pedido que valen para todo el panel. Tarjetas (módulos y pedidos terminados, promedio por día con actividad, pedidos que pasaron por Fin de línea, accesorios, módulos en reclamos); gráficos de **módulos terminados por día** apilados por acabado y de **pedidos terminados por día** (por semana si el rango pasa de 62 días; tooltip y «Ver como tabla»); desgloses por acabado, modelo y catálogo; pedidos terminados (con enlace al pedido) y reclamos; y la tabla detallada agrupable, plegada, con su propio rango **desde/hasta** (dentro del período de arriba; muestra el total de ese rango, sin columna de período). Gráficos hechos a mano en `modules/calidad/components/grafico-barras.tsx`; cálculos en `modules/calidad/lib/indicadores.ts` (con `_autoprueba`). Cada tarjeta compara con el período anterior con flecha, porcentaje y **color** (verde mejora, rojo empeora), sin escribir «mejor» ni «peor» (`diseño.md` §25). Ver `diseño.md` §23.14.

En el detalle de un pedido y del módulo, el **Estado** de un módulo controlado pasa a ser el estado de la estación de Calidad que lo controló (p. ej. «Control de Calidad», con su color) en lugar de «Pendiente». La hora y quién no se muestran ahí: quedan en el parte del día y los indicadores.

## Armado — Parte diario por escaneo

Digitaliza el «Parte Diario» de papel de Armado. Pensado para una **tablet** con la cámara como lector QR. Ver `diseño.md` §24.

- **Quién carga:** los operarios de una estación con la planilla «Armado» (se marca en Configurar), y admin en todas. Menú **Armado** con Escanear, Parte Diario y Registros.
- **Escanear** (`/armado/<estación>/escanear`): cámara QR o código manual `pedido id`. Tipos de registro: **Pedido** (por defecto), **Reproceso** (volver a escanear y elegir piezas defectuosas), **Reclamo** (`HT-` obligatorio y pedido de recorte opcional, con «Quitar pedido») y **Otro** (horas y observación). La tarjeta muestra el resultado, la partida, los cajones y botones a Planos, Documentos, Escena 3D y Piezas (en la misma pestaña). **Historial 24 h** como en Calidad.
- **Parte Diario** (`/armado/<estación>?fecha=`): se arma solo, con una tabla por pedido (Alacena, Bajo, Columna, Especial, Cajonera, Cajonera placard, Cajones, Otros), las secciones de reprocesos, reclamos y otros, y la tabla **Escaneos (N)** con Cancelar. Operarios y observaciones se guardan solos.
- **Indicadores:** pestaña «Armado» junto a Calidad y Termolaminado.
- **Encabezado común de las planillas** (`components/encabezado-planilla.tsx`): lo usan Termolaminado, Calidad y Armado.
- Al cargar una orden, aviso cuando la partida dice otra cantidad de cajones que el despiece; se puede elegir Despiece, Partida o Manual, y no bloquea (`modules/orden/components/aviso-cajones.tsx`).
- El botón «Escanear» de la pantalla de inicio se quitó: se entra desde el menú de cada área.

## Diseño visual

- **Tema claro** (fondo blanco, letra oscura). La paleta sale de la propuesta *"Propuesta Digitalizacion Fabrica Neostone.pdf"*: negro carbón `#1A1A1A` (botones, encabezados), bronce `#9C7A4C` (acento: estado "En producción/En proceso", línea de la mira, animación de carga), beige cálido `#F4F2EF` y tonos cercanos (filas alternadas, hover), grises cálidos para bordes y texto secundario.
- **Estados**: *Pendiente* = etiqueta outline con fondo blanco; *En producción / En proceso* = bronce; *Finalizado / Cortada / Lista* = verde con ícono de check.
- **Filas de tabla** alternan blanco y beige para dar contraste; el hover es un beige más oscuro.
- **Tamaño de letra**: la base es 17,5 px (un poco más que el default de 16 px); todo Tailwind escala con eso.
- **Carga**: tres puntos que crecen y se achican en sucesión (`LoadingDots`) — en la pantalla de carga de cada página (`app/loading.tsx`) y dentro de los botones mientras corre una acción.
- **Tipografía**: Geist (variable `--font-geist-sans`).
- **Logo y favicon**: el logo (`public/logo-neostone.png`, 287×63, blanco sobre transparente) se muestra en negro carbón con el componente `LogoNeostone`. El favicon (`app/favicon.ico`, `app/icon.png`, `app/apple-icon.png`) es el isotipo (la "S" hexagonal) en blanco sobre un cuadrado carbón; `apple-icon.png` es el que usan las tablets al "agregar a pantalla de inicio". Los archivos de imagen estáticos (`.png`, `.ico`, `.svg`, `.jpg`, `.webp`) quedan fuera de la puerta de entrada de `proxy.ts`, porque la pantalla de PIN los necesita antes de que haya sesión. El logo tiene poca resolución: si se consigue una versión SVG o más grande, reemplazar el archivo (y regenerar los íconos desde el isotipo).

Los tokens de color están en [`app/globals.css`](app/globals.css) (variables `--primary`, `--background`, `--gold`, etc.). El bloque `.dark` sigue definido pero la app no lo usa.

---

## Problemas comunes

| Síntoma | Causa probable | Solución |
|---|---|---|
| La página carga pero la lista de órdenes tira error, o no carga nada | El backend no está corriendo, o `API_URL` en `.env.local` no apunta a donde está | Confirmá que `npm run dev` del backend esté corriendo y que responda en `http://localhost:4000/api/health` |
| Desde la tablet, la cámara no se activa nunca (mensaje "requiere HTTPS") | Estás entrando por HTTP directo al puerto 3000 (`http://192.168.x.x:3000`) en vez de por Caddy | Entrá por `https://<IP>/` (sin `:3000`, con `https://`) — ver [Cámara y HTTPS](#cámara-y-https--por-qué-hace-falta-caddy) |
| La cámara se activa un segundo y se corta | Es un efecto de "Strict Mode" de React en modo desarrollo (monta y desmonta el componente dos veces para detectar fugas) — ya está resuelto en el código actual con un pequeño retraso al pedir la cámara, pero si volvés a ver esto después de tocar `escaner-camara.tsx`, es la primera sospecha | Revisar `modules/pieza/components/escaner-camara.tsx` |
| Agregar una orden o escanear una pieza no hace nada, sin error visible | La IP de la PC cambió y `next.config.ts` todavía tiene la vieja (bloqueo silencioso de seguridad de Next.js) | Seguir el paso a paso de la sección **"La IP de esta PC cambió: paso a paso"** (en resumen: actualizar `allowedDevOrigins` en `next.config.ts` y el `Caddyfile` con la IP actual, y reiniciar `npm run dev`) |
| En un celular Android (Chrome / Samsung Internet) el escáner no lee o tira `setPhotoOptions failed` al salir | zxing pedía y cerraba la cámara por su cuenta y Chrome rechazaba las opciones de foto | Ya resuelto: `escaner-camara.tsx` maneja `getUserMedia` y el cierre, pide 1920×1080 y usa el `BarcodeDetector` nativo (zxing queda de respaldo). Para diagnosticar, abrir `/escaneo?debug=1`: muestra motor, cámara, resolución y modos de enfoque |
| El certificado de HTTPS no es de confianza | Es autofirmado, a propósito (no hace falta pagar/gestionar un certificado público para una red interna) | Aceptar el aviso del navegador una vez por dispositivo |
| El visor muestra solo tres puntos y no abre la hoja | El PDF no llegó o el navegador es muy viejo para pdf.js | Recargar; si el aviso dice "No se pudo abrir la hoja de corte", revisar que el backend esté corriendo. En desarrollo (`npm run dev`), la **primera** carga del visor tarda porque compila pdf.js; en producción abre en menos de un segundo |
| Subir un PDF falla con "Este PDF es del pedido X…" / "parece ser …" | Se está cargando en el pedido o tipo equivocado (es la verificación funcionando) | Subirlo donde corresponde, o elegir el tipo correcto |
| La app siempre vuelve a la pantalla de PIN | La sesión venció (12 h), el usuario fue dado de baja, se cambió `SESSION_SECRET` en el backend, o el navegador bloquea cookies | Volver a ingresar el PIN; si se repite, verificar que el usuario esté `activo` en la base y que el backend esté corriendo |
| "PIN incorrecto" con un PIN que debería andar | El usuario no existe, está `activo = false`, o el PIN cargado en la tabla `usuario` es otro | Revisar la fila del usuario en la base (ver el README del backend) |
| Un botón no aparece o la app responde "No tenés permiso" | El rol del usuario no incluye ese permiso (es lo esperado) | Revisar la tabla de roles de [Ingreso con PIN y roles](#ingreso-con-pin-y-roles); los permisos se editan en la tabla `rol_permiso` del backend |
| El visor 3D dice que el dispositivo no permite gráficos 3D | El navegador no tiene WebGL disponible (o está desactivado) | Probar con Chrome/Samsung Internet actualizado o con la aceleración por hardware activada |
| Al tocar «Revisar orden» sale «No se pudieron leer las partidas de la orden en TeoWin» | TeoWin no respondió al leer las partidas (el servidor responde 502). Sin partidas no se puede comparar el termolaminado, así que la orden no se carga a medias | Probar de nuevo en unos minutos; si sigue, revisar la conexión del backend con TeoWin (ver el README del backend) |
| «Cargar orden» está deshabilitado | Falta resolver módulos con diferencia entre despiece y partida: cada uno necesita Despiece, Partida o Manual (los pendientes se marcan en rojo) | Elegir una opción en cada módulo marcado; si es Manual, escribir un entero de 0 o más |
| El total de termolaminado de un pedido está mal o hay que cambiarlo | El total se decide al cargar la orden y queda fijo | Eliminar la orden (cesto) y volver a cargarla; no hay otra forma de cambiarlo. Ojo: al eliminarla se pierden los avances de piezas escaneadas de esa orden en la lista (el historial queda en la base) |
| En una planilla, la cantidad no deja escribir más de lo que se quiere cargar, o el guardado dice «quedan N de M» | Es el tope del pedido (total a termolaminar menos lo ya cargado en esa misma planilla, borradores incluidos) | Cargar hasta el máximo que muestra el campo; si el total del pedido está mal, se corrige recargando la orden (ver la fila de arriba) |
| Un pedido no aparece en la lista de «Elegir pedido» (tipo Pedido) | El pedido no está cargado en la app o no tiene piezas a termolaminar | Pedir que carguen la orden desde «Agregar orden». Para un Reproceso, el pedido solo tiene que estar cargado (aunque no tenga termolaminado) |
| Una anotación hecha en otra tablet no aparece | El visor se refresca cada 20 segundos | Esperar unos segundos o recargar la página |
| Una tabla se corta a la derecha (scroll horizontal) en una pantalla angosta | Con la letra más grande, la tabla de piezas (9 columnas) necesita más de ~800 px | Es esperado en pantallas chicas; en desktop/tablet horizontal entra. Las páginas usan `max-w-6xl` |
