import assert from 'node:assert/strict';
import { test } from 'node:test';
import { quePidenProbar } from '../scripts/descripcion.mjs';
import { MAXIMO, proximaVersion, seleccionar, ultimaVersion } from '../scripts/seleccionar.mjs';
import { enlaceProblema, portada } from '../scripts/portada.mjs';

function pr(number, { labels = ['probar'], repo = 'EchidnaEducacion/echidnaml', day = 1, ...resto } = {}) {
    return {
        number,
        title: `PR ${number}`,
        body: null,
        updated_at: `2026-12-${String(day).padStart(2, '0')}T10:00:00Z`,
        labels: labels.map(name => ({ name })),
        head: { sha: String(number).padEnd(40, 'a'), repo: repo && { full_name: repo } },
        ...resto
    };
}

const version = {
    clave: 'pr-138', etiqueta: 'PR 138', revision: 'abc1234', titulo: 'Instalar Firmata',
    fecha: '2026-12-25T18:16:29Z', pruebas: [], compilada: true
};

test('solo elige las PR con la etiqueta y del propio repositorio', () => {
    const { versiones, omitidas } = seleccionar([
        pr(1), pr(2, { labels: ['bug'] }), pr(3, { repo: 'otra/echidnaml' }), pr(4, { repo: null })
    ]);
    assert.deepEqual(versiones.map(({ clave }) => clave), ['pr-1']);
    assert.deepEqual(versiones[0].pruebas, []);
    assert.equal(versiones[0].revision.length, 7);
    assert.deepEqual(omitidas, []);
});

test('se queda con las más recientes si no caben todas', () => {
    const { versiones, omitidas } = seleccionar(Array.from({ length: MAXIMO + 1 }, (_, i) => pr(i + 1, { day: i + 1 })));
    assert.equal(versiones.length, MAXIMO);
    assert.equal(versiones[0].clave, `pr-${MAXIMO + 1}`);
    assert.deepEqual(omitidas.map(({ clave }) => clave), ['pr-1']);
    assert.match(portada({ versiones: [version], omitidas }, '1'), /En espera: PR 1 \(PR 1\)/);
});

test('extrae el apartado «Qué probar»', () => {
    assert.equal(quePidenProbar('Closes #1\r\n\r\n## Qué probar\r\n\r\n1. Abrir\r\n### Con placa\r\n2. Conectar\r\n\r\n## Notas\r\nNo'),
        '1. Abrir\n### Con placa\n2. Conectar');
    assert.equal(quePidenProbar('## Qué probar\n<!-- Explica los pasos -->\n'), '');
    assert.equal(quePidenProbar('Sin apartado'), '');
});

test('la portada enlaza la revisión y escapa los títulos', () => {
    const html = portada({ versiones: [{ ...version, titulo: '<img src=x onerror=alert(1)>' }], omitidas: [] }, '7-1');
    assert.match(html, /href="\.\/pr-138\/abc1234\/"/);
    assert.match(html, /Todavía no hay instrucciones/);
    assert.match(html, /noindex/);
    assert.doesNotMatch(html, /<img src=x/);
    assert.equal(new URL(enlaceProblema(version)).searchParams.get('version'), 'PR 138 · abc1234');
});

test('una versión que no compila no se puede abrir', () => {
    const html = portada({ versiones: [{ ...version, compilada: false }], omitidas: [] }, '1');
    assert.match(html, /no se ha podido preparar/);
    assert.doesNotMatch(html, /class="abrir"/);
});

test('avisa cuando no hay nada que probar', () => {
    assert.match(portada({ versiones: [], omitidas: [] }, '1'), /no hay nada que probar/);
});

function fusionada(number, merged_at, texto) {
    return { number, title: `Cambio ${number}`, body: texto && `## Qué probar\n${texto}`, merged_at, merge_commit_sha: `m${number}` };
}

const publicada = { sha: 'm5', fecha: '2026-12-24T09:25:24Z' };
const main = { sha: 'b'.repeat(40), fecha: '2026-12-26T10:48:20Z' };

test('la próxima versión reúne lo que hay que probar desde la última publicada', () => {
    const proxima = proximaVersion([
        fusionada(4, '2026-12-23T10:00:00Z', 'Ya publicado'),
        fusionada(5, '2026-12-24T09:25:25Z', 'La propia versión'),
        fusionada(6, '2026-12-25T10:00:00Z', 'Paso A'),
        fusionada(7, '2026-12-25T12:00:00Z', null),
        fusionada(8, null, 'Cerrada sin fusionar'),
        fusionada(9, '2026-12-26T10:00:00Z', 'Paso B')
    ], publicada, main);
    assert.deepEqual(proxima.pruebas, [{ titulo: 'Cambio 9', texto: 'Paso B' }, { titulo: 'Cambio 6', texto: 'Paso A' }]);
    assert.equal(proxima.revision, 'bbbbbbb');
    const html = portada({ versiones: [{ ...proxima, compilada: true }], omitidas: [] }, '1');
    assert.match(html, /href="\.\/main\/bbbbbbb\/"/);
    assert.match(html, /<h4>Cambio 9<\/h4>/);
    assert.equal(new URL(enlaceProblema(proxima)).searchParams.get('version'), 'Próxima versión · bbbbbbb');
});

test('sin nada que probar en main no hay próxima versión', () => {
    assert.equal(proximaVersion([fusionada(6, '2026-12-25T10:00:00Z', null)], publicada, main), null);
});

test('la próxima versión va la primera y ocupa un hueco', () => {
    const proxima = proximaVersion([fusionada(6, '2026-12-25T10:00:00Z', 'Paso')], publicada, main);
    const { versiones, omitidas } = seleccionar(Array.from({ length: MAXIMO }, (_, i) => pr(i + 1, { day: i + 1 })), proxima);
    assert.equal(versiones.length, MAXIMO);
    assert.equal(versiones[0].clave, 'main');
    assert.deepEqual(omitidas.map(({ clave }) => clave), ['pr-1']);
});

test('ordena las versiones por número', () => {
    assert.equal(ultimaVersion(['v1.9.0', 'v1.10.0', 'v1.10.0-beta2', 'v1.2.0', 'vieja']), 'v1.10.0');
    assert.equal(ultimaVersion(['v1.10.0', 'v1.11.0-beta2', 'v1.11.0-beta10']), 'v1.11.0-beta10');
    assert.equal(ultimaVersion([]), undefined);
});

test('la firma de la descripción no sale en los pasos', () => {
    assert.equal(quePidenProbar('## Qué probar\n1. Abrir\n\n🤖 Generated with [Claude Code](https://claude.com/claude-code)\n'), '1. Abrir');
});
