# Herramientas de La Oficina (en tu compu)

Dos cosas, con la misma instalación:

- **Notas de Obsidian** (`npm run notas`): copia las notas de tu vault a la oficina. Cada proyecto aparece con sus casilleros.
- **Agente** (`npm run una-vez` / `npm start`): toma las tareas que en **rigelstudio.com.ar/oficina** asignás a **Agente** y las trabaja con Claude en la carpeta de cada proyecto. Corre en tu compu, no en la web.

## Notas de Obsidian

- Cada proyecto es una carpeta dentro de `Proyectos/` en tu vault, con el **mismo nombre que su oficina** (ej. `Proyectos/Keelwise/`, `Proyectos/Chatbot Campos Labb/`). Mayúsculas, tildes y espacios no importan. También vale el identificador (`Proyectos/campos-labb/`).
- Todo `.md` dentro de esa carpeta, también en subcarpetas, aparece en la ficha de la oficina como un casillero. Tocás uno y la leés ahí mismo, con el botón **Abrir en Obsidian**.
- Lo que está fuera de `Proyectos/` (plantillas, notas personales) **no se sube**. Las carpetas `.obsidian` y los adjuntos tampoco.
- Lo que borrás en el vault se borra en la oficina. Tus archivos solo se leen, nunca se modifican.
- `npm run notas` sincroniza una vez; `npm run notas:mirar` queda sincronizando cada 2 minutos.
- Para el sincronizador alcanza con `OFICINA_AGENT_KEY` en `.env` y `"vault"` en `config.json` (la API key de Claude es solo para el agente).

## Agente: qué puede y qué no puede hacer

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
3. En esta carpeta (`tools/oficina-agentes`) creá un archivo `.env` (si solo vas a usar las notas, alcanza con la primera línea):
   ```
   OFICINA_AGENT_KEY=la-clave-del-paso-1
   ANTHROPIC_API_KEY=la-key-del-paso-2
   ```
   `.env` y `config.json` no se suben a GitHub (están en `.gitignore`).
4. Copiá `config.ejemplo.json` como `config.json`. En `"vault"` poné la carpeta de tu vault de Obsidian. En `"oficinas"`, la carpeta de código de cada proyecto que el agente puede tocar (solo trabaja en esas):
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

## Usar el agente

- En la oficina, agregá una tarea y elegí **Agente** como responsable. En Datos podés escribir el **rol del agente** de esa oficina (qué sabe hacer, cómo trabaja).
- `npm run una-vez` hace una pasada y termina.
- `npm start` queda corriendo y mira la cola cada 10 minutos (`intervaloMinutos`).
- Mientras trabaja, en la habitación aparece un segundo personaje dorado.
- Para revisar: `git checkout agente/tarea-<número>` en la carpeta del proyecto. Si te sirve, hacés merge vos y marcás la tarea como hecha. Si no, **Volver a la cola** (con la tarea mejor explicada) o la borrás.
