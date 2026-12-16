# Documento de diseño y arquitectura

**Proyecto:** Connectly – Phishing Awareness Lab
**Tipo:** Laboratorio académico de concientización sobre phishing
**Alcance:** Ejecución exclusivamente local (`127.0.0.1`), sin credenciales reales ni conexión a Internet.

---

## 1. Visión general

Connectly es una plataforma web educativa que **simula** la pantalla de inicio de sesión de una red social ficticia para enseñar a reconocer páginas de phishing. El sistema registra, de forma **anónima y sintética**, cómo interactúa un grupo de participantes con la simulación, y después los redirige a material educativo.

Objetivos de diseño, en orden de prioridad:

1. **Seguridad y ética primero.** Imposibilidad estructural de capturar credenciales o datos personales.
2. **Aislamiento.** El servidor solo acepta conexiones del equipo local.
3. **Trazabilidad.** Cada evento sintético queda registrado con su tipo, estado, campaña y fecha.
4. **Fidelidad visual.** Interfaz creíble como ejercicio de análisis, con identidad **propia** (no se usan marcas reales).
5. **Reproducibilidad.** Instalación y ejecución simples en Linux Mint.

## 2. Componentes

| Componente | Responsabilidad |
|---|---|
| **Frontend** (HTML/CSS/JS) | Portal, simulación, página educativa, "acerca de" y dashboard |
| **Tracker** (`tracker.js`) | Envía al backend solo `{ event_type, campaign_id, event_status }` |
| **API REST** (Express) | Recibe y valida eventos, expone estadísticas y salud |
| **Servicios** | Validación estricta (lista blanca) y cálculo de métricas |
| **Repositorios** | Único punto con SQL; consultas preparadas |
| **SQLite** | Persistencia local de eventos sintéticos (3 tablas) |

## 3. Diagrama de flujo de datos

```mermaid
flowchart TD
    subgraph Cliente["Navegador · solo 127.0.0.1"]
        P[Portal index.html] --> S[Simulación simulation.html]
        S -->|"page_view, form_interaction,<br/>login_attempt, report_click"| T[tracker.js]
        S --> E[Educación education.html]
        E -->|"education_view, quiz_completed"| T
        D[Dashboard dashboard.html]
    end

    subgraph Servidor["Express · escucha en 127.0.0.1"]
        MW["Middleware:<br/>localhostOnly → helmet →<br/>rateLimit → sameOrigin →<br/>requireJson → json(1KB)"]
        EV[eventService<br/>validación lista blanca]
        ST[statsService<br/>agregados]
        REP[Repositorios<br/>consultas preparadas]
    end

    DB[("SQLite<br/>campaigns · event_types · events")]

    T -->|POST /api/events| MW
    MW --> EV --> REP
    D -->|GET /api/stats| MW --> ST --> REP
    D -->|GET /api/events| MW --> REP
    REP <--> DB
```

Puntos clave del flujo:

- El `tracker.js` **nunca** lee el valor de los campos del formulario. Solo envía el tipo de evento, el estado y el identificador de campaña.
- El cuerpo de `POST /api/events` se valida contra una **lista blanca**; cualquier propiedad extra (por ejemplo `password`) rechaza la petición entera.
- El dashboard consume datos **agregados**: nunca recibe información que identifique a una persona.

## 4. Diagrama entidad-relación

```mermaid
erDiagram
    CAMPAIGNS ||--o{ EVENTS : "tiene"
    EVENT_TYPES ||--o{ EVENTS : "clasifica"

    CAMPAIGNS {
        INTEGER  id PK
        TEXT     campaign_name "UNIQUE, 1-32"
        TEXT     description
        DATETIME created_at
    }
    EVENT_TYPES {
        INTEGER id PK
        TEXT    name "UNIQUE, 1-32"
        TEXT    description
    }
    EVENTS {
        INTEGER  id PK
        INTEGER  campaign_id FK "→ campaigns.id (ON DELETE CASCADE)"
        TEXT     event_type FK "→ event_types.name (ON DELETE RESTRICT)"
        TEXT     event_status "started | completed | simulated"
        DATETIME created_at
    }
```

Decisiones del modelo:

- **`events`** es la tabla de hechos; **`campaigns`** y **`event_types`** son catálogos.
- `event_type` referencia `event_types.name` (clave natural), de modo que la lista blanca se refuerza también a nivel de base de datos mediante clave foránea.
- `event_status` captura "si se completó la interacción" (`started` para una interacción iniciada, `completed` para una completada, `simulated` reservado para datos sintéticos).
- **No existe** ninguna tabla de usuarios, contraseñas, sesiones ni credenciales.

## 5. Diagrama de despliegue del laboratorio

```mermaid
flowchart LR
    subgraph Host["Equipo físico · VirtualBox"]
        subgraph Net["Red interna 'connectly-lab' · sin NAT · sin puente · sin Internet"]
            subgraph VM1["VM1 · Servidor (Linux)<br/>192.168.56.10"]
                Node["Node.js + Express<br/>SQLite<br/>127.0.0.1:3000"]
            end
            subgraph VM2["VM2 · Cliente (Linux/Windows)<br/>192.168.56.20"]
                Browser["Navegador web"]
            end
        end
    end

    Browser -. "solo dentro del laboratorio" .-> Node
    Node x--x Internet(("Internet")):::blocked

    classDef blocked stroke-dasharray: 5 5,stroke:#dc2626,color:#dc2626;
```

> Nota de seguridad: el servidor Express escucha en `127.0.0.1`, por lo que la demostración más sencilla es ejecutar servidor y navegador en la **misma** máquina. La topología de dos VMs con red interna (documentada en `laboratory_setup.md`) se usa cuando se quiere separar roles manteniendo el aislamiento total de Internet.

## 6. Ciclo de vida de una petición (`POST /api/events`)

```mermaid
sequenceDiagram
    participant B as Navegador
    participant M as Middleware
    participant S as eventService
    participant R as Repositorios
    participant DB as SQLite

    B->>M: POST /api/events { event_type, campaign_id, event_status }
    M->>M: localhostOnly (loopback + Host válido)
    M->>M: helmet (CSP), rateLimit, sameOrigin, requireJson
    M->>S: body validado como JSON ≤ 1 KB
    S->>S: lista blanca + rechazo de props extra
    S->>R: getOrCreateId(campaign) + insert(evento)
    R->>DB: INSERT preparado
    DB-->>R: id
    R-->>S: id
    S-->>B: 201 { ok, event }
```

## 7. Estructura modular

```
Connectly/
├── frontend/          HTML, CSS y JS (vanilla)
├── backend/
│   ├── src/
│   │   ├── config/        configuración central (host fijo, lista blanca)
│   │   ├── controllers/   HTTP ↔ servicios
│   │   ├── routes/        mapeo de URL
│   │   ├── services/      validación y estadísticas
│   │   ├── database/      conexión + repositorios (SQL aislado)
│   │   ├── middleware/    barreras de seguridad reutilizables
│   │   └── server.js      arranque en 127.0.0.1
│   ├── tests/         pruebas con node:test
│   └── scripts/       verificación de entorno, semilla, reinicio
├── database/          schema.sql y seed.sql
├── docs/              esta documentación
└── deliverables/      presentación, infografía y reporte (HTML)
```

Separación de responsabilidades (arquitectura por capas): **ruta → controlador → servicio → repositorio → base de datos**. Cada capa solo conoce a la siguiente, lo que facilita las pruebas (la capa de servicios se prueba sin HTTP y la de datos con base en memoria).

## 8. Justificación tecnológica

| Tecnología | Ventajas | Limitaciones | Motivo de selección |
|---|---|---|---|
| **HTML5 / CSS3 / JS Vanilla** | Sin build, sin dependencias, transparente para auditar | Más código manual que con un framework | El requisito prohíbe frameworks; mantiene el frontend inspeccionable, idóneo para un ejercicio de seguridad |
| **Node.js (≥22)** | Mismo lenguaje en front y back; gran ecosistema; arranque rápido | Un solo hilo para CPU intensiva (irrelevante aquí) | Estándar para APIs ligeras; LTS estable |
| **Express 5** | Minimalista, middleware componible, muy documentado | No impone estructura (se resuelve con la arquitectura por capas) | Permite controlar con precisión seguridad y rutas |
| **SQLite + better-sqlite3** | Base en un archivo, sin servidor, API **síncrona** y sencilla, consultas preparadas | No apto para alta concurrencia distribuida (no se necesita) | Ideal para un laboratorio local autocontenido; cero configuración |
| **Helmet** | Cabeceras de seguridad y CSP con poco código | Hay que afinar la CSP al proyecto | Reduce la superficie XSS/clickjacking de forma declarativa |
| **express-rate-limit** | Limitación de tasa simple | En memoria (se reinicia con el proceso) | Suficiente para un entorno local; evita abusos del endpoint |
| **Chart.js 4** | Gráficas claras, servible localmente | Peso del bundle | Se sirve desde `node_modules` sin CDN, respetando "sin conexiones externas" |
| **node:test** | Runner nativo, sin dependencias extra | Menos utilidades que Jest | Mantiene el árbol de dependencias mínimo y auditable |
| **VS Code / Git / VirtualBox** | Estándar, multiplataforma, snapshots reproducibles | Curva de configuración de red en VirtualBox | VS Code para desarrollo, Git para versionado, VirtualBox para el laboratorio aislado |

## 9. Atributos de calidad

- **Seguridad:** ver `security_measures.md` y la sección 12 del `README.md`.
- **Privacidad por diseño:** el esquema no admite datos personales; el frontend no lee credenciales.
- **Mantenibilidad:** capas desacopladas, código comentado, nombres descriptivos.
- **Verificabilidad:** 94 pruebas automáticas (servidor, base de datos, API y seguridad).
- **Portabilidad:** un único archivo de base de datos; instalación con `npm install`.
