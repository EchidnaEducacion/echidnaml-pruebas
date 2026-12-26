// Une las versiones compiladas con la portada en sitio/.
import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { REPOSITORIO, github } from './github.mjs';

export function quePidenProbar(descripcion) {
    const lineas = descripcion.replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
    const inicio = lineas.findIndex(linea => /^##\s+qu[eé]\s+probar\s*$/i.test(linea));
    if (inicio < 0) return '';
    const resto = lineas.slice(inicio + 1);
    const fin = resto.findIndex(linea => /^#{1,2}\s/.test(linea));
    return resto.slice(0, fin < 0 ? undefined : fin).join('\n').trim();
}

export function escapar(texto) {
    return texto.replace(/[&<>"']/g, caracter => `&#${caracter.charCodeAt(0)};`);
}

export function enlaceProblema({ numero, revision }) {
    const datos = new URLSearchParams({ template: 'prueba.yml', version: `PR ${numero} · ${revision}` });
    return `https://github.com/${REPOSITORIO}/issues/new?${datos}`;
}

function tarjeta(version) {
    const { numero, revision, titulo, fecha, instrucciones, compilada } = version;
    const cuando = new Intl.DateTimeFormat('es', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Europe/Madrid' })
        .format(new Date(fecha));
    return `
    <article id="pr-${numero}">
      <h2>${escapar(titulo)}</h2>
      <p class="datos">PR ${numero} · ${revision} · ${cuando}</p>
      <h3>Qué probar</h3>
      ${instrucciones || '<p>Todavía no hay instrucciones para esta versión.</p>'}
      <p class="acciones">
        ${compilada
            ? `<a class="abrir" href="./pr-${numero}/${revision}/" target="_blank" rel="noopener">Abrir</a>
        <a class="problema" href="${escapar(enlaceProblema(version))}" target="_blank" rel="noopener">Contar un problema</a>`
            : '<strong>Esta versión no se ha podido preparar. Estamos en ello.</strong>'}
      </p>
    </article>`;
}

// Se ejecuta en el navegador de quien prueba.
async function mantener(publicacion, rutas) {
    // El navegador puede guardar la portada unos minutos: comprobar si hay otra más nueva.
    try {
        const ultima = (await (await fetch('./publicacion.txt', { cache: 'no-store' })).text()).trim();
        if (ultima && ultima !== publicacion && sessionStorage.getItem('publicacion') !== ultima) {
            sessionStorage.setItem('publicacion', ultima);
            await fetch(location.href, { cache: 'reload' });
            location.reload();
            return;
        }
    } catch (error) {
        console.error(error);
        return;
    }
    // Borrar lo que guardaron las versiones que ya no están. Nunca lo de la web oficial.
    const base = new URL('./', location.href);
    const vigentes = rutas.map(ruta => new URL(ruta, base).pathname);
    const retirada = ruta => ruta.startsWith(`${base.pathname}pr-`) && !vigentes.some(vigente => ruta.startsWith(vigente));
    for (const registro of await navigator.serviceWorker?.getRegistrations() ?? []) {
        if (retirada(new URL(registro.scope).pathname)) await registro.unregister();
    }
    for (const nombre of await caches.keys()) {
        const [aplicacion, ruta = ''] = nombre.split(':');
        if (aplicacion === 'echidnaml' && retirada(ruta)) await caches.delete(nombre);
    }
}

export function portada({ versiones, omitidas }, publicacion) {
    const rutas = versiones.filter(({ compilada }) => compilada).map(({ numero, revision }) => `pr-${numero}/${revision}/`);
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex">
  <title>Pruebas de EchidnaML Web</title>
  <style>
    :root { color-scheme: light; }
    body { margin: 0; background: #f3f5f6; color: #263238; font: 17px/1.55 system-ui, sans-serif; }
    header { background: #354650; color: #fff; }
    header > div, main { max-width: 44rem; margin: 0 auto; padding: 1.5rem 1.25rem; }
    h1 { margin: 0 0 .25rem; font-size: 1.7rem; }
    header p { margin: 0; }
    article, .aviso { background: #fff; border-radius: 10px; padding: 1.25rem 1.5rem; margin-bottom: 1.25rem; overflow-wrap: anywhere; }
    .aviso { background: #fff6dc; }
    .aviso ul { margin: .5rem 0 0; padding-left: 1.25rem; }
    h2 { margin: 0; font-size: 1.3rem; line-height: 1.3; }
    h3 { margin: 1rem 0 .25rem; font-size: 1rem; }
    .datos { margin: .25rem 0 0; color: #5b6b74; font-size: .9rem; }
    .acciones { display: flex; flex-wrap: wrap; gap: .75rem; margin: 1.25rem 0 0; }
    .acciones a { padding: .6rem 1.4rem; border: 2px solid #1f6f4a; border-radius: 99px; text-decoration: none; font-weight: 600; color: #1f6f4a; }
    .acciones a.abrir { background: #1f6f4a; color: #fff; }
    a:focus-visible { outline: 3px solid #f0a500; outline-offset: 2px; }
    img { max-width: 100%; height: auto; }
  </style>
</head>
<body>
  <header><div>
    <h1>Pruebas de EchidnaML Web</h1>
    <p>Versiones sin terminar, para probarlas antes de publicarlas.</p>
  </div></header>
  <main>
    <div class="aviso">
      <strong>Antes de empezar</strong>
      <ul>
        <li>Usa Chrome o Chromium en un ordenador o en un Chromebook.</li>
        <li>Entra siempre desde esta página: si dejas una versión abierta, no verás los cambios nuevos.</li>
        <li>Abre una sola versión cada vez y cierra la oficial: si no, se pueden mezclar los modelos.</li>
        <li>Para contar un problema necesitas una cuenta de GitHub.</li>
      </ul>
    </div>${versiones.map(tarjeta).join('')}
    ${versiones.length ? '' : '<article><h2>Ahora mismo no hay nada que probar</h2><p>Vuelve cuando te avisemos. ¡Gracias!</p></article>'}
    ${omitidas.length ? `<p>No caben más versiones a la vez. En espera: ${omitidas.map(({ numero, titulo }) => `${escapar(titulo)} (PR ${numero})`).join(', ')}.</p>` : ''}
    <p>¿Buscas la versión terminada? Está en <a href="https://echidna.es/echidnaml/">echidna.es/echidnaml</a>.</p>
  </main>
  <script>(${mantener})(${JSON.stringify(publicacion)}, ${JSON.stringify(rutas)});</script>
</body>
</html>
`;
}

export function redireccion({ numero }) {
    return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="robots" content="noindex">
  <title>PR ${numero}</title>
  <script>
    fetch('./revision.txt', { cache: 'no-store' })
      .then(respuesta => respuesta.text())
      .then(revision => location.replace('./' + revision.trim() + '/'))
      .catch(() => location.replace('../'));
  </script>
</head>
<body><p><a href="../">Pruebas de EchidnaML Web</a></p></body>
</html>
`;
}

if (import.meta.main) {
    const seleccion = JSON.parse(await readFile('seleccion.json', 'utf8'));
    await rm('sitio', { recursive: true, force: true });
    await mkdir('sitio');
    for (const version of seleccion.versiones) {
        const texto = quePidenProbar(version.descripcion);
        // GitHub devuelve el HTML ya limpio.
        version.instrucciones = texto && await (await github('/markdown', {
            method: 'POST',
            body: JSON.stringify({ text: texto, mode: 'gfm', context: REPOSITORIO })
        })).text();
        const compilada = `compiladas/pr-${version.numero}`;
        version.compilada = await access(`${compilada}/index.html`).then(() => true, () => false);
        if (!version.compilada) {
            console.log(`::warning::La PR ${version.numero} no se ha podido compilar`);
            continue;
        }
        const destino = `sitio/pr-${version.numero}`;
        await mkdir(destino);
        await rename(compilada, `${destino}/${version.revision}`);
        await writeFile(`${destino}/revision.txt`, version.revision);
        await writeFile(`${destino}/index.html`, redireccion(version));
    }
    const publicacion = process.env.GITHUB_RUN_ID
        ? `${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`
        : String(Date.now());
    await writeFile('sitio/publicacion.txt', publicacion);
    await writeFile('sitio/index.html', portada(seleccion, publicacion));
}
