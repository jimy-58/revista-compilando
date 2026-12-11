const prefijo = ["en", "fr"].includes(document.documentElement.lang) ? "/" + document.documentElement.lang : "";
import { mostrarDestacada } from "./lectura-destacada.js?v=3";

const ultimas = document.querySelector("[data-ultimas-tarjetas]");
const listado = document.querySelector("[data-catalogo]");
const tarjetasBase = ultimas ? fetch(new URL("../articulos/index.html", import.meta.url), { cache: "no-cache" }).then(async respuesta => {
        if (!respuesta.ok) throw new Error("Catálogo no disponible");
        const catalogo = new DOMParser().parseFromString(await respuesta.text(), "text/html");
        const tarjetas = [...catalogo.querySelectorAll("[data-catalogo] .tarjeta-articulo")];
        for (const tarjeta of tarjetas) {
            const titulo = tarjeta.querySelector("h2");
            const encabezado = catalogo.createElement("h3");
            const enlace = titulo.querySelector("a");
            enlace.href = new URL(enlace.getAttribute("href"), respuesta.url).href;
            encabezado.append(enlace);
            titulo.replaceWith(encabezado);
        }
        return tarjetas;
    }).catch(() => {
        const mensaje = document.createElement("p");
        mensaje.textContent = "Consulta el catálogo para ver las publicaciones.";
        ultimas.append(mensaje);
        return [];
    }) : Promise.resolve([]);

const fecha = tarjeta => tarjeta.querySelector("time").dateTime;
function mostrarUltimas(base, nuevas = []) {
    const orden = [...base, ...nuevas].sort((a, b) => fecha(b).localeCompare(fecha(a)));
    if (orden.length) ultimas.replaceChildren(...orden.slice(0, 3));
}
if (ultimas) tarjetasBase.then(base => mostrarUltimas(base));

if (ultimas || listado) {
    import("./catalogo-editorial.js?v=traducciones-1").then(async ({ leerPublicaciones, tarjetaEditorial, portadaEditorial }) => {
        const base = await tarjetasBase;
        let anterior;
        let nuevas = [];
        let consultando = false;
        async function actualizar() {
            if (document.hidden || consultando) return;
            consultando = true;
            try {
                const fichas = await leerPublicaciones();
                const firma = JSON.stringify(fichas);
                if (firma === anterior) return;
                anterior = firma;
                nuevas = fichas.map(ficha => tarjetaEditorial(ficha, ultimas ? "h3" : "h2"));
                if (ultimas) mostrarUltimas(base, nuevas);
                if (listado) {
                    listado.querySelectorAll("[data-ficha-editorial]").forEach(tarjeta => tarjeta.remove());
                    listado.append(...nuevas);
                    const orden = [...listado.children].sort((a, b) => fecha(b).localeCompare(fecha(a)));
                    listado.append(...orden);
                    listado.dispatchEvent(new Event("catalogo-actualizado"));
                }
            } catch (error) {
                console.warn("No se pudieron consultar las publicaciones programadas.", error.code);
            } finally {
                consultando = false;
                if (ultimas) mostrarDestacada(base, nuevas, portadaEditorial);
            }
        }
        await actualizar();
        setInterval(actualizar, 15000);
        document.addEventListener("visibilitychange", actualizar);
        window.addEventListener("pageshow", actualizar);
    }).catch(async error => {
        console.warn("Catálogo editorial no disponible.", error.code);
        if (!ultimas) return;
        const base = await tarjetasBase;
        const actualizar = () => mostrarDestacada(base);
        actualizar();
        setInterval(actualizar, 15000);
        document.addEventListener("visibilitychange", actualizar);
        window.addEventListener("pageshow", actualizar);
    });
}
