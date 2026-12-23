import { doc, getDocFromServer, getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase } from "../admin/firebase.js";

import { mostrarLecturas } from "./lecturas.js";

export function fragmentosArticulo(articulo, traduccion = false) {
    const recorrido = articulo.ownerDocument.createTreeWalker(articulo, NodeFilter.SHOW_TEXT, {
        acceptNode(nodo) {
            const elemento = nodo.parentElement;
            if (!nodo.data.trim() || /^d+$/.test(nodo.data.trim())
                || elemento.closest("script, style, button, nav, aside, time, .meta-publicacion, .lecturas-relacionadas")
                || (traduccion && elemento.closest("code, pre, [rel=author]"))
                || !elemento.closest(traduccion ? "h1, h2, h3, h4, p, li, th, td, figcaption" : "h2, h3, h4, p, li, th, td, figcaption, pre")) return NodeFilter.FILTER_SKIP;
            return NodeFilter.FILTER_ACCEPT;
        }
    });
    const fragmentos = [];
    while (recorrido.nextNode()) fragmentos.push(recorrido.currentNode);
    if (["articulo-010", "articulo-011"].includes(articulo.dataset.articulo)) {
        for (const caption of articulo.querySelectorAll("caption")) {
            fragmentos.push(...[...caption.childNodes].filter(nodo => nodo.nodeType === Node.TEXT_NODE && nodo.data.trim()));
        }
    }
    return fragmentos;
}

const articulo = document.querySelector("article.articulo-detalle[data-articulo]");
if (articulo) {
    const idioma = document.documentElement.lang;
    const traducido = idioma === "en" || idioma === "fr";
    const id = articulo.dataset.articulo;
    if (!traducido) mostrarLecturas(articulo, id);
    const fragmentos = fragmentosArticulo(articulo, traducido);
    const db = getFirestore(conectarFirebase("correcciones-compilando"));
    const ref = traducido ? doc(db, "traducciones_originales", idioma + "-" + id) : doc(db, "correcciones_editoriales", id);
    getDocFromServer(ref).then(snapshot => {
        for (const [indice, cambio] of Object.entries(snapshot.data()?.fragmentos ?? {})) {
            const nodo = fragmentos[indice];
            if (!nodo || nodo.data !== cambio.original || typeof cambio.texto !== "string") continue;
            nodo.data = cambio.texto;
            if (traducido && nodo.parentElement.closest("h1")) document.title = articulo.querySelector("h1").textContent.trim() + " | Compilando";
        }
    }).catch(error => console.warn("No se pudieron consultar las correcciones editoriales.", error.code));
}
