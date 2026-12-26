/** Devuelve el apartado «Qué probar» de la descripción de una PR. */
export function quePidenProbar(descripcion) {
    const lineas = (descripcion ?? '').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
    const inicio = lineas.findIndex(linea => /^##\s+qu[eé]\s+probar\s*$/i.test(linea));
    if (inicio < 0) return '';
    const resto = lineas.slice(inicio + 1);
    const fin = resto.findIndex(linea => /^#{1,2}\s/.test(linea));
    return resto.slice(0, fin < 0 ? undefined : fin)
        // La firma de Claude Code cierra la descripción y no es parte de los pasos.
        .filter(linea => !/^🤖 Generated with /u.test(linea))
        .join('\n').trim();
}
