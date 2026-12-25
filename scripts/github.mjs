export const REPOSITORIO = 'EchidnaEducacion/echidnaml';

export async function github(ruta, opciones = {}) {
    const respuesta = await fetch(`https://api.github.com${ruta}`, {
        ...opciones,
        headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${process.env.GITHUB_TOKEN}`
        }
    });
    if (!respuesta.ok) throw new Error(`GitHub respondió ${respuesta.status} a ${ruta}`);
    return respuesta;
}
