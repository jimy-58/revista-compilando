import { doc, getDocFromServer, getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase } from "../admin/firebase.js";

export function enlaceBanner(valor) {
    if (!valor) return "";
    const url = new URL(valor);
    if (url.protocol !== "https:" || url.username || url.password || url.href.length > 2048) {
        throw new Error("Escribe un enlace HTTPS válido, sin credenciales.");
    }
    return url.href;
}

export function mostrarBanner(banner, id) {
    const db = getFirestore(conectarFirebase("banners-compilando"));
    getDocFromServer(doc(db, "banners_editoriales", id)).then(snapshot => {
        if (!snapshot.exists()) return;
        const { visible, imagen, enlace } = snapshot.data();
        banner.hidden = visible === false;
        if (banner.hidden) return;
        const url = enlaceBanner(enlace);
        const contenido = banner.querySelector("[data-banner-contenido]");
        if (imagen?.startsWith("data:image/jpeg;base64,")) {
            const foto = document.createElement("img");
            foto.alt = "Imagen publicitaria de prueba";
            foto.src = imagen;
            contenido.replaceChildren(foto);
        }
        if (!url) return;
        const link = document.createElement("a");
        link.href = url;
        link.rel = "sponsored noreferrer";
        link.append(...contenido.childNodes);
        contenido.replaceChildren(link);
    }).catch(error => console.warn("No se pudo consultar la configuración del banner.", error.code));
}

for (const banner of document.querySelectorAll("[data-banner]")) {
    mostrarBanner(banner, banner.dataset.banner);
}
