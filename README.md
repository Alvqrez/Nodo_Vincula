# Nodo Vincula

Aplicación para dar seguimiento a las residencias profesionales del Instituto Tecnológico de Veracruz. El residente entrega reportes y consulta su avance, el asesor los revisa y califica, y la Jefatura de Vinculación administra períodos, empresas, proyectos y equipos.

El proyecto tiene un único cliente web en `web/` y una API en `backend/`. Cada carpeta tiene sus propias dependencias. Puedes ejecutar la web sin instalar Expo.

## Elegir una terminal

Para preparar esta guía se usó PowerShell en Windows. También puedes usar Git Bash o una terminal de Linux en WSL. Los ejemplos parten de la raíz del repositorio salvo que se indique otra carpeta.

| Operación | PowerShell | Git Bash o WSL |
| --- | --- | --- |
| Entrar en la carpeta web | `cd .\web` | `cd web` |
| Instalar las dependencias de la carpeta actual | `npm.cmd ci` | `npm ci` |
| Compilar desde la carpeta web | `npm.cmd run build` | `npm run build` |
| Comprobar que la API responde | `Invoke-RestMethod http://localhost:3001/api/health` | `curl -fsS http://localhost:3001/api/health` |

En Git Bash puedes usar Node.js y npm instalados en Windows. En WSL instala Node.js y npm dentro de la distribución de Linux. Si alternas entre Windows y WSL en la misma carpeta, vuelve a ejecutar `npm ci` en cada paquete que uses para instalar las dependencias de la plataforma correspondiente.

## Ver la demo

Usa Node.js 22. Ejecuta el paso de instalación al preparar el proyecto o cuando cambie `package-lock.json`.

**PowerShell**

```powershell
cd .\web
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

**Git Bash o WSL**

```bash
cd web
npm ci
npm run dev -- --host 127.0.0.1
```

Abre la dirección que Vite muestra en `Local:` y añade `/prototipo/residente`, `/prototipo/asesor` o `/prototipo/jefe` para ver el Inicio de cada rol con datos ficticios. La demo funciona sin iniciar sesión ni configurar MySQL.

## Mapa del proyecto

| Ruta | Qué contiene |
| --- | --- |
| [web/](web/) | Cliente web con React, TypeScript, Vite y Tailwind. Tiene las pantallas de los tres roles, la portada y la demo con datos ficticios. |
| [backend/](backend/) | API Express, avisos mediante Socket.IO y conexión a MySQL con `mysql2`. |
| [backend/schema.sql](backend/schema.sql) y [backend/migrations/](backend/migrations/) | Esquema inicial y cambios incrementales de la base. |
| [doc/adr/](doc/adr/) | Registros de decisiones de arquitectura. |
| [LICENSE](LICENSE) | Licencia: todos los derechos reservados. |

## Funciones disponibles por rol

Todos los roles tienen acceso a calendario, perfil y avisos.

| Rol | Qué puede hacer |
| --- | --- |
| Residente | Consulta su avance y los requisitos de acreditación, registra la fuente del proyecto y entrega el reporte preliminar, los tres parciales y el final. |
| Asesor | Ve un resumen con lo pendiente y una bandeja de entregas por revisar. Al abrir una entrega la acepta con una calificación entera de 0 a 100 o pide cambios con un motivo obligatorio. También consulta sus proyectos y agenda citas. |
| Jefatura de Vinculación | Su Inicio muestra primero las decisiones pendientes. Administra cuentas, períodos y empresas, y sigue los proyectos en un tablero por fase. Asigna asesor y equipo en una sola página, valida fuentes y consulta el seguimiento y las estadísticas. |

Cada asesor tiene un cupo de residentes. Cuando se llena, la API rechaza nuevas asignaciones con un error 409. Los avisos de revisión, asignación y cambios se guardan en la base, así que llegan aunque la persona no esté conectada.

## Cómo leer el código

### Empieza por la acción que quieres entender

| Acción | Flujo de lectura |
| --- | --- |
| Abrir la web | [web/index.html](web/index.html) → [main.tsx](web/src/main.tsx) → [App.tsx](web/src/App.tsx) → [AppRoutes.tsx](web/src/app/AppRoutes.tsx) |
| Entrar con una cuenta en la web | [Acceso.tsx](web/src/app/Acceso.tsx) → [sesión web](web/src/lib/session.tsx) → [ruta de autenticación](backend/routes/auth.js) |
| Entregar un reporte | [folio y selector de archivo](web/src/pantallas/residente/piezas.tsx) → [datos del expediente](web/src/pantallas/residente/reportes.tsx) → [ruta del residente](backend/routes/residente.js) |
| Abrir un reporte | [cliente de archivos](web/src/lib/api.ts) → [descarga autorizada](backend/routes/descargas.js) → [conexión a MySQL](backend/db.js) y archivo guardado |
| Recibir un aviso | [sesión de Socket.IO](backend/utils/socketSesion.js) → [notificación persistente](backend/utils/notificacionPersistente.js) → [avisos en la web](web/src/lib/notificaciones.tsx) |

En la descarga, fíjate en las dos preguntas que hace el servidor. Primero valida la sesión para saber quién pide el archivo. Después consulta el expediente para comprobar si esa persona puede abrir ese reporte. Los comentarios al inicio de los archivos y junto a estos bloques sirven como puntos de referencia durante la lectura.

### Dónde buscar en la web y el servidor

- **Web Vite** · [app/](web/src/app/) contiene el acceso, la navegación y las rutas autenticadas. [pantallas/](web/src/pantallas/) contiene las vistas, separadas por rol: `residente/`, `asesor/`, `jefe/`, `compartidas/` y `gestion/` (piezas que comparten asesor y Jefatura). [lib/](web/src/lib/) reúne las peticiones y los datos compartidos. [landing/](web/src/landing/) es la portada y [prototipo/](web/src/prototipo/) es la demo con datos ficticios.
- **Servidor** · [routes/](backend/routes/) define las operaciones HTTP. [middleware.js](backend/middleware.js) verifica sesión y rol. [middleware/](backend/middleware/) valida datos de entrada. [utils/](backend/utils/) comparte reglas y operaciones entre rutas. [test/](backend/test/) verifica comportamientos con datos simulados.
- **Datos** · [schema.sql](backend/schema.sql) define las tablas iniciales. [migrations/](backend/migrations/) actualiza bases que ya existen. [seed.js](backend/seed.js) y [seedVacia.js](backend/seedVacia.js) cargan datos ficticios en una base preparada.

### Configuración y carpetas locales

| Archivo o carpeta | Papel en el proyecto |
| --- | --- |
| `package.json` y `package-lock.json` | Cada paquete declara sus comandos y dependencias en el primero. npm mantiene las versiones exactas en el segundo. Cada carpeta, `backend/` y `web/`, tiene su propio par. |
| `web/tsconfig.json` | Configuración de TypeScript del cliente web. |
| `web/public/` | Recursos públicos de Vite, como el ícono de la pestaña. |
| `node_modules/`, `logs/` y `backend/uploads/` | Contienen dependencias instaladas, registros del servidor y archivos subidos. Se generan o se llenan durante la instalación y el uso. |
| `.gitignore` | Define qué archivos locales quedan fuera de Git, como variables de entorno, dependencias, logs y reportes subidos. |

## Ejecutar la web con la API

Usa Node.js 22 y MySQL 8.0. Prepara una instancia aislada de MySQL con datos ficticios. **El esquema inicial ejecuta `DROP DATABASE IF EXISTS vinculatec`.** Úsalo únicamente para preparar una instancia de prueba vacía.

1. En `backend/.env`, configura la conexión y un secreto exclusivo de tu entorno:

   ```dotenv
   DB_HOST=localhost
   DB_PORT=3306
   DB_USER=usuario_local
   DB_PASSWORD=contraseña_local
   DB_NAME=vinculatec
   JWT_SECRET=secreto_local_largo_y_aleatorio
   PORT=3001
   NODE_ENV=development
   ```

   `CORS_ORIGINS` y `LOG_LEVEL` son opcionales. Nunca subas `.env` al repositorio.

2. Desde `backend`, instala las dependencias con `npm.cmd ci` en PowerShell o `npm ci` en Git Bash o WSL. El siguiente comando funciona en las tres terminales con el cliente MySQL instalado y pide la contraseña de MySQL:

   ```sh
   mysql -u root -p -e "source schema.sql"
   ```

   Ejecuta `node seedVacia.js` una sola vez en esa base vacía para crear las cuentas ficticias. El encabezado de [seedVacia.js](backend/seedVacia.js) identifica las cuentas de laboratorio.

### Arranque diario

Con las dependencias de ambos paquetes instaladas y la base preparada, abre dos terminales en la raíz del repositorio. Elige el bloque correspondiente a tu terminal en cada paso y deja la API en ejecución.

**Terminal 1 · API**

PowerShell

```powershell
npm.cmd --prefix backend start
```

Git Bash o WSL

```bash
npm --prefix backend start
```

**Terminal 2 · Web**

PowerShell

```powershell
Invoke-RestMethod http://localhost:3001/api/health
npm.cmd --prefix web run dev -- --host 127.0.0.1
```

Git Bash o WSL

```bash
curl -fsS http://localhost:3001/api/health
npm --prefix web run dev -- --host 127.0.0.1
```

La consulta a `/api/health` comprueba que Express responde. Abre la dirección que muestra Vite y añade `/acceso`. Inicia sesión con una cuenta de residente y guarda una entrega de prueba para comprobar la conexión a MySQL.

El cliente web apunta a `http://localhost:3001` en local. Para usar otro servidor, configura `VITE_API_URL` en `web/.env.local` con la URL base de la API.

### Acceso mediante NODO

La integración usa un código de un solo uso, que el backend canjea servidor a servidor. Configura `NODO_REDEEM_URL` y `VINCULA_SHARED_SECRET` en `backend/.env`. `NODO_INSTITUTION_ID` toma el valor `tecmx` por defecto. El residente debe estar registrado en Nodo Vincula. El acceso local con correo y contraseña está disponible sin esta integración.

### Migraciones

Para una base existente usa el ejecutor de migraciones desde `backend`:

```sh
node migrations/run.js migrations/20261121_01_horas_residencia.sql
```

Esta migración cambia a **500 horas** el valor predeterminado para las altas futuras. Los valores guardados se conservan. Revisa los expedientes existentes de 480 horas con la institución antes de modificarlos.

## Seguimiento y acreditación

La pantalla Seguimiento reúne los requisitos de inicio, la duración y la referencia al registro de la calificación oficial. Los estados de la app describen el expediente y sus entregas. La guía institucional aplicable a cada periodo define los formatos, las evaluaciones y el cierre. [Manual del TecNM, capítulo 12](https://regionllanos.tecnm.mx/archivos/Manual_de_Lineamientos_TecNM.pdf#page=85) · [Normateca del ITVER](https://www.veracruz.tecnm.mx/index.php/component/content/category/12-normateca)

## Archivos, permisos y avisos

- Las descargas de reportes verifican la cuenta activa y su acceso al expediente. Se permiten al residente titular, al asesor asignado y al rol de Jefatura de Vinculación.
- Las fotos de perfil se pueden consultar desde la propia cuenta o desde la cuenta del asesor asignado al residente.
- Socket.IO valida la sesión y asigna las salas en el servidor. Cierra la conexión cuando vence el token. El cliente web envía el token de descarga únicamente al origen de la API.
- Los reportes admiten PDF y DOCX de hasta 10 MB. El backend valida la extensión y la firma inicial. Si falla el registro antes de confirmar la transacción, intenta limpiar el archivo nuevo.
- Git excluye archivos de entorno, documentos subidos, logs locales y la carpeta `.expo/` que dejó el cliente anterior. Para producción, configura los orígenes permitidos en `CORS_ORIGINS`.
- La API limita las peticiones por dirección IP: 300 cada 15 minutos en general y 20 en el inicio de sesión. Si varias personas comparten red, pueden llegar al límite.

## Verificar cambios

Desde la raíz, con las dependencias del backend instaladas, corre las cuatro pruebas del backend:

```sh
node --test backend/test/acceso.test.js
```

Desde `web`, ejecuta `npm.cmd run build` en PowerShell o `npm run build` en Git Bash o WSL. Las pruebas automatizadas usan una base simulada. Con MySQL de prueba, verifica la entrega y descarga con una cuenta de residente. Desde la cuenta del asesor asignado, abre Revisión, acepta o devuelve la entrega y comprueba que el residente reciba el aviso. Después entra como Jefatura y revisa que el tablero de proyectos muestre el cambio.

## Licencia

Copyright © 2026 Alvqrez y colaboradores de NODO Vincula. **Todos los derechos reservados.**

Este software solo se usa dentro del Instituto Tecnológico de Veracruz. Si alguien más quiere usarlo, copiarlo o adaptarlo, primero debe contactar a los titulares en alvqrez.dev@gmail.com y esperar su autorización por escrito. Que el repositorio sea visible no concede ningún permiso de uso. El texto completo está en [LICENSE](LICENSE).

Pulido editorial con [Unslop, de Damir Sokolovsky](https://heydamir.design/unslop).
