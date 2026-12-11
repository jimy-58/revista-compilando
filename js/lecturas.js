const prefijo = ["en", "fr"].includes(document.documentElement.lang) ? "/" + document.documentElement.lang : "";
import { doc, getDocFromServer, getFirestore } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase } from "../admin/firebase.js";
import { lecturas } from "../admin/plantilla.js";

const catalogo = new Map(lecturas.map(([id, titulo]) => ["articulo-" + id, titulo]));
const base = new URL("../", import.meta.url);
export const esIdEditorial = id => typeof id === "string" && /^[A-Za-z0-9]{20}$/.test(id);

export function fichaOriginal(id) {
    const titulo = catalogo.get(id);
    if (titulo) return { titulo, url: new URL("articulos/" + id + ".html", base) };
    return null;
}

async function fichaEditorial(db, id) {
    if (!esIdEditorial(id)) return null;
    try {
        const ficha = (await getDocFromServer(doc(db, "catalogo_editorial", id))).data();
        if (!ficha?.titulo) return null;
        const url = new URL(prefijo + "/admin/lectura.html", base);
        url.searchParams.set("id", id);
        return { titulo: ficha.titulo, url };
    } catch {
        return null;
    }
}

export async function mostrarLecturas(articulo, id) {
    const db = getFirestore(conectarFirebase("lecturas-compilando"));
    try {
        const snapshot = await getDocFromServer(doc(db, "lecturas_editoriales", id));
        if (!snapshot.exists() || prefijo) return;
        const { destinos } = snapshot.data();
        const seleccion = [...new Set(destinos)].filter(destino => destino !== id);
        const fichas = (await Promise.all(seleccion.map(destino =>
            fichaOriginal(destino) ?? fichaEditorial(db, destino)))).filter(Boolean);
        const anterior = articulo.querySelector(".lecturas-relacionadas");
        if (!fichas.length) {
            anterior?.remove();
            return;
        }
        const seccion = document.createElement("section");
        seccion.className = "lecturas-relacionadas";
        seccion.setAttribute("aria-labelledby", "titulo-lecturas-editoriales");
        const titulo = document.createElement("h2");
        titulo.id = "titulo-lecturas-editoriales";
        titulo.textContent = "Lecturas relacionadas";
        const lista = document.createElement("ul");
        for (const ficha of fichas) {
            const elemento = document.createElement("li");
            const enlace = document.createElement("a");
            enlace.href = ficha.url.href;
            enlace.textContent = ficha.titulo;
            elemento.append(enlace);
            lista.append(elemento);
        }
        seccion.append(titulo, lista);
        if (anterior) anterior.replaceWith(seccion);
        else articulo.querySelector("[data-contenido]")?.append(seccion);
    } catch (error) {
        console.warn("No se pudieron consultar las lecturas relacionadas.", error.code);
    }
}
