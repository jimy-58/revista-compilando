const mensajes = {
    es: ["Artículo anterior", "Artículo siguiente", "Ver todos los artículos", "Navegación al inicio del artículo", "Navegación al final del artículo"],
    en: ["Previous article", "Next article", "Browse all articles", "Article navigation at the top", "Article navigation at the end"],
    fr: ["Article précédent", "Article suivant", "Voir tous les articles", "Navigation en début d’article", "Navigation en fin d’article"],
};

function agregarEnlace(nav, ficha, direccion, etiqueta) {
    if (!ficha) return;
    const enlace = document.createElement("a");
    enlace.className = "paginacion-articulo-" + direccion;
    enlace.rel = direccion === "anterior" ? "prev" : "next";
    enlace.href = ficha.url;
    const rotulo = document.createElement("span");
    rotulo.className = "paginacion-articulo-etiqueta";
    rotulo.textContent = etiqueta;
    const titulo = document.createElement("span");
    titulo.className = "paginacion-articulo-titulo";
    titulo.lang = ficha.idioma;
    titulo.textContent = ficha.titulo;
    enlace.append(rotulo, titulo);
    nav.append(enlace);
}

async function ultimoArticuloOriginal(url, idioma) {
    const respuesta = await fetch(url, { cache: "no-cache" });
    if (!respuesta.ok) throw new Error("Catálogo no disponible");
    const pagina = new DOMParser().parseFromString(await respuesta.text(), "text/html");
    const originales = [...pagina.querySelectorAll("[data-catalogo] .tarjeta-articulo h2 a")].flatMap(enlace => {
        const destino = new URL(enlace.getAttribute("href"), url);
        const numero = destino.pathname.match(/\/articulo-(\d+)\.html$/)?.[1];
        return numero ? [{ numero: Number(numero), titulo: enlace.textContent.trim(), url: destino.href, idioma }] : [];
    });
    return originales.sort((a, b) => b.numero - a.numero)[0];
}

export function iniciarNavegacionEditorial(articulo, id = null) {
    const idioma = document.documentElement.lang.split("-")[0];
    const prefijo = ["en", "fr"].includes(idioma) ? "/" + idioma : "";
    const [anterior, siguiente, verTodos, alInicio, alFinal] = mensajes[idioma] ?? mensajes.es;
    const catalogo = new URL(prefijo + "/articulos/index.html", location.origin);
    const cabecera = articulo.querySelector("header");
    if (!cabecera) return;
    const barras = [...articulo.querySelectorAll(":scope > .paginacion-articulo")];
    if (!id && (barras.length !== 2 || barras[0].querySelector('[rel="next"]'))) return;

    const base = id ? ultimoArticuloOriginal(catalogo, idioma).catch(() => undefined) : Promise.resolve(undefined);
    let consultando = false;
    let ultimaFirma;

    async function actualizar() {
        if (document.hidden || consultando) return;
        consultando = true;
        try {
            const { leerPublicaciones } = await import("./catalogo-editorial.js?v=traducciones-1");
            const publicaciones = await leerPublicaciones();
            // Keep the numbered collection in place and append scheduled articles from oldest to newest.
            publicaciones.sort((a, b) => a.publicarEn.toMillis() - b.publicarEn.toMillis() || a.id.localeCompare(b.id));
            const fichas = publicaciones.map(art => {
                const traduccion = art.traducciones?.[idioma];
                const destino = new URL(prefijo + "/admin/lectura.html", location.origin);
                destino.searchParams.set("id", art.id);
                return { id: art.id, titulo: traduccion?.titulo ?? art.titulo, idioma: traduccion ? idioma : "es", url: destino.href };
            });
            const posicion = id ? fichas.findIndex(ficha => ficha.id === id) : -1;
            if (id && posicion < 0) return;
            const previa = id ? fichas[posicion - 1] ?? await base : undefined;
            const proxima = fichas[posicion + 1];
            const firma = JSON.stringify([previa, proxima]);
            if (firma === ultimaFirma) return;

            if (id && !barras.length) {
                const arriba = document.createElement("nav");
                arriba.className = "paginacion-articulo";
                arriba.setAttribute("aria-label", alInicio);
                cabecera.after(arriba);
                const abajo = document.createElement("nav");
                abajo.className = "paginacion-articulo paginacion-articulo--inferior";
                abajo.setAttribute("aria-label", alFinal);
                const enlaceCatalogo = document.createElement("a");
                enlaceCatalogo.className = "paginacion-articulo-catalogo";
                enlaceCatalogo.href = catalogo.href;
                enlaceCatalogo.textContent = verTodos;
                abajo.append(enlaceCatalogo);
                articulo.append(abajo);
                barras.push(arriba, abajo);
            }

            for (const barra of barras) {
                const prev = barra.querySelector('[rel="prev"]');
                const next = barra.querySelector('[rel="next"]');
                const enlaceCatalogo = barra.querySelector(".paginacion-articulo-catalogo");
                const activo = document.activeElement;
                const foco = activo === next ? "next" : id && activo === prev ? "prev" : null;
                if (id) prev?.remove();
                next?.remove();
                if (id) agregarEnlace(barra, previa, "anterior", anterior);
                agregarEnlace(barra, proxima, "siguiente", siguiente);
                if (enlaceCatalogo) barra.append(enlaceCatalogo);
                if (foco) (barra.querySelector('[rel="' + foco + '"]') ?? enlaceCatalogo ?? barra.querySelector("a"))?.focus();
            }
            ultimaFirma = firma;
        } catch (error) {
            console.warn("No se pudo actualizar la navegación editorial.", error.code ?? error.message);
        } finally {
            consultando = false;
        }
    }

    actualizar();
    setInterval(actualizar, 15000);
    document.addEventListener("visibilitychange", actualizar);
    window.addEventListener("pageshow", actualizar);
}
