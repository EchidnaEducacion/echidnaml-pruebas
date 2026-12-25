// Elige las PR que se publican y las guarda en seleccion.json.
import { appendFile, writeFile } from 'node:fs/promises';
import { REPOSITORIO, github } from './github.mjs';

const ETIQUETA = 'probar';
// Cada versión ocupa unos 150 MB y GitHub Pages admite 1 GB.
export const MAXIMO = 6;

export function seleccionar(prs) {
    const marcadas = prs
        // Las ramas de forks no se publican: comparten dominio con echidna.es.
        .filter(pr => pr.head.repo?.full_name === REPOSITORIO && pr.labels.some(({ name }) => name === ETIQUETA))
        .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
        .map(pr => ({
            numero: pr.number,
            sha: pr.head.sha,
            revision: pr.head.sha.slice(0, 7),
            titulo: pr.title,
            descripcion: pr.body ?? ''
        }));
    return { versiones: marcadas.slice(0, MAXIMO), omitidas: marcadas.slice(MAXIMO) };
}

if (import.meta.main) {
    const prs = [];
    for (let pagina = 1; ; pagina++) {
        const respuesta = await github(`/repos/${REPOSITORIO}/pulls?state=open&per_page=100&page=${pagina}`);
        const lote = await respuesta.json();
        prs.push(...lote);
        if (lote.length < 100) break;
    }
    const seleccion = seleccionar(prs);
    for (const version of seleccion.versiones) {
        const commit = await (await github(`/repos/${REPOSITORIO}/commits/${version.sha}`)).json();
        version.fecha = commit.commit.committer.date;
    }
    await writeFile('seleccion.json', JSON.stringify(seleccion, null, 2));
    const matriz = seleccion.versiones.map(({ numero, sha, revision }) => ({ numero, sha, revision }));
    await appendFile(process.env.GITHUB_OUTPUT, `versiones=${JSON.stringify(matriz)}\n`);
    console.log(matriz.map(({ numero, revision }) => `PR ${numero} (${revision})`).join('\n') || 'No hay nada que probar');
}
