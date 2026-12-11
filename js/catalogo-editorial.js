const prefijo = ["en", "fr"].includes(document.documentElement.lang) ? "/" + document.documentElement.lang : "";
import {
    collection, doc, getDocFromServer, getDocsFromServer, getFirestore, limit, orderBy, query, Timestamp, where
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase } from "../admin/firebase.js";

const db = getFirestore(conectarFirebase("catalogo-compilando"));
const formato = new Intl.DateTimeFormat(prefijo ? document.documentElement.lang : "es-MX", { dateStyle: "medium", timeZone: "America/Mexico_City" });

export async function leerPublicaciones() {
    const consultar = fecha => getDocsFromServer(query(collection(db, "catalogo_editorial"),
        where("publicarEn", "<=", fecha), orderBy("publicarEn", "desc"), limit(100)));
    let resultado;
    try {
        resultado = await consultar(Timestamp.now());
    } catch (error) {
        if (error.code !== "permission-denied") throw error;
        // Un reloj local adelantado puede producir un límite posterior a la hora del servidor.
        const respuesta = await fetch(new URL("../articulos/index.html", import.meta.url), { method: "HEAD", cache: "no-store" });
        const servidor = Date.parse(respuesta.headers.get("Date"));
        if (!respuesta.ok || !Number.isFinite(servidor)) throw error;
        resultado = await consultar(Timestamp.fromMillis(servidor));
    }
    return resultado.docs.map(doc => ({ id: doc.id, ...doc.data() }));
}

export function tarjetaEditorial(dato, nivel) {
    const traduccion = dato.traducciones?.[document.documentElement.lang];
    dato = { ...dato, ...traduccion };
    const tarjeta = document.createElement("article");
    tarjeta.lang = traduccion ? document.documentElement.lang : "es";
    tarjeta.className = "tarjeta-articulo";
    tarjeta.dataset.fichaEditorial = dato.id;
    const tema = document.createElement("span");
    tema.className = "etiqueta";
    tema.textContent = dato.tema;
    const titulo = document.createElement(nivel);
    const enlace = document.createElement("a");
    enlace.href = new URL("../admin/lectura.html?id=" + encodeURIComponent(dato.id), import.meta.url);
    enlace.textContent = dato.titulo;
    titulo.append(enlace);
    const resumen = document.createElement("p");
    resumen.textContent = dato.resumen;
    const meta = document.createElement("p");
    meta.className = "article-meta";
    const fecha = dato.publicarEn.toDate();
    const tiempo = document.createElement("time");
    tiempo.dateTime = fecha.toISOString();
    tiempo.textContent = formato.format(fecha);
    const autor = document.createElement("span");
    autor.dataset.autorCatalogo = "";
    autor.textContent = dato.autor;
    meta.append(autor, " · ", tiempo);
    tarjeta.append(tema, titulo, resumen, meta);
    return tarjeta;
}

export async function portadaEditorial(id) {
    const foto = (await getDocFromServer(doc(db, "articulos_editoriales", id))).data()?.portada;
    return typeof foto === "string" && foto.startsWith("data:image/jpeg;base64,")
        ? { src: foto, alt: "" } : null;
}