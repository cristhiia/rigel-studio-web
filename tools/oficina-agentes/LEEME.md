# Agente de La Oficina

Toma las tareas que en **rigelstudio.com.ar/oficina** asignás a **Agente** y las trabaja con Claude en la carpeta de cada proyecto. Corre en tu compu, no en la web.

## Qué puede y qué no puede hacer

- Lee, busca y edita archivos **solo dentro de la carpeta del proyecto** de esa oficina.
- Trabaja siempre en una **rama nueva** (`agente/tarea-<número>`). Tu rama de trabajo no se toca.
- **No corre comandos, no sube nada (sin push), no borra la rama y no entra a internet.**
- Si la carpeta tiene cambios sin guardar, no arranca: te avisa en la oficina.
- Sigue el `CLAUDE.md` y las skills de cada proyecto (por ejemplo `keelwise-polish` en Keelwise).
- Al terminar, la tarea queda **Para revisar** con el resumen, los archivos que cambió y lo que costó.

## Lo que cuesta

El Agent SDK se paga aparte con una **API key de Claude Console** (console.anthropic.com), por uso. No usa tu suscripción de Claude.
Por defecto cada tarea tiene un tope de **US$ 1** (`maxUsdPorTarea` en `config.json`).

Si no querés pagar API, no hace falta el agente: en la ficha de cada tarea está **Copiar prompt para Claude Code**. Lo pegás en Claude Code abierto en la carpeta del proyecto y listo.

## Instalarlo (una vez)

Necesitás Node 18 o más nuevo y git, y este repo (`rigel-studio-web`) clonado en tu compu.

1. **Clave de la oficina.** En una terminal:
   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
   ```
   Copiá lo que sale. En Vercel → proyecto `rigel-studio-web-b58j` → Settings → Environment Variables, creá `OFICINA_AGENT_KEY` (tipo Sensitive, Production) con ese valor, y volvé a desplegar.
2. **API key de Claude.** En console.anthropic.com → API Keys, creá una.
3. En esta carpeta (`tools/oficina-agentes`) creá un archivo `.env`:
   ```
   OFICINA_AGENT_KEY=la-clave-del-paso-1
   ANTHROPIC_API_KEY=la-key-del-paso-2
   ```
   `.env` y `config.json` no se suben a GitHub (están en `.gitignore`).
4. Copiá `config.ejemplo.json` como `config.json` y poné la carpeta de cada proyecto que el agente puede tocar. Solo trabaja en las oficinas que estén ahí:
   ```json
   "oficinas": {
     "keelwise": "C:/Users/Usuario/proyectos/keelwise",
     "panel": "C:/Users/Usuario/proyectos/rigel-studio-web"
   }
   ```
   La clave de la izquierda es el identificador de la oficina (el que aparece en el link: `/oficina#keelwise`).
5. Instalá y probá:
   ```
   npm install
   npm run probar
   ```
   `probar` revisa las carpetas y la conexión, y muestra la cola, **sin tocar nada**.

## Usarlo

- En la oficina, agregá una tarea y elegí **Agente** como responsable. En Datos podés escribir el **rol del agente** de esa oficina (qué sabe hacer, cómo trabaja).
- `npm run una-vez` hace una pasada y termina.
- `npm start` queda corriendo y mira la cola cada 10 minutos (`intervaloMinutos`).
- Mientras trabaja, en la habitación aparece un segundo personaje dorado.
- Para revisar: `git checkout agente/tarea-<número>` en la carpeta del proyecto. Si te sirve, hacés merge vos y marcás la tarea como hecha. Si no, **Volver a la cola** (con la tarea mejor explicada) o la borrás.
