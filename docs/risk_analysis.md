# Análisis de riesgos

**Proyecto:** Connectly – Phishing Awareness Lab
**Contexto:** Evaluación del riesgo de **ataques de phishing** sobre una organización tipo (la amenaza que el laboratorio enseña a mitigar) y, al final, del riesgo del **propio laboratorio**.

Metodología: nivel de riesgo = **Probabilidad × Impacto**, en una escala de 1 (muy bajo) a 5 (muy alto).

---

## 1. Activos afectados

| Activo | Descripción | Valor |
|---|---|---|
| Credenciales de usuario | Usuario y contraseña de las cuentas | Alto |
| Cuentas y sesiones | Acceso a sistemas internos y correo | Alto |
| Datos personales | Información de empleados y clientes | Alto |
| Información financiera | Transferencias, datos de pago | Muy alto |
| Reputación | Confianza de clientes y socios | Alto |
| Continuidad operativa | Disponibilidad de los servicios | Alto |

## 2. Amenazas

- Phishing por correo (masivo y dirigido/spear phishing).
- Smishing (SMS) y vishing (llamadas).
- Suplantación de identidad de marca o de directivos (fraude del CEO/BEC).
- Páginas de inicio de sesión falsas (como la que simula el laboratorio).
- Robo de códigos MFA en tiempo real (proxy inverso).

## 3. Vulnerabilidades

- **Factor humano**: tendencia a confiar y a actuar bajo presión.
- Ausencia o uso parcial de MFA/passkeys.
- Falta de autenticación de correo (SPF/DKIM/DMARC) o en modo `p=none`.
- Reutilización de contraseñas entre servicios.
- Falta de formación y de un canal de reporte sencillo.
- Dominios parecidos no monitorizados (look-alike).

## 4. Matriz de probabilidad × impacto

Escala de nivel de riesgo:

| | Impacto 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| **Prob. 5** | 5 | 10 | 15 | 20 | 25 |
| **4** | 4 | 8 | 12 | 16 | 20 |
| **3** | 3 | 6 | 9 | 12 | 15 |
| **2** | 2 | 4 | 6 | 8 | 10 |
| **1** | 1 | 2 | 3 | 4 | 5 |

Clasificación: **1–4** bajo · **5–9** medio · **10–14** alto · **15–25** crítico.

## 5. Evaluación de riesgos

| # | Escenario de riesgo | Prob. | Impacto | Nivel | Clasif. |
|---|---|:---:|:---:|:---:|---|
| R1 | Robo de credenciales por página de login falsa | 4 | 5 | **20** | Crítico |
| R2 | Compromiso de correo corporativo (BEC) | 3 | 5 | **15** | Crítico |
| R3 | Robo de código MFA (SMS/fatiga) en tiempo real | 2 | 5 | **10** | Alto |
| R4 | Fuga de datos personales tras cuenta comprometida | 3 | 4 | **12** | Alto |
| R5 | Fraude financiero / transferencia fraudulenta | 2 | 5 | **10** | Alto |
| R6 | Reutilización de contraseña → acceso a otros sistemas | 4 | 3 | **12** | Alto |
| R7 | Daño reputacional por suplantación de marca | 3 | 3 | **9** | Medio |
| R8 | Interrupción operativa por respuesta a incidente | 2 | 3 | **6** | Medio |

## 6. Consecuencias organizacionales

- **Financieras:** fraude directo, costes de respuesta, posibles sanciones regulatorias.
- **Operativas:** interrupción de servicios durante la contención y recuperación.
- **Legales y de cumplimiento:** obligaciones de notificación por brechas de datos personales.
- **Reputacionales:** pérdida de confianza de clientes y socios.
- **Humanas:** estrés del personal afectado; riesgo de cultura de culpa si la gestión es deficiente.

## 7. Medidas de mitigación (riesgo residual)

| # | Mitigación principal (ver `security_measures.md`) | Riesgo residual |
|---|---|:---:|
| R1 | Passkeys/MFA resistente a phishing + formación + DNS filtering | Bajo (4) |
| R2 | DMARC `reject` + MFA + verificación por segundo canal | Medio (6) |
| R3 | Preferir passkeys/TOTP sobre SMS; limitar push (anti-fatiga) | Bajo (4) |
| R4 | Mínimo privilegio + cifrado + detección de accesos anómalos | Medio (6) |
| R5 | Doble aprobación de pagos + verificación fuera de banda | Bajo (4) |
| R6 | Gestor de contraseñas + contraseñas únicas + passkeys | Bajo (4) |
| R7 | Monitoreo de dominios look-alike + DMARC + respuesta rápida | Medio (6) |
| R8 | Plan de respuesta y simulacros (reduce tiempo de contención) | Bajo (4) |

## 8. Mapa de calor del riesgo (antes de mitigar)

```mermaid
quadrantChart
    title Riesgo: probabilidad vs impacto
    x-axis "Impacto bajo" --> "Impacto alto"
    y-axis "Probabilidad baja" --> "Probabilidad alta"
    quadrant-1 "Crítico (atacar ya)"
    quadrant-2 "Vigilar (prob. alta)"
    quadrant-3 "Asumible"
    quadrant-4 "Vigilar (impacto alto)"
    "R1 Login falso": [0.9, 0.8]
    "R2 BEC": [0.9, 0.6]
    "R3 Robo MFA": [0.9, 0.35]
    "R4 Fuga datos": [0.7, 0.6]
    "R5 Fraude": [0.9, 0.35]
    "R6 Reutilización": [0.55, 0.8]
    "R7 Reputación": [0.55, 0.55]
    "R8 Interrupción": [0.5, 0.35]
```

## 9. Análisis de riesgos del propio laboratorio

| Riesgo del laboratorio | Prob. | Impacto | Control implementado |
|---|:---:|:---:|---|
| Captura accidental de credenciales reales | 1 | 4 | Campos `readonly` sin `name`; el JS no lee valores; no hay `<form>` |
| Exposición del laboratorio a la red | 1 | 3 | Servidor solo en `127.0.0.1`; verificación de `Host`; red interna sin Internet |
| Registro de datos personales | 1 | 3 | Esquema sin columnas personales; sin IP ni cookies |
| Uso indebido como herramienta de ataque | 1 | 4 | Identidad ficticia visible; aviso de laboratorio; sin despliegue público |

El riesgo residual del laboratorio es **bajo** gracias al aislamiento y al diseño "privacy by design": no es técnicamente capaz de capturar credenciales ni de alcanzar sistemas externos.
