import { doc, getDocFromServer, getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase, mostrarArticulo } from "./firebase.js";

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
        mostrarArticulo(articulo, contenido);
        mostrarLecturas(articulo, id);
        mostrarBanner(articulo.querySelector(".banner-publicitario"), id);
        articulo.hidden = false;
        estado.hidden = true;
        document.title = contenido.titulo + " | Compilando";
    }).catch(() => {
        estado.textContent = "El artículo aún no está disponible.";
    });
} else {
    estado.textContent = "El artículo aún no está disponible.";
}
