# Medidas de seguridad y propuesta de mitigación

**Proyecto:** Connectly – Phishing Awareness Lab

Este documento tiene dos partes:

- **A.** Medidas de seguridad **implementadas en la aplicación** del laboratorio.
- **B.** Propuesta de **defensa organizacional multicapa** contra el phishing (MFA, Passkeys, DNS Filtering, SPF, DKIM, DMARC, protección del navegador, formación, políticas y gestión de incidentes).

---

# Parte A — Seguridad de la aplicación

| Medida | Implementación en Connectly |
|---|---|
| **Solo equipo local** | El servidor escucha en `127.0.0.1`; el host no es configurable en producción |
| **Anti DNS rebinding** | Middleware `localhostOnly`: exige conexión loopback **y** cabecera `Host` ∈ {127.0.0.1, localhost, [::1]} |
| **Cabeceras y CSP** | Helmet con `default-src 'self'`, sin `unsafe-inline`, `form-action 'none'`, `frame-ancestors 'none'`, `Referrer-Policy: no-referrer` |
| **Protección XSS** | Sin scripts ni manejadores en línea; el contenido dinámico se inserta con `textContent`/`createElement` |
| **Protección CSRF** | Middleware `sameOrigin`: rechaza `Origin`/`Sec-Fetch-Site` cruzados; se exige `Content-Type: application/json` (fuerza preflight) |
| **Validación estricta** | Lista blanca de tipos de evento y estados; rechazo de propiedades extra; `express.json({ strict: true, limit: '1kb' })` |
| **SQL seguro** | Consultas **preparadas** reutilizables; claves foráneas y restricciones CHECK |
| **Rate limiting** | 300 peticiones/min a la API y 120 eventos/min, con clave fija (no se procesa la IP) |
| **Privacidad por diseño** | El esquema solo guarda tipo, estado, campaña y fecha; sin IP, cookies ni credenciales |
| **Sin credenciales** | No existe `<form>`; los campos son `readonly`, sin `name`, y el JS nunca lee su valor |
| **Sin terceros** | Chart.js y fuentes locales; `connect-src 'self'` |

Estas medidas se verifican con las pruebas de `backend/tests/security.test.js`.

---

# Parte B — Defensa organizacional multicapa

Para cada mecanismo: **(1)** qué es, **(2)** cómo funciona, **(3)** qué vulnerabilidad mitiga, **(4)** limitaciones, **(5)** implementación.

## 1. MFA (autenticación multifactor)

1. **Qué es.** Exigir dos o más factores: algo que sabes (contraseña), algo que tienes (app/llave), algo que eres (biometría).
2. **Cómo funciona.** Tras la contraseña, el servicio pide un segundo factor (código TOTP, notificación push, llave física).
3. **Mitiga.** El robo de solo la contraseña: aunque el phishing la capture, falta el segundo factor.
4. **Limitaciones.** El MFA por SMS es vulnerable a SIM swapping; los ataques en tiempo real (proxy inverso, "MFA fatigue") pueden sortearlo.
5. **Implementación.** Activar MFA obligatorio; preferir **app autenticadora (TOTP)** o llaves sobre SMS; limitar reintentos y notificaciones push.

## 2. Passkeys (FIDO2/WebAuthn)

1. **Qué es.** Credenciales criptográficas sin contraseña, basadas en pares de claves pública/privada.
2. **Cómo funciona.** La clave privada nunca sale del dispositivo; la autenticación está **vinculada al dominio** de origen.
3. **Mitiga.** El phishing de credenciales de raíz: una passkey **no funciona en un dominio falso**, porque está ligada al dominio legítimo.
4. **Limitaciones.** Requiere soporte del servicio y del dispositivo; gestión de recuperación y de respaldo entre dispositivos.
5. **Implementación.** Ofrecer passkeys como método principal; sincronización mediante el llavero del sistema; plan de recuperación con un segundo factor.

## 3. DNS Filtering

1. **Qué es.** Filtrado de resolución DNS que bloquea dominios maliciosos conocidos.
2. **Cómo funciona.** El resolutor consulta listas de reputación; si el dominio es malicioso, devuelve una respuesta de bloqueo.
3. **Mitiga.** El acceso a dominios de phishing ya catalogados, incluso si el usuario hace clic.
4. **Limitaciones.** No detecta dominios nuevos ("zero-hour"); puede evadirse con DoH/DoT o IPs directas.
5. **Implementación.** Resolutor protector corporativo (p. ej. con listas de amenazas), bloqueo de DoH no autorizado y registro de intentos.

## 4. SPF (Sender Policy Framework)

1. **Qué es.** Registro DNS que declara qué servidores pueden enviar correo en nombre de un dominio.
2. **Cómo funciona.** El receptor comprueba si la IP emisora está autorizada en el registro SPF del dominio del remitente.
3. **Mitiga.** La suplantación directa del dominio (spoofing del `MAIL FROM`).
4. **Limitaciones.** Se rompe con el reenvío de correo; solo valida el `envelope-from`, no el `From:` visible.
5. **Implementación.** Publicar un registro `TXT` SPF con `-all` (rechazo estricto) tras inventariar los emisores legítimos.

## 5. DKIM (DomainKeys Identified Mail)

1. **Qué es.** Firma criptográfica de los mensajes salientes.
2. **Cómo funciona.** El emisor firma cabeceras/cuerpo con una clave privada; el receptor verifica con la clave pública publicada en DNS.
3. **Mitiga.** La manipulación del contenido y la suplantación, al probar que el mensaje salió del dominio y no fue alterado.
4. **Limitaciones.** No cifra el contenido; una clave débil o filtrada lo invalida; requiere rotación de claves.
5. **Implementación.** Generar claves (≥2048 bits), publicar el selector en DNS y firmar todo el correo saliente.

## 6. DMARC

1. **Qué es.** Política que **alinea** SPF/DKIM con el dominio visible (`From:`) e indica qué hacer si fallan.
2. **Cómo funciona.** Define `p=none|quarantine|reject` y envía informes (RUA/RUF) de los correos que no pasan.
3. **Mitiga.** La suplantación del dominio en el `From:` que ve el usuario (lo que SPF/DKIM por sí solos no cubren).
4. **Limitaciones.** No protege dominios parecidos (look-alike); requiere monitorizar los informes antes de endurecer.
5. **Implementación.** Empezar en `p=none` (monitoreo), corregir emisores y avanzar a `quarantine` y luego `reject`.

## 7. Protección antiphishing del navegador

1. **Qué es.** Listas de navegación segura (Safe Browsing) y avisos de sitios peligrosos.
2. **Cómo funciona.** El navegador compara el sitio con listas de reputación y advierte o bloquea.
3. **Mitiga.** El acceso a páginas de phishing/malware ya reportadas.
4. **Limitaciones.** Depende de que el sitio ya esté catalogado; latencia frente a campañas nuevas.
5. **Implementación.** Mantener navegadores actualizados, activar la navegación segura por política y no permitir desactivarla.

## 8. Formación de usuarios

1. **Qué es.** Programas de concientización y simulaciones controladas (como este laboratorio).
2. **Cómo funciona.** Enseña a reconocer señales y practica el reflejo de verificar; mide la respuesta de forma anónima.
3. **Mitiga.** El factor humano, que es el eslabón que explota la ingeniería social.
4. **Limitaciones.** El efecto decae con el tiempo; una mala ejecución puede generar culpa en vez de aprendizaje.
5. **Implementación.** Formación periódica, simulaciones **éticas y anónimas**, refuerzo positivo (premiar el reporte) y métricas de mejora.

## 9. Políticas de seguridad

1. **Qué es.** Normas formales: gestión de contraseñas/MFA, clasificación de datos, uso aceptable, canal de reporte.
2. **Cómo funciona.** Define responsabilidades y procedimientos claros ante solicitudes sensibles.
3. **Mitiga.** Decisiones improvisadas; por ejemplo, la regla "nunca compartir credenciales por mensaje" neutraliza muchos pretextos.
4. **Limitaciones.** Una política que no se comunica ni se audita no se cumple.
5. **Implementación.** Publicar políticas claras, verificación por segundo canal para peticiones sensibles y auditorías periódicas.

## 10. Gestión de incidentes

1. **Qué es.** Proceso para detectar, contener, erradicar y recuperarse de un incidente de phishing.
2. **Cómo funciona.** Canal de reporte → triage → contención (reset de credenciales, cierre de sesiones) → análisis → lecciones aprendidas.
3. **Mitiga.** El **impacto** de un ataque exitoso, reduciendo el tiempo de exposición.
4. **Limitaciones.** Requiere preparación previa, roles definidos y práctica (simulacros).
5. **Implementación.** Plan de respuesta documentado, botón/buzón de reporte fácil, playbooks y simulacros regulares.

---

## Estrategia de defensa multicapa

Ninguna medida es suficiente por sí sola; se combinan en capas que se refuerzan (*defense in depth*):

```mermaid
flowchart TD
    A["Capa 1 · Correo<br/>SPF + DKIM + DMARC"] --> B["Capa 2 · Red<br/>DNS Filtering"]
    B --> C["Capa 3 · Navegador<br/>Safe Browsing + actualizaciones"]
    C --> D["Capa 4 · Identidad<br/>MFA + Passkeys"]
    D --> E["Capa 5 · Persona<br/>Formación + políticas"]
    E --> F["Capa 6 · Respuesta<br/>Gestión de incidentes"]
```

- **Si falla el filtrado de correo**, el filtrado DNS o el navegador pueden bloquear el sitio.
- **Si el usuario llega a la página falsa**, las passkeys/MFA impiden el acceso con las credenciales robadas.
- **Si el ataque progresa**, la formación hace que el usuario lo reporte y la gestión de incidentes limita el daño.

Cada capa reduce la probabilidad o el impacto; juntas convierten un único punto de fallo (la persona) en una cadena con múltiples oportunidades de detención.
