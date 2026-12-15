# Nodo Vincula

Aplicación de seguimiento de residencias profesionales del Instituto Tecnológico de Veracruz. El residente entrega reportes y consulta su avance.

El proyecto tiene un único cliente web en `web/` y una API en `backend/`. Cada carpeta tiene sus propias dependencias. Puedes ejecutar la web sin instalar Expo.

## Ver la demo

Con Node.js 22 instalado, abre PowerShell en la raíz del repositorio. Ejecuta `npm.cmd ci` al preparar el proyecto o cuando cambie el archivo de bloqueo de dependencias.

```powershell
cd .\web
npm.cmd ci
npm.cmd run dev -- --host 127.0.0.1
```

Abre la dirección que Vite muestra en `Local:` y añade `/prototipo/residente`. Puedes explorar «Mi residencia» y cambiar de escenario con datos ficticios. La demo funciona sin iniciar sesión ni configurar MySQL.

## Mapa del proyecto

| Ruta | Qué contiene |
| --- | --- |
| [web/](web/) | Cliente web con React, TypeScript y Vite. La pantalla «Mi residencia» destaca el siguiente paso del expediente. |
| [backend/](backend/) | API Express, avisos mediante Socket.IO y conexión a MySQL con `mysql2`. |
| [backend/schema.sql](backend/schema.sql) y [backend/migrations/](backend/migrations/) | Esquema inicial y cambios incrementales de la base. |
| [doc/adr/](doc/adr/) | Registros de decisiones de arquitectura. |

## Funciones disponibles por rol

Todos los roles tienen acceso a calendario, perfil y avisos.

| Rol | Estado de la interfaz web |
| --- | --- |
| Residente | Puede consultar su avance, registrar la fuente del proyecto y entregar reportes. |
| Asesor | Las pantallas de proyectos y revisión de entregas están en rediseño. |
| Jefatura de Vinculación | Quedan pendientes las pantallas de administración de cuentas, empresas, proyectos, asignaciones, seguimiento, fuentes y estadísticas. |

La API conserva las operaciones de asesor y Jefatura. Para consultar cómo las implementaba el cliente Expo retirado, revisa la [versión anterior en GitHub](https://github.com/Alvqrez/Nodo_Vincula/tree/backup/pre-eliminacion-expo).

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

- **Web Vite** · [app/](web/src/app/) contiene el acceso, la navegación y las rutas autenticadas. [pantallas/](web/src/pantallas/) contiene las vistas. [lib/](web/src/lib/) reúne las peticiones y los datos compartidos. [landing/](web/src/landing/) es la portada y [prototipo/](web/src/prototipo/) es la demo con datos ficticios.
- **Servidor** · [routes/](backend/routes/) define las operaciones HTTP. [middleware.js](backend/middleware.js) verifica sesión y rol. [middleware/](backend/middleware/) valida datos de entrada. [utils/](backend/utils/) comparte reglas y operaciones entre rutas. [test/](backend/test/) verifica comportamientos con datos simulados.
- **Datos** · [schema.sql](backend/schema.sql) define las tablas iniciales. [migrations/](backend/migrations/) actualiza bases que ya existen. [seed.js](backend/seed.js) y [seedVacia.js](backend/seedVacia.js) cargan datos ficticios en una base preparada.

### Configuración y carpetas locales

| Archivo o carpeta | Papel en el proyecto |
| --- | --- |
| `package.json` y `package-lock.json` | Cada paquete declara sus comandos y dependencias en el primero. npm mantiene las versiones exactas en el segundo. Cada carpeta, `backend/` y `web/`, tiene su propio par. |
| `web/tsconfig.json` | Configuración de TypeScript del cliente web. |
| `web/public/` | Recursos públicos de Vite. |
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

2. Desde `backend`, ejecuta `npm.cmd ci` e importa el esquema con una cuenta que pueda crear la base de laboratorio. Este comando se ejecuta en PowerShell y pide la contraseña de MySQL:

   ```powershell
   mysql -u root -p -e "source schema.sql"
   ```

   Ejecuta `node seedVacia.js` una sola vez en esa base vacía para crear las cuentas ficticias. El encabezado de [seedVacia.js](backend/seedVacia.js) identifica las cuentas de laboratorio.

### Arranque diario

Con las dependencias de ambos paquetes instaladas y la base preparada, abre dos terminales de PowerShell en la raíz del repositorio.

**Terminal 1 · API**

```powershell
npm.cmd --prefix backend start
```

**Terminal 2 · Web**

```powershell
Invoke-RestMethod http://localhost:3001/api/health
npm.cmd --prefix web run dev -- --host 127.0.0.1
```

La consulta a `/api/health` comprueba que Express responde. Abre la dirección que muestra Vite y añade `/acceso`. Inicia sesión con una cuenta de residente y guarda una entrega de prueba para comprobar la conexión a MySQL.

El cliente web apunta a `http://localhost:3001` en local. Para usar otro servidor, configura `VITE_API_URL` en `web/.env.local` con la URL base de la API.

### Acceso mediante NODO

La integración usa un código de un solo uso, que el backend canjea servidor a servidor. Configura `NODO_REDEEM_URL` y `VINCULA_SHARED_SECRET` en `backend/.env`. `NODO_INSTITUTION_ID` toma el valor `tecmx` por defecto. El residente debe estar registrado en Nodo Vincula. El acceso local con correo y contraseña está disponible sin esta integración.

### Migraciones

Para una base existente usa el ejecutor de migraciones desde `backend`:

```powershell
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
- Git excluye archivos de entorno, documentos subidos y logs locales. Para producción, configura los orígenes permitidos en `CORS_ORIGINS`.

## Verificar cambios

Desde la raíz, con las dependencias del backend instaladas:

```powershell
node --test backend/test/acceso.test.js
```

Desde `web`, ejecuta `npm.cmd run build`. Las pruebas automatizadas usan una base simulada. Con MySQL de prueba, verifica la entrega y descarga con una cuenta de residente. La revisión del asesor requiere probar directamente la API.

Proyecto de uso académico interno del Departamento de Sistemas del TecNM. Pulido editorial con [Unslop, de Damir Sokolovsky](https://heydamir.design/unslop).
