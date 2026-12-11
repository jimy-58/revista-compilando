import { calendario } from "./temporada.js?v=3";

const portada = globalThis.document?.querySelector(".lectura-portada");
const imagen = portada?.querySelector(".imagen-lectura-portada");
const logo = new URL("../img/compilando-logo.png", import.meta.url).href;
const diaMs = 86400000;

function azar(texto) {
    let valor = 2166136261;
    for (const letra of texto) valor = Math.imul(valor ^ letra.charCodeAt(0), 16777619);
    return valor >>> 0;
}

function barajar(fichas, ronda) {
    const orden = [...fichas];
    let semilla = azar("Compilando:" + ronda);
    for (let i = orden.length - 1; i > 0; i--) {
        semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
        const elegido = Math.floor(semilla / 4294967296 * (i + 1));
        [orden[i], orden[elegido]] = [orden[elegido], orden[i]];
    }
    return orden;
}

export function elegirLectura(fichas, dia) {
    const ordenadas = [...fichas].sort((a, b) => a.id < b.id ? -1 : Number(a.id !== b.id));
    const cantidad = ordenadas.length;
    if (cantidad < 2) return ordenadas[0];
    const numero = Math.floor(Date.parse(dia) / diaMs);
    if (cantidad === 2) return barajar(ordenadas, 0)[numero % 2];

    const ronda = Math.floor(numero / cantidad);
    const diaDeRonda = numero % cantidad;
    const orden = barajar(ordenadas, ronda);
    if (diaDeRonda < 2 && orden[0].id === barajar(ordenadas, ronda - 1).at(-1).id) {
        [orden[0], orden[1]] = [orden[1], orden[0]];
    }
    return orden[diaDeRonda];
}

let vigente;
let version = 0;

async function portadaOriginal(url) {
    const respuesta = await fetch(url, { cache: "no-cache" });
    if (!respuesta.ok) return null;
    const html = new DOMParser().parseFromString(await respuesta.text(), "text/html");
    const obtener = atributo => html.querySelector(`meta[property="og:image${atributo}"]`)?.content;
    const src = obtener("");
    return src ? { src, alt: obtener(":alt") ?? "" } : null;
}

export async function mostrarDestacada(base, nuevas = [], portadaEditorial) {
    if (!portada) return;
    const dia = calendario(new Date()).iso;
    const fichas = [...base, ...nuevas].flatMap(tarjeta => {
        const enlace = tarjeta.querySelector("h2 a, h3 a");
        const fecha = tarjeta.querySelector("time")?.dateTime;
        const fechaLocal = fecha?.includes("T") ? calendario(new Date(fecha)).iso : fecha;
        if (!enlace || !fechaLocal || fechaLocal >= dia) return [];
        const idEditorial = tarjeta.dataset.fichaEditorial;
        return [{ id: idEditorial || new URL(enlace.href).pathname.split("/").at(-1), idEditorial, enlace, tarjeta }];
    });
    const ficha = elegirLectura(fichas, dia);
    if (!ficha || vigente === ficha.id) return;
    vigente = ficha.id;
    const solicitud = ++version;
    const { tarjeta, enlace, idEditorial } = ficha;
    portada.querySelector(".etiqueta").textContent = (({ en: "Featured reading", fr: "Lecture à la une" })[document.documentElement.lang] ?? "Lectura destacada") + " · " + tarjeta.querySelector(".etiqueta").textContent;
    const titulo = portada.querySelector("h2 a");
    titulo.href = enlace.href;
    titulo.textContent = enlace.textContent;
    portada.querySelector(".texto-lectura-portada > p:not(.etiqueta):not(.article-meta)").textContent = tarjeta.querySelector("p:not(.article-meta)").textContent;
    portada.querySelector(".article-meta").replaceWith(tarjeta.querySelector(".article-meta").cloneNode(true));
    portada.dataset.cargando = "";
    try {
        const foto = await (idEditorial ? portadaEditorial(idEditorial) : portadaOriginal(enlace.href));
        if (foto) {
            const precarga = new Image();
            precarga.src = foto.src;
            await precarga.decode();
            if (solicitud !== version) return;
            imagen.style.objectFit = new URL(foto.src, logo).href === logo ? "contain" : "";
            imagen.src = foto.src;
            imagen.alt = foto.alt;
            delete portada.dataset.sinPortada;
        } else if (solicitud === version) portada.dataset.sinPortada = "";
    } catch {
        if (solicitud === version) portada.dataset.sinPortada = "";
    } finally {
        if (solicitud === version) delete portada.dataset.cargando;
    }
}
