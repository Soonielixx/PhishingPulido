# Manual técnico de detección de phishing

**Proyecto:** Connectly – Phishing Awareness Lab
**Dirigido a:** participantes del laboratorio y personal que quiera aprender a analizar páginas y mensajes sospechosos.

> Todos los ejemplos usan dominios reservados (`.example`, `.test`) y son ficticios.

---

## 1. Cómo analizar una URL

Una URL se lee **de izquierda a derecha** por partes, pero el dato decisivo —el **dominio registrable**— se identifica mirando lo que está **justo antes de la primera barra `/`** y, dentro de eso, las **dos últimas etiquetas** separadas por puntos.

```
 https://  connectly.example  .  account-check.xyz  /login?ref=mail
 └─esquema┘ └────subdominios───┘   └──dominio real──┘ └──ruta/consulta──┘
```

- **Esquema**: `https://` (cifrado) frente a `http://` (sin cifrar).
- **Dominio registrable**: en el ejemplo es `account-check.xyz`, **no** `connectly`. Todo lo que está a la izquierda (`connectly.example.`) es un subdominio que el atacante controla y usa como disfraz.
- **Ruta y parámetros**: pueden contener palabras tranquilizadoras ("login", "secure") que **no** cambian quién es el dueño del dominio.

**Regla práctica:** localiza la primera `/` tras el esquema; el dominio real son las dos etiquetas finales anteriores a esa `/`.

## 2. Cómo identificar dominios fraudulentos

| Técnica del atacante | Ejemplo ficticio | Cómo detectarla |
|---|---|---|
| **Subdominio engañoso** | `connectly.example.login-secure.xyz` | El dominio real es `login-secure.xyz` |
| **Typosquatting** | `connectlly.example`, `c0nnectly.example` | Letras repetidas o un `0` por una `o` |
| **Homoglifos** | `connectIy.example` (I mayúscula ≈ l) | Caracteres que se parecen visualmente |
| **Palabras añadidas** | `connectly-soporte.example` | Añadir guiones/palabras crea otro dominio |
| **TLD distinto** | `connectly.example` real vs `connectly.top` falso | La extensión forma parte de la identidad |
| **Dirección IP** | `http://203.0.113.45/connectly` | Un servicio legítimo usa un nombre, no una IP |

## 3. Cómo comprobar certificados TLS

El **candado** del navegador indica que la conexión está **cifrada** (HTTPS), pero **no** que el sitio sea legítimo: cualquiera puede obtener un certificado gratuito para un dominio de phishing.

Qué sí aporta valor:

1. **Coincidencia del dominio.** Pulsa el candado → *"La conexión es segura"* → *"El certificado es válido"*. Verifica que el campo **"Emitido para" (CN/SAN)** coincide **exactamente** con el dominio que esperas.
2. **Vigencia.** Un certificado caducado o aún no válido es señal de alarma.
3. **Tipo.** Los certificados de validación de dominio (DV) solo prueban control del dominio; no verifican la organización.

**Conclusión:** "candado = cifrado", no "candado = confiable". El análisis del dominio (secciones 1–2) es más importante que el candado.

## 4. Cómo identificar errores de redacción

Las páginas y mensajes de phishing suelen contener:

- Faltas de ortografía o gramática ("su cuenta sera suspendida").
- Traducciones automáticas torpes o mezcla de idiomas.
- Saludos genéricos ("Estimado usuario") en vez de tu nombre.
- Formato inconsistente, logotipos pixelados o colores ligeramente distintos.
- Tono alarmista o excesivamente formal.

> Precaución: la ausencia de errores **no** garantiza legitimidad. Los ataques dirigidos (spear phishing) cuidan mucho la redacción.

## 5. Cómo detectar enlaces sospechosos

- **Ver el destino real.** En escritorio, pasa el cursor por encima del enlace y mira la barra de estado; en móvil, mantén pulsado para previsualizar la URL.
- **Desconfía de los acortadores** (`bit.ly`, etc.): ocultan el destino. Si debes abrirlo, usa un expansor de confianza o evítalo.
- **Texto ≠ destino.** El texto visible puede decir `connectly.example` mientras el `href` apunta a otro sitio.
- **Caracteres sospechosos** en la URL: `@` (todo lo anterior se ignora), `%` (codificación que oculta caracteres), muchos subdominios.

Ejemplo ficticio de engaño texto/destino:

```
Texto visible:  https://connectly.example/seguridad
Destino real:   http://connectly.example.verify-xyz.test/@login
```

## 6. Cómo reconocer mensajes con urgencia artificial

Señales de que la urgencia es una táctica de manipulación:

- Plazos de **horas** ("en las próximas 2 horas").
- Amenazas de bloqueo, multa o pérdida de acceso.
- Prohibición implícita de consultar ("confidencial", "no lo compartas").
- Peticiones fuera de lo normal (que envíes una contraseña o un código).

**Respuesta correcta:** no actuar de inmediato; verificar por el canal oficial. (Ver `social_engineering.md`.)

## 7. Cómo identificar formularios sospechosos

- Piden **más** de lo habitual: contraseña **y** código SMS, datos de tarjeta, respuesta a preguntas de seguridad.
- El formulario está en un **dominio distinto** al del servicio.
- El campo de contraseña no funciona con tu **gestor de contraseñas** (no reconoce el sitio y no autocompleta: señal potente).
- La página no tiene opciones reales de recuperación, ayuda o enlaces que funcionen.

> En la simulación de Connectly, los campos son de **solo lectura**: enseñan la mecánica sin capturar nada.

## 8. Cómo verificar la legitimidad de un sitio

Lista de comprobación antes de introducir credenciales:

1. **¿Cómo llegué aquí?** Si fue por un enlace de un mensaje, sospecha. Entra tú escribiendo la dirección o desde un marcador.
2. **¿El dominio es exactamente el oficial?** (Secciones 1–2.)
3. **¿HTTPS y certificado coinciden con el dominio?** (Sección 3.)
4. **¿Mi gestor de contraseñas reconoce el sitio?**
5. **¿Hay urgencia o amenazas?** (Señal de alerta.)
6. **¿Pide datos de más?** (Señal de alerta.)
7. **En caso de duda**, abre la **app oficial** o contacta al servicio por un canal conocido.

## 9. Las pistas de la simulación de Connectly

La propia simulación incluye, a propósito, señales que los participantes deben aprender a ver:

| # | Pista en la simulación | Qué enseña |
|---|---|---|
| 1 | La barra muestra `127.0.0.1`, no el dominio del servicio | Analizar el dominio |
| 2 | Se llega por un enlace, no escribiéndolo | No fiarse de enlaces recibidos |
| 3 | `http://` sin cifrar | Comprobar el esquema |
| 4 | Enlaces de pie de página que no llevan a nada | Señal de copia rápida |
| 5 | El gestor de contraseñas no autocompleta | Detector de dominio incorrecto |
| 6 | Aviso de laboratorio visible | Una página real de phishing nunca avisa |
