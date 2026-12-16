# Connectly – Phishing Awareness Lab

Plataforma web **educativa** que simula la pantalla de acceso de **Connectly**, una red social ficticia, para enseñar a reconocer páginas de phishing en un laboratorio académico controlado. Incluye la aplicación funcional, documentación técnica, análisis de riesgos, estrategia de mitigación y materiales de concientización.

> ⚠️ **Uso exclusivamente académico.** El servidor solo escucha en `127.0.0.1`. No hay autenticación real, no se leen ni almacenan contraseñas, no se usan cookies y no se envía nada a terceros. Solo se registran eventos **anónimos y sintéticos** (tipo, estado, campaña y fecha).

---

## Índice

1. [Descripción](#1-descripción)
2. [Estructura del proyecto](#2-estructura-del-proyecto)
3. [Tecnologías](#3-tecnologías)
4. [Requisitos](#4-requisitos)
5. [Instalación en Linux Mint](#5-instalación-en-linux-mint)
6. [Ejecución](#6-ejecución)
7. [Modelo de datos](#7-modelo-de-datos)
8. [Endpoints de la API](#8-endpoints-de-la-api)
9. [Pruebas](#9-pruebas)
10. [Medidas de seguridad](#10-medidas-de-seguridad)
11. [Documentación y entregables](#11-documentación-y-entregables)
12. [Capturas sugeridas](#12-capturas-sugeridas)
13. [Limitaciones conocidas](#13-limitaciones-conocidas)

---

## 1. Descripción

| Página | Ruta | Para quién |
|---|---|---|
| Portal del laboratorio | `/` | Docente: elige la campaña y abre los módulos |
| Simulación Connectly | `/simulation.html?campaign=grupo-a` | Participantes |
| Página educativa | `/education.html` | Participantes (se abre tras la simulación) |
| Acerca del proyecto | `/about.html` | Todos |
| Dashboard | `/dashboard.html` | Docente |

**Flujo de la simulación:** el participante abre la pantalla de acceso (`page_view`); si pulsa un campo de demostración se registra `form_interaction` (estado `started`); los campos son de **solo lectura** y su valor nunca se lee. Si pulsa **Entrar** (`login_attempt`) aparece la revelación «Esto era una simulación de phishing»; si pulsa **Reportar** (`report_click`) recibe refuerzo positivo. En ambos casos pasa a la página educativa (`education_view`), con un cuestionario (`quiz_completed`).

La identidad visual es **original** (logotipo, nombre, paleta e ilustraciones propias). No se usa ningún recurso de servicios reales.

## 2. Estructura del proyecto

```
Connectly/
├── frontend/                  Frontend estático (HTML, CSS, JS vanilla)
│   ├── index.html             Portal del laboratorio
│   ├── simulation.html        Pantalla de acceso simulada
│   ├── education.html         Concientización + cuestionario
│   ├── about.html             Información del proyecto
│   ├── dashboard.html         Panel de estadísticas
│   ├── assets/                logo.svg, favicon.svg (originales)
│   ├── css/                   styles.css, education.css, dashboard.css
│   └── js/                    tracker, portal, app, education, dashboard
│
├── backend/
│   ├── src/
│   │   ├── config/            configuración central (host fijo, lista blanca)
│   │   ├── controllers/       events, stats, health
│   │   ├── routes/            api.js
│   │   ├── services/          eventService, statsService
│   │   ├── database/          connection + repositorios (SQL aislado)
│   │   ├── middleware/        localhostOnly, sameOrigin, security, ...
│   │   └── server.js          arranque en 127.0.0.1
│   ├── tests/                 pruebas con node:test
│   ├── scripts/               check-env, seed-db, reset-db
│   ├── data/                  connectly.db (se crea solo; ignorado por Git)
│   ├── package.json
│   └── package-lock.json
│
├── database/
│   ├── schema.sql             DDL (3 tablas, claves foráneas, índices)
│   └── seed.sql               datos de referencia (tipos de evento, campañas)
│
├── docs/                      Documentación técnica (Markdown + Mermaid)
│   ├── architecture.md        arquitectura, flujo de datos, ER, despliegue
│   ├── social_engineering.md  disparadores psicológicos
│   ├── risk_analysis.md       análisis y matriz de riesgos
│   ├── security_measures.md   seguridad de la app + mitigación multicapa
│   ├── laboratory_setup.md    laboratorio aislado en VirtualBox
│   └── detection_manual.md    manual de detección de phishing
│
├── deliverables/              Materiales de concientización (HTML)
│   ├── presentation/          presentación académica (diapositivas)
│   ├── infographic/           infografía "Cómo reconocer el phishing"
│   └── report/                reporte del proyecto (imprimible)
│
├── .gitignore
└── README.md
```

> **Nota:** el código vive en `backend/`, por lo que todos los comandos de npm se ejecutan dentro de esa carpeta.

## 3. Tecnologías

| Capa | Tecnología |
|---|---|
| Frontend | HTML5, CSS3 (Flexbox y Grid), JavaScript vanilla, responsive |
| Backend | Node.js ≥ 22, Express 5, API REST |
| Base de datos | SQLite con better-sqlite3 (3 tablas, claves foráneas) |
| Seguridad | Helmet, express-rate-limit, lista blanca, consultas preparadas |
| Gráficas | Chart.js 4, servido localmente |
| Pruebas | Test runner nativo de Node (`node:test`) |
| Documentación | Markdown con diagramas Mermaid |
| Desarrollo | VS Code, Git, npm, VirtualBox (laboratorio) |

No se usa React, Angular, Vue, Bootstrap ni Tailwind. Tampoco hay CDN ni fuentes externas.

## 4. Requisitos

- Linux Mint 21/22 (u otra distribución Ubuntu/Debian).
- **Node.js 22 o superior** (better-sqlite3 13 lo exige).
- npm 10 o superior.
- `build-essential` y `python3` (por si better-sqlite3 se compila).
- Un navegador moderno.

## 5. Instalación en Linux Mint

```bash
# 1. Paquetes del sistema
sudo apt update
sudo apt install -y build-essential python3 git curl sqlite3 unzip

# 2. Node.js con nvm
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.41.0/install.sh | bash
source ~/.bashrc
nvm install 22
nvm alias default 22
node -v

# 3. Proyecto
mkdir -p ~/proyectos && cd ~/proyectos
unzip ~/Descargas/Connectly.zip
cd Connectly/backend
npm install

# 4. Verificar el entorno
npm run check
```

Si better-sqlite3 falla con un error de `node-gyp`, instala `build-essential` y `python3` y ejecuta `npm rebuild better-sqlite3`.

## 6. Ejecución

Desde `backend/`:

```bash
npm start              # http://127.0.0.1:3000
npm run dev            # con recarga automática (nodemon)
PORT=3001 npm start    # otro puerto
```

Páginas:

- Portal: <http://127.0.0.1:3000/>
- Simulación: <http://127.0.0.1:3000/simulation.html?campaign=grupo-a>
- Dashboard: <http://127.0.0.1:3000/dashboard.html>

Utilidades de datos:

```bash
npm run db:seed              # ~300 visitas sintéticas para el dashboard
npm run db:seed -- 500       # número de visitas personalizado
npm run db:reset -- --yes    # borra todos los eventos (conserva catálogos)
sqlite3 data/connectly.db "SELECT event_type, COUNT(*) FROM events GROUP BY 1;"
```

**Entregables y documentación:** abre los archivos `deliverables/*/index.html` directamente en el navegador. La documentación de `docs/` se lee en VS Code o en cualquier visor de Markdown con soporte de Mermaid (GitHub lo renderiza nativamente).

## 7. Modelo de datos

Tres tablas relacionadas por claves foráneas (diagrama ER en `docs/architecture.md`):

- **`campaigns`** `(id, campaign_name, description, created_at)` — grupos del laboratorio.
- **`event_types`** `(id, name, description)` — lista blanca de tipos de evento.
- **`events`** `(id, campaign_id → campaigns, event_type → event_types, event_status, created_at)` — tabla de hechos.

`event_status` ∈ `{started, completed, simulated}` registra "si se completó la interacción". El esquema (`database/schema.sql`) y los datos de referencia (`database/seed.sql`) se aplican de forma **automática e idempotente** al arrancar. **No existe** ninguna tabla de usuarios, contraseñas, sesiones ni credenciales.

## 8. Endpoints de la API

Todos responden JSON y solo son accesibles desde el equipo local.

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servidor y de la base de datos |
| POST | `/api/events` | Registra un evento anónimo de la lista blanca |
| GET | `/api/events` | Lista paginada y anónima (`?campaign=&limit=&offset=`) |
| GET | `/api/stats` | Estadísticas agregadas (`?campaign=`), con desglose por campaña |

**Cuerpo de `POST /api/events`:** objeto JSON con **solo** `event_type` (obligatorio), `campaign_id` y `event_status` (opcionales).

```bash
curl -X POST http://127.0.0.1:3000/api/events \
  -H "Content-Type: application/json" \
  -d '{"event_type":"login_attempt","campaign_id":"grupo-a","event_status":"completed"}'
```

Tipos permitidos: `page_view`, `form_interaction`, `login_attempt`, `link_click`, `help_click`, `report_click`, `education_view`, `quiz_completed`.

| Código | Motivo |
|---|---|
| 201 | Evento registrado |
| 400 | JSON inválido, tipo/estado no permitido, campaña inválida o **propiedades adicionales** (p. ej. `password`) |
| 403 | Origen cruzado, Host no permitido o conexión no local |
| 413 | Cuerpo > 1 KB |
| 415 | `Content-Type` distinto de `application/json` |
| 429 | Límite de peticiones superado |

Métricas de `GET /api/stats`: `totals`, `rates` (porcentaje de interacción = intentos ÷ visitas), `by_type`, `by_day` (14 días), `by_campaign`, `recent` y catálogo de `campaigns`.

## 9. Pruebas

Desde `backend/`:

```bash
npm test
```

Runner nativo de Node (`node --test`), sin dependencias extra. Las pruebas usan una base **en memoria** y un puerto aleatorio en `127.0.0.1`, sin tocar `data/connectly.db`.

| Archivo | Qué verifica |
|---|---|
| `tests/server.test.js` | Arranque solo en 127.0.0.1, creación de tablas, cierre, puerto ocupado; validación y cálculos |
| `tests/database.test.js` | Esquema de 3 tablas, claves foráneas, cascada, índices, CHECK, consultas preparadas, sincronía catálogo/config |
| `tests/api.test.js` | Health; los 8 eventos; `event_status`; creación de campaña al vuelo; rechazo de props extra; `GET /api/events` con paginación; estadísticas por campaña |
| `tests/security.test.js` | CSP y cabeceras, sin cookies, bloqueo de Host externo, conexión no loopback, CSRF, rate limit, path traversal, HTML sin scripts en línea, simulación sin `<form>` |

Resultado en desarrollo (Node 22): **94 pruebas, 94 superadas**. Verificación manual adicional en navegador (escritorio y móvil): sin errores de consola ni violaciones de CSP; los campos no retienen ningún valor; el flujo completo registra los eventos esperados.

## 10. Medidas de seguridad

| Medida | Implementación |
|---|---|
| Solo equipo local | `listen(port, '127.0.0.1')`, host no configurable |
| Anti DNS rebinding | `localhostOnly`: conexión loopback + cabecera `Host` válida |
| Cabeceras / CSP | Helmet: `default-src 'self'`, sin `unsafe-inline`, `form-action 'none'` |
| XSS | Sin scripts en línea; contenido dinámico con `textContent`/`createElement` |
| CSRF | `sameOrigin` + exigir `Content-Type: application/json` |
| Validación | Lista blanca de tipos y estados; rechazo de propiedades extra; JSON ≤ 1 KB |
| SQL | Consultas preparadas, claves foráneas, restricciones CHECK |
| Rate limiting | 300 req/min a la API y 120 eventos/min, sin procesar la IP |
| Privacidad | Esquema sin datos personales; sin IP, cookies ni credenciales |
| Sin credenciales | No hay `<form>`; campos `readonly` sin `name`; el JS no lee valores |

Detalle completo en `docs/security_measures.md`.

## 11. Documentación y entregables

**Documentación técnica** (`docs/`):

- `architecture.md` — diseño, flujo de datos, diagrama ER y de despliegue (Mermaid), justificación tecnológica.
- `social_engineering.md` — seis disparadores psicológicos con ejemplos y prevención.
- `risk_analysis.md` — activos, amenazas, matriz de riesgos y mitigación.
- `security_measures.md` — seguridad de la app y defensa multicapa (MFA, Passkeys, DNS Filtering, SPF, DKIM, DMARC…).
- `laboratory_setup.md` — laboratorio aislado de dos VMs en VirtualBox.
- `detection_manual.md` — manual técnico de detección de phishing.

**Entregables** (`deliverables/`, HTML autónomo):

- `presentation/` — presentación académica navegable con teclado.
- `infographic/` — infografía para usuarios no técnicos.
- `report/` — reporte del proyecto, imprimible (Ctrl+P → PDF).

## 12. Capturas sugeridas

1. Portal (`/`) con el selector de campaña.
2. Simulación en escritorio y en móvil (DevTools → 390 px).
3. Diálogos de revelación y de reporte.
4. Página educativa (pistas y tabla de dominios) y cuestionario.
5. Dashboard con datos (`npm run db:seed`), gráficas y tabla por campaña.
6. Salida de `npm test`.
7. Cabeceras de respuesta (CSP) en DevTools → Red.
8. Prueba de rechazo: `curl` con `"password"` en el cuerpo → 400.
9. Los tres entregables (`deliverables/*/index.html`).

## 13. Limitaciones conocidas

- **Sin identificadores no se deduplican personas.** Cada carga cuenta como visita; `form_interaction`, `login_attempt` y `report_click` se envían una vez por carga, pero recargar genera nuevos eventos. Los porcentajes se acotan al 100 %.
- **Solo un equipo.** El servidor solo acepta conexiones locales; es intencionado (ver `docs/laboratory_setup.md` para la topología de dos VMs).
- **Campos no editables.** La simulación mide la *intención* (clic), no el acto de escribir.
- **El dashboard no tiene contraseña.** Su protección es la restricción al equipo local.
- **El rate limit vive en memoria.** Se reinicia con el servidor y es global.
- **Fechas en UTC** (`CURRENT_TIMESTAMP`); el dashboard las muestra en hora local.
- **Chart.js necesita `npm install`.** Sin `node_modules`, el dashboard avisa y las tablas siguen funcionando.
- **Diagramas Mermaid.** Se renderizan en GitHub y en VS Code (con soporte de Mermaid); en un visor de Markdown básico aparecen como bloques de código.

---

Proyecto académico. Connectly es una marca ficticia; cualquier parecido con servicios reales es solo de estilo general. Todos los ejemplos de phishing son ficticios.
