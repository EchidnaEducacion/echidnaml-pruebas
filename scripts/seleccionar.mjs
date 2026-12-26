// Elige las versiones que se publican y las guarda en seleccion.json.
import { appendFile, writeFile } from 'node:fs/promises';
import { quePidenProbar } from './descripcion.mjs';
import { REPOSITORIO, github } from './github.mjs';

const ETIQUETA = 'probar';
// Cada versión ocupa unos 150 MB y GitHub Pages admite 1 GB.
export const MAXIMO = 6;

/** La etiqueta de versión más alta. Una preliminar (v1.7.0-beta) va antes que su versión final. */
export function ultimaVersion(etiquetas) {
    const versiones = etiquetas
        .map(nombre => ({ nombre, partes: /^v(\d+)\.(\d+)\.(\d+)(-.+)?$/.exec(nombre) }))
        .filter(({ partes }) => partes)
        .map(({ nombre, partes }) => ({ nombre, orden: [+partes[1], +partes[2], +partes[3], partes[4] ? 0 : 1], sufijo: partes[4] ?? '' }));
    versiones.sort((a, b) => {
        const distinta = a.orden.findIndex((valor, i) => valor !== b.orden[i]);
        return distinta < 0 ? b.sufijo.localeCompare(a.sufijo, 'en', { numeric: true }) : b.orden[distinta] - a.orden[distinta];
    });
    return versiones[0]?.nombre;
}

/** Lo que hay en main sin publicar, o null si ninguna PR explica qué probar. */
export function proximaVersion(cerradas, publicada, main) {
    const pruebas = cerradas
        .filter(pr => pr.merged_at && pr.merged_at > publicada.fecha && pr.merge_commit_sha !== publicada.sha)
        .sort((a, b) => b.merged_at.localeCompare(a.merged_at))
        .map(pr => ({ titulo: pr.title, texto: quePidenProbar(pr.body) }))
        .filter(({ texto }) => texto);
    if (!pruebas.length) return null;
    return {
        clave: 'main',
        etiqueta: 'Próxima versión',
        titulo: 'Próxima versión',
        sha: main.sha,
        revision: main.sha.slice(0, 7),
        fecha: main.fecha,
        pruebas
    };
}

export function seleccionar(abiertas, proxima = null) {
    const marcadas = abiertas
        // Las ramas de forks no se publican: comparten dominio con echidna.es.
        .filter(pr => pr.head.repo?.full_name === REPOSITORIO && pr.labels.some(({ name }) => name === ETIQUETA))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .map(pr => {
            const texto = quePidenProbar(pr.body);
            return {
                clave: `pr-${pr.number}`,
                etiqueta: `PR ${pr.number}`,
                titulo: pr.title,
                sha: pr.head.sha,
                revision: pr.head.sha.slice(0, 7),
                pruebas: texto ? [{ texto }] : []
            };
        });
    const huecos = proxima ? MAXIMO - 1 : MAXIMO;
    return {
        versiones: [...(proxima ? [proxima] : []), ...marcadas.slice(0, huecos)],
        omitidas: marcadas.slice(huecos)
    };
}

const consultar = async ruta => (await github(`/repos/${REPOSITORIO}${ruta}`)).json();

async function commit(referencia) {
    const { sha, commit: { committer } } = await consultar(`/commits/${referencia}`);
    return { sha, fecha: committer.date };
}

async function listar(filtro, seguir = () => true) {
    const prs = [];
    for (let pagina = 1; ; pagina++) {
        const lote = await consultar(`/pulls?${filtro}&per_page=100&page=${pagina}`);
        prs.push(...lote);
        if (lote.length < 100 || !seguir(lote)) return prs;
    }
}

if (import.meta.main) {
    const etiquetas = await consultar('/git/matching-refs/tags/v');
    const version = ultimaVersion(etiquetas.map(({ ref }) => ref.replace('refs/tags/', '')));
    if (!version) throw new Error('No hay ninguna versión publicada');
    const publicada = await commit(version);
    const cerradas = await listar('state=closed&base=main&sort=updated&direction=desc',
        lote => lote.at(-1).updated_at > publicada.fecha);
    const seleccion = seleccionar(await listar('state=open'), proximaVersion(cerradas, publicada, await commit('main')));
    for (const elegida of seleccion.versiones) elegida.fecha ??= (await commit(elegida.sha)).fecha;
    await writeFile('seleccion.json', JSON.stringify(seleccion, null, 2));
    const matriz = seleccion.versiones.map(({ clave, etiqueta, sha, revision }) => ({ clave, etiqueta, sha, revision }));
    await appendFile(process.env.GITHUB_OUTPUT, `versiones=${JSON.stringify(matriz)}\n`);
    console.log(`Última versión publicada: ${version}`);
    console.log(matriz.map(({ etiqueta, revision }) => `${etiqueta} (${revision})`).join('\n') || 'No hay nada que probar');
}
