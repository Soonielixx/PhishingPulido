# Investigación de ingeniería social

**Proyecto:** Connectly – Phishing Awareness Lab

La ingeniería social es la manipulación de personas para que realicen acciones o revelen información. En el phishing, el atacante no vulnera un sistema técnico: **explota la toma de decisiones humana**. A continuación se analizan seis disparadores psicológicos. Para cada uno se describe su funcionamiento psicológico, su uso en el phishing, un ejemplo **ficticio**, la vulnerabilidad humana que explota y una medida preventiva.

> Todos los ejemplos son inventados para el laboratorio. Los dominios usan los TLD reservados `.example` / `.test` (RFC 2606), que nunca corresponden a sitios reales.

---

## 1. Urgencia

- **Funcionamiento psicológico.** Ante una fecha límite, el cerebro recurre al pensamiento rápido e intuitivo (sistema 1) en vez del analítico (sistema 2). La presión temporal reduce la capacidad de evaluar riesgos y aumenta las decisiones impulsivas.
- **Uso en phishing.** Mensajes que exigen "actuar en las próximas horas" para evitar un bloqueo, una multa o la pérdida de acceso. El plazo impide consultar con un tercero.
- **Ejemplo ficticio.** *"Tu cuenta de Connectly será suspendida en 2 horas por actividad inusual. Verifica aquí: connectly-verify.example/s/8XkQ"*.
- **Vulnerabilidad humana.** Sesgo de acción: preferimos "hacer algo ya" antes que detenernos a pensar.
- **Medida preventiva.** Establecer la regla personal de **nunca actuar en caliente**: ante una urgencia, cerrar el mensaje y entrar al servicio por el camino habitual (app oficial o marcador).

## 2. Miedo

- **Funcionamiento psicológico.** La amenaza activa la respuesta de "lucha o huida"; la amígdala toma el control y la corteza prefrontal (razonamiento) pierde protagonismo. El miedo estrecha la atención hacia la "solución" que ofrece el atacante.
- **Uso en phishing.** Avisos de seguridad falsos: "detectamos un acceso desde otro país", "tu dispositivo está infectado". El miedo empuja a "arreglarlo" pulsando el enlace.
- **Ejemplo ficticio.** *"Alerta de seguridad: alguien inició sesión desde Kazajistán. Si no fuiste tú, protege tu cuenta ahora: security-connectly.example".*
- **Vulnerabilidad humana.** Aversión a la pérdida: tememos perder la cuenta más de lo que valoramos verificar.
- **Medida preventiva.** Verificar las alertas **dentro** de la app oficial (sección de actividad/sesiones), nunca desde el enlace del mensaje.

## 3. Autoridad

- **Funcionamiento psicológico.** Tendemos a obedecer a figuras de autoridad (jefes, soporte técnico, instituciones) sin cuestionarlas. La autoridad percibida sustituye a la verificación.
- **Uso en phishing.** Suplantación de soporte técnico, de un directivo (fraude del CEO) o de una entidad oficial. El tono formal y los logotipos imitados refuerzan la credibilidad.
- **Ejemplo ficticio.** Correo de *"Dirección de TI – Connectly"* pidiendo a un empleado que "actualice sus credenciales en el nuevo portal antes del cierre administrativo".
- **Vulnerabilidad humana.** Obediencia a la jerarquía y presión social por cumplir.
- **Medida preventiva.** **Verificación por un segundo canal**: confirmar cualquier petición sensible por teléfono o en persona con la persona o el área que supuestamente la envía.

## 4. Curiosidad

- **Funcionamiento psicológico.** La curiosidad genera una "brecha de información" que el cerebro busca cerrar; la recompensa anticipada (dopamina) impulsa a hacer clic.
- **Uso en phishing.** Ganchos como "mira quién visitó tu perfil", "¿eres tú en esta foto?" o paquetes/mensajes inesperados que invitan a abrir un enlace.
- **Ejemplo ficticio.** Mensaje directo: *"😱 No vas a creer lo que publicaron de ti… míralo aquí: connectly-fotos.example/ver".*
- **Vulnerabilidad humana.** Necesidad de cerrar la incertidumbre; impulsividad.
- **Medida preventiva.** Desconfiar de todo enlace que apele a la curiosidad y **comprobar el destino real** antes de abrirlo (pasar el cursor por encima en escritorio, mantener pulsado en móvil).

## 5. Confianza

- **Funcionamiento psicológico.** Confiamos por defecto en remitentes conocidos (familia, amigos, colegas). La prueba social y la familiaridad bajan la guardia.
- **Uso en phishing.** Cuentas comprometidas que envían el ataque a los contactos de la víctima, o suplantación de marcas de confianza. El mensaje "viene de alguien que conozco".
- **Ejemplo ficticio.** Un amigo (cuya cuenta fue robada) escribe: *"Oye, ayúdame votando en este concurso, solo inicia sesión con tu cuenta: concurso-connectly.example".*
- **Vulnerabilidad humana.** Sesgo de familiaridad: asociamos "conocido" con "seguro".
- **Medida preventiva.** Ante una petición inusual de un contacto, **confirmar por otro medio** ("¿me mandaste esto?") antes de actuar; los servicios reales no piden iniciar sesión fuera de su dominio.

## 6. Escasez

- **Funcionamiento psicológico.** Lo escaso se percibe como más valioso (principio de escasez de Cialdini). La posibilidad de "perderse" algo (FOMO) genera prisa.
- **Uso en phishing.** Ofertas limitadas, "solo para los primeros 100", regalos o verificaciones gratis por tiempo limitado que exigen iniciar sesión.
- **Ejemplo ficticio.** *"Solo hoy: consigue la insignia de verificado gratis. Quedan 37 plazas. Actívala: connectly-premium.example".*
- **Vulnerabilidad humana.** FOMO (miedo a quedarse fuera) y sobrevaloración de lo exclusivo.
- **Medida preventiva.** Asumir que **las ofertas con cuenta regresiva son una táctica de presión**; verificar promociones solo en los canales oficiales de la marca.

---

## Tabla resumen

| Disparador | Vulnerabilidad | Señal de alerta típica | Prevención clave |
|---|---|---|---|
| Urgencia | Sesgo de acción | Plazo de horas | No actuar en caliente |
| Miedo | Aversión a la pérdida | Alerta de seguridad alarmante | Verificar dentro de la app |
| Autoridad | Obediencia jerárquica | "Soporte/Dirección" exige datos | Confirmar por segundo canal |
| Curiosidad | Cierre de incertidumbre | "¿Eres tú en esta foto?" | Comprobar el enlace real |
| Confianza | Sesgo de familiaridad | Mensaje raro de un contacto | Confirmar con la persona |
| Escasez | FOMO | "Solo hoy / quedan X plazas" | Verificar en canal oficial |

## Conclusión

El denominador común de los seis disparadores es que **buscan que la víctima decida rápido y sin verificar**. Por eso la contramedida transversal más eficaz es un hábito simple: **detenerse, dudar y verificar por un canal independiente** antes de introducir credenciales o datos sensibles. La simulación de Connectly entrena precisamente ese reflejo.
