import { iniciarNavegacionEditorial } from "../js/navegacion-editorial.js?v=1";
const prefijo = ["en", "fr"].includes(document.documentElement.lang) ? "/" + document.documentElement.lang : "";
import { claveAutor } from "../js/autores.js?v=1";
import { doc, getDocFromServer, getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase, mostrarArticulo } from "./firebase.js?v=traducciones-1";

import { mostrarBanner } from "../js/banners.js";
import { mostrarLecturas } from "../js/lecturas.js";

const id = new URLSearchParams(location.search).get("id") ?? "";
const estado = document.getElementById("estado-lectura");
const articulo = document.querySelector("article");

if (/^[A-Za-z0-9]{20}$/.test(id)) {
    const app = conectarFirebase("lectura-jhh");
    getDocFromServer(doc(getFirestore(app), "articulos_editoriales", id)).then(resultado => {
        const contenido = resultado.data();
        if (!contenido) throw new Error("No disponible");
        const idioma = document.documentElement.lang;
        const traduccion = contenido.traducciones?.[idioma];
        articulo.lang = traduccion ? idioma : "es";
        const notaOriginal = document.querySelector("[data-original-en-espanol]");
        if (notaOriginal) notaOriginal.hidden = Boolean(traduccion);
        mostrarArticulo(articulo, { ...contenido, ...traduccion, idioma: traduccion ? idioma : "es" });
        const firma = articulo.querySelector("[data-autor]");
        const enlace = document.createElement("a");
        const catalogo = new URL(prefijo + "/articulos/index.html", location.origin);
        catalogo.searchParams.set("autor", claveAutor(contenido.autor));
        enlace.href = catalogo.href;
        enlace.rel = "author";
        enlace.textContent = firma.textContent;
        firma.replaceChildren(enlace);
        mostrarLecturas(articulo, id);
        mostrarBanner(articulo.querySelector(".banner-publicitario"), id);
        articulo.hidden = false;
        iniciarNavegacionEditorial(articulo, id);
        estado.hidden = true;
        document.title = (traduccion?.titulo ?? contenido.titulo) + " | Compilando";
    }).catch(() => {
        estado.textContent = estado.dataset.noDisponible ?? "El artículo aún no está disponible.";
    });
} else {
    estado.textContent = estado.dataset.noDisponible ?? "El artículo aún no está disponible.";
}
