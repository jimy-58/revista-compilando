import { doc, getDocFromServer, getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase } from "../admin/firebase.js";

import { mostrarLecturas } from "./lecturas.js";

export function fragmentosArticulo(articulo) {
    const recorrido = articulo.ownerDocument.createTreeWalker(articulo, NodeFilter.SHOW_TEXT, {
        acceptNode(nodo) {
            const elemento = nodo.parentElement;
            if (!nodo.data.trim() || /^d+$/.test(nodo.data.trim())
                || elemento.closest("script, style, button, nav, aside, time, .meta-publicacion, .lecturas-relacionadas")
                || !elemento.closest("h2, h3, h4, p, li, th, td, figcaption, pre")) return NodeFilter.FILTER_SKIP;
            return NodeFilter.FILTER_ACCEPT;
        }
    });
    const fragmentos = [];
    while (recorrido.nextNode()) fragmentos.push(recorrido.currentNode);
    return fragmentos;
}

const articulo = document.querySelector("article.articulo-detalle[data-articulo]");
if (articulo) {
    mostrarLecturas(articulo, articulo.dataset.articulo);
    const fragmentos = fragmentosArticulo(articulo);
    const db = getFirestore(conectarFirebase("correcciones-compilando"));
    getDocFromServer(doc(db, "correcciones_editoriales", articulo.dataset.articulo)).then(snapshot => {
        for (const [indice, cambio] of Object.entries(snapshot.data()?.fragmentos ?? {})) {
            const nodo = fragmentos[indice];
            if (nodo && nodo.data === cambio.original && typeof cambio.texto === "string") nodo.data = cambio.texto;
        }
    }).catch(error => console.warn("No se pudieron consultar las correcciones editoriales.", error.code));
}
