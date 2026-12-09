import { doc, getDocFromServer, getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase } from "../admin/firebase.js?v=pruebas-1";

const db = getFirestore(conectarFirebase("series-publicas"));

export async function leerEntrega(id) {
    return (await getDocFromServer(doc(db, "entregas_editoriales", id))).data();
}

export function enlaceSerie(entrega) {
    const enlace = document.createElement("a");
    enlace.href = "/articulos/index.html?serie=" + encodeURIComponent(entrega.serie);
    enlace.textContent = entrega.titulo + " · Parte " + entrega.parte;
    return enlace;
}

const firma = document.querySelector("[data-serie-articulo]");
if (firma) {
    const id = firma.dataset.serieArticulo || new URLSearchParams(location.search).get("id");
    if (id && /^(articulo-00[1-7]|[A-Za-z0-9]{20})$/.test(id)) {
        leerEntrega(id).then(entrega => {
            if (!entrega) return;
            firma.replaceChildren(...(entrega.serie ? [enlaceSerie(entrega)] : []));
            firma.classList.toggle("etiqueta", Boolean(entrega.serie));
            firma.hidden = !entrega.serie;
        }).catch(() => {});
    }
}
