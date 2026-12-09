import { mostrarDestacada } from "./lectura-destacada.js?v=2";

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

const listadoSeries = document.querySelector("[data-series-portada]");
const guardarSeries = new Map();

async function asignarSeries(tarjetas) {
    const { leerEntrega } = await import("./series-publicas.js?v=1");
    await Promise.all(tarjetas.map(async tarjeta => {
        const id = tarjeta.dataset.fichaEditorial
            || tarjeta.querySelector("h2 a, h3 a")?.href.match(/\/(articulo-\d{3})\.html$/)?.[1];
        if (!id) return;
        if (!guardarSeries.has(id)) {
            guardarSeries.set(id, leerEntrega(id).catch(() => {
                guardarSeries.delete(id);
            }));
        }
        const entrega = await guardarSeries.get(id);
        if (!entrega) return;
        tarjeta.querySelector(".parte-serie")?.remove();
        delete tarjeta.dataset.serie;
        delete tarjeta.dataset.tituloSerie;
        delete tarjeta.dataset.parteSerie;
        if (!entrega.serie) return;
        tarjeta.dataset.serie = entrega.serie;
        tarjeta.dataset.tituloSerie = entrega.titulo;
        tarjeta.dataset.parteSerie = entrega.parte;
        const etiqueta = document.createElement("p");
        etiqueta.className = "parte-serie";
        etiqueta.textContent = entrega.titulo + " · Parte " + entrega.parte;
        tarjeta.querySelector(".article-meta").before(etiqueta);
    }));
}

function mostrarSeries(tarjetas) {
    if (!listadoSeries) return;
    const series = new Map();
    for (const { dataset } of tarjetas) {
        if (!dataset.serie) continue;
        const ficha = series.get(dataset.serie) ?? { titulo: dataset.tituloSerie, cantidad: 0 };
        ficha.cantidad++;
        series.set(dataset.serie, ficha);
    }
    listadoSeries.replaceChildren(...[...series].sort((a, b) => a[1].titulo.localeCompare(b[1].titulo, "es")).map(([id, ficha]) => {
        const tarjeta = document.createElement("article");
        tarjeta.className = "tarjeta-articulo";
        const titulo = document.createElement("h3");
        const enlace = document.createElement("a");
        enlace.href = "/articulos/index.html?serie=" + encodeURIComponent(id);
        enlace.textContent = ficha.titulo;
        titulo.append(enlace);
        const cantidad = document.createElement("p");
        cantidad.textContent = ficha.cantidad === 1 ? "1 entrega disponible" : ficha.cantidad + " entregas disponibles";
        tarjeta.append(titulo, cantidad);
        return tarjeta;
    }));
    listadoSeries.closest("section").hidden = !series.size;
}

const fecha = tarjeta => tarjeta.querySelector("time").dateTime;
function mostrarUltimas(base, nuevas = []) {
    const orden = [...base, ...nuevas].sort((a, b) => fecha(b).localeCompare(fecha(a)));
    if (orden.length) ultimas.replaceChildren(...orden.slice(0, 3));
}
if (ultimas) tarjetasBase.then(base => mostrarUltimas(base));

if (ultimas || listado) {
    import("./catalogo-editorial.js?v=catalogo-editorial-2").then(async ({ leerPublicaciones, tarjetaEditorial, portadaEditorial }) => {
        const base = await tarjetasBase;
        await asignarSeries(ultimas ? base : [...listado.children]);
        if (ultimas) mostrarSeries(base);
        else listado.dispatchEvent(new Event("catalogo-actualizado"));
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
                await asignarSeries(nuevas);
                if (ultimas) {
                    mostrarUltimas(base, nuevas);
                    mostrarSeries([...base, ...nuevas]);
                }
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
