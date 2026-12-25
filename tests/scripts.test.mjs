import assert from 'node:assert/strict';
import { test } from 'node:test';
import { MAXIMO, seleccionar } from '../scripts/seleccionar.mjs';
import { enlaceProblema, portada, quePidenProbar } from '../scripts/portada.mjs';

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
    numero: 138, revision: 'abc1234', titulo: 'Instalar Firmata', fecha: '2026-12-25T18:16:29Z', instrucciones: '', compilada: true
};

test('solo elige las PR con la etiqueta y del propio repositorio', () => {
    const { versiones, omitidas } = seleccionar([
        pr(1), pr(2, { labels: ['bug'] }), pr(3, { repo: 'otra/echidnaml' }), pr(4, { repo: null })
    ]);
    assert.deepEqual(versiones.map(({ numero }) => numero), [1]);
    assert.equal(versiones[0].descripcion, '');
    assert.equal(versiones[0].revision.length, 7);
    assert.deepEqual(omitidas, []);
});

test('se queda con las más recientes si no caben todas', () => {
    const { versiones, omitidas } = seleccionar(Array.from({ length: MAXIMO + 1 }, (_, i) => pr(i + 1, { day: i + 1 })));
    assert.equal(versiones.length, MAXIMO);
    assert.equal(versiones[0].numero, MAXIMO + 1);
    assert.deepEqual(omitidas.map(({ numero }) => numero), [1]);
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
