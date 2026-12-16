# Manual de configuración del laboratorio aislado (VirtualBox)

**Proyecto:** Connectly – Phishing Awareness Lab

Este manual describe cómo montar un laboratorio **completamente aislado de Internet** con dos máquinas virtuales (VM) en VirtualBox. El objetivo ético es que ninguna parte del ejercicio pueda alcanzar sistemas externos.

> **Alternativa mínima.** Como el servidor Express solo escucha en `127.0.0.1`, la forma más simple de demostración es ejecutar servidor y navegador en **una sola máquina**. Las dos VMs se usan cuando se quiere separar los roles "servidor" y "cliente" manteniendo el aislamiento.

---

## 1. Topología

```mermaid
flowchart LR
    subgraph Host["Equipo anfitrión"]
        subgraph LAN["Red interna VirtualBox: 'connectly-lab'"]
            VM1["VM1 · Servidor Connectly<br/>Linux · 192.168.56.10"]
            VM2["VM2 · Cliente de pruebas<br/>Linux/Windows · 192.168.56.20"]
        end
    end
    VM1 <--> VM2
    LAN x--x NET(("Internet")):::b
    classDef b stroke:#dc2626,stroke-dasharray:4 4,color:#dc2626;
```

| VM | Rol | Sistema | IP estática | Software |
|---|---|---|---|---|
| VM1 | Servidor | Linux (Mint/Ubuntu) | `192.168.56.10` | Node.js, Express, SQLite, Connectly |
| VM2 | Cliente | Linux o Windows | `192.168.56.20` | Navegador web |

## 2. Principios de aislamiento

- **Red interna** de VirtualBox (`Internal Network`), **no** "Adaptador puente" ni "NAT".
- **Sin** reenvío de puertos hacia el anfitrión.
- Direcciones IP privadas **estáticas** (rango `192.168.56.0/24`).
- Comunicación limitada a las dos VMs del laboratorio.
- Ninguna VM tiene ruta por defecto hacia Internet ni servidores DNS públicos.

## 3. Configuración de los adaptadores de red

Para **cada** VM, con la máquina apagada:

1. VirtualBox → seleccionar la VM → **Configuración → Red**.
2. **Adaptador 1**: marcar *Habilitar adaptador de red*.
3. *Conectado a*: **Red interna**.
4. *Nombre*: escribir exactamente `connectly-lab` en ambas VMs (así quedan en el mismo segmento).
5. *Avanzadas → Modo promiscuo*: **Denegar**.
6. Asegurarse de que **no** existe un segundo adaptador en modo NAT o puente.

Por línea de comandos (equivalente):

```bash
VBoxManage modifyvm "Connectly-Server" --nic1 intnet --intnet1 "connectly-lab" --cableconnected1 on
VBoxManage modifyvm "Connectly-Client" --nic1 intnet --intnet1 "connectly-lab" --cableconnected1 on
```

## 4. Direccionamiento estático

### VM1 – Servidor (Linux, con `nmcli`)

```bash
# Ajusta el nombre de la interfaz (ip link) si no es enp0s3
sudo nmcli con mod "Wired connection 1" ipv4.addresses 192.168.56.10/24
sudo nmcli con mod "Wired connection 1" ipv4.method manual
sudo nmcli con mod "Wired connection 1" ipv4.gateway ""
sudo nmcli con mod "Wired connection 1" ipv4.dns ""
sudo nmcli con up "Wired connection 1"
```

### VM2 – Cliente (Linux)

Igual que arriba, pero con la dirección `192.168.56.20/24`.

### VM2 – Cliente (Windows, PowerShell como administrador)

```powershell
New-NetIPAddress -InterfaceAlias "Ethernet" -IPAddress 192.168.56.20 -PrefixLength 24
# Sin puerta de enlace y sin DNS, para no tener salida a Internet
```

> Nota: se omite deliberadamente la puerta de enlace predeterminada y los DNS, de modo que no exista ruta hacia el exterior.

## 5. Arranque del servidor Connectly (VM1)

Por defecto el servidor escucha en `127.0.0.1` (solo la propia VM1). Para que **VM2** pueda alcanzarlo **dentro de la red interna**, arranca el servidor enlazado a la IP del laboratorio con una variable de entorno de laboratorio (ver nota de seguridad):

```bash
cd ~/Connectly/backend
npm install
# Opción A (demostración en una sola máquina): servidor y navegador en VM1
npm start   # http://127.0.0.1:3000

# Opción B (dos VMs): exponer SOLO dentro de la red interna aislada
CONNECTLY_HOST=192.168.56.10 npm start
```

> **Nota de seguridad.** El código de producción fija el host a `127.0.0.1` y **no** lee `CONNECTLY_HOST`. Enlazar a `192.168.56.10` es un ajuste **exclusivo del laboratorio aislado**, justificado porque la red interna no tiene salida a Internet. Si se adopta, debe documentarse y revertirse al terminar. Mientras no se modifique el código, usa la Opción A o ejecuta el navegador en la propia VM1.

## 6. Comprobación de conectividad (entre VMs)

Desde **VM2**:

```bash
ping -c 4 192.168.56.10          # Debe responder
curl http://192.168.56.10:3000/api/health   # Debe devolver {"status":"ok",...} (solo con la Opción B)
```

Desde **VM1**:

```bash
ping -c 4 192.168.56.20          # Debe responder
```

## 7. Comprobación de AUSENCIA de conexión externa

En **ambas** VMs, estas pruebas deben **fallar** (confirmando el aislamiento):

```bash
ping -c 2 8.8.8.8                # 100% packet loss esperado
ping -c 2 google.com            # "Name or service not known" esperado
curl -m 5 https://example.com   # Debe agotar el tiempo o fallar la resolución
ip route                        # No debe aparecer "default via ..."
```

Lista de verificación del aislamiento:

- [ ] No hay ruta por defecto (`ip route` sin `default`).
- [ ] No hay DNS configurado (`/etc/resolv.conf` vacío o sin servidores públicos).
- [ ] `ping 8.8.8.8` falla.
- [ ] Las dos VMs se ven entre sí.
- [ ] El adaptador está en **Red interna**, no en NAT ni puente.

## 8. Apagado y restauración del laboratorio

**Snapshots (recomendado).** Antes de la primera práctica, crear una instantánea limpia de cada VM:

```bash
VBoxManage snapshot "Connectly-Server" take "estado-limpio"
VBoxManage snapshot "Connectly-Client" take "estado-limpio"
```

**Apagado ordenado:**

```bash
# Dentro de la VM
sudo poweroff
# O desde el anfitrión
VBoxManage controlvm "Connectly-Server" acpipowerbutton
```

**Restaurar al estado limpio** tras cada sesión (elimina los eventos y deja el laboratorio reproducible):

```bash
VBoxManage snapshot "Connectly-Server" restore "estado-limpio"
VBoxManage snapshot "Connectly-Client" restore "estado-limpio"
```

Para vaciar solo los datos sin restaurar la VM:

```bash
cd ~/Connectly/backend && npm run db:reset -- --yes
```

## 9. Buenas prácticas éticas del laboratorio

- No ejecutar la simulación contra sistemas, dominios o personas ajenas al laboratorio.
- No usar credenciales reales en ningún campo, ni siquiera de prueba.
- Informar a los participantes de que se trata de un ejercicio educativo y anónimo.
- Restaurar la instantánea limpia al finalizar.
