# Web de pruebas de EchidnaML

Publica en <https://echidna.es/echidnaml-pruebas/> las ramas de [EchidnaML Web](https://github.com/EchidnaEducacion/echidnaml) que hay que probar antes de fusionarlas. La web oficial, <https://echidna.es/echidnaml/>, no depende de este repositorio.

## Publicar una rama

1. Abre una PR en `echidnaml` y escribe en su descripción un apartado `## Qué probar`, con pasos que entienda alguien que no programa.
2. Ponle la etiqueta `probar`. En unos minutos aparece en la portada.

Cada cambio en la PR actualiza la versión. Al quitar la etiqueta, cerrar la PR o fusionarla, desaparece.

## Cómo funciona

- El workflow `web-pruebas.yml` de `echidnaml` hace aquí un commit vacío, que lanza `publicar.yml`. Usa una clave de despliegue que solo sirve para este repositorio, guardada allí como `PRUEBAS_DEPLOY_KEY`.
- `publicar.yml` busca las PR abiertas con la etiqueta, las compila y publica todo de nuevo. No depende de lo publicado antes.
- Cada revisión tiene su dirección, `pr-138/abc1234/`, para que nadie pruebe una versión antigua guardada en el navegador. `pr-138/` lleva siempre a la última.
- Las ramas de forks no se publican, porque comparten dominio con `echidna.es`.
- Caben 6 versiones: cada una ocupa unos 150 MB y GitHub Pages admite 1 GB.

## Si algo falla

- **La portada no se ha actualizado:** en Actions › Publicar la web de pruebas, pulsa **Run workflow**. Hace falta, por ejemplo, si la PR tiene conflictos, porque entonces GitHub no avisa de los cambios.
- **Una versión «no se ha podido preparar»:** mira el trabajo «Compilar PR …» de la última ejecución. El error suele estar en la rama.

## Desarrollo

```sh
node --test tests/*.test.mjs
```
