import { doc, getDocFromServer, runTransaction } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { fragmentosArticulo } from "../js/correcciones.js?v=pruebas-1";
import { lecturas } from "./plantilla.js";

export function iniciarCorrecciones(db) {
    const form = document.getElementById("editor-correcciones");
    const { articulo, fragmento, texto } = form.elements;
    const estado = form.querySelector("[role=status]");
    const controles = form.querySelector("fieldset");
    let ref;
    let originales = [];
    let cambios = {};
    let carga = 0;
    form.reset();
    controles.disabled = true;
    estado.textContent = "";
    articulo.options.length = 1;
    for (const [id, titulo] of lecturas) articulo.add(new Option(titulo, "articulo-" + id));

    function mostrarFragmento() {
        const indice = fragmento.value;
        const original = originales[indice];
        texto.value = cambios[indice]?.original === original ? cambios[indice].texto : original ?? "";
        estado.textContent = "";
    }

    articulo.onchange = async () => {
        const id = articulo.value;
        const version = ++carga;
        controles.disabled = true;
        fragmento.options.length = 0;
        texto.value = "";
        if (!id) return;
        estado.textContent = "Cargando artículo…";
        try {
            const referencia = doc(db, "correcciones_editoriales", id);
            const [pagina, snapshot] = await Promise.all([
                fetch("/articulos/" + id + ".html"),
                getDocFromServer(referencia)
            ]);
            if (!pagina.ok) throw new Error("Artículo no disponible");
            const documento = new DOMParser().parseFromString(await pagina.text(), "text/html");
            if (version !== carga) return;
            ref = referencia;
            cambios = snapshot.data()?.fragmentos ?? {};
            originales = fragmentosArticulo(documento.querySelector("article.articulo-detalle")).map(nodo => nodo.data);
            originales.forEach((original, indice) => {
                const vista = original.trim().replace(/s+/g, " ");
                fragmento.add(new Option((indice + 1) + ". " + vista.slice(0, 105), String(indice)));
            });
            mostrarFragmento();
            controles.disabled = !originales.length;
        } catch {
            if (version === carga) estado.textContent = "No se pudo cargar el artículo.";
        }
    };

    fragmento.onchange = mostrarFragmento;
    form.onsubmit = async evento => {
        evento.preventDefault();
        const version = carga;
        const indice = fragmento.value;
        const original = originales[indice];
        const valor = texto.value;
        if (!original || !valor.trim()) return;
        articulo.disabled = controles.disabled = true;
        estado.textContent = "Guardando corrección…";
        try {
            cambios = await runTransaction(db, async transaccion => {
                const documento = await transaccion.get(ref);
                const actuales = documento.data()?.fragmentos ?? {};
                const cambioActual = actuales[indice];
                if ((cambioActual?.original === original ? cambioActual.texto : original)
                    !== (cambios[indice]?.original === original ? cambios[indice].texto : original)) {
                    throw new Error("El fragmento cambió. Vuelve a abrir el artículo.");
                }
                if (valor === original) delete actuales[indice];
                else actuales[indice] = { original, texto: valor };
                transaccion.set(ref, { fragmentos: actuales });
                return actuales;
            });
            if (version === carga) estado.textContent = "Corrección publicada.";
        } catch (error) {
            if (version === carga) estado.textContent = error.code ? "No se pudo guardar la corrección." : error.message;
        } finally {
            if (version === carga) articulo.disabled = controles.disabled = false;
        }
    };
}
