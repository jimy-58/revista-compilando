import { doc, getDocFromServer, setDoc } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { enlaceBanner } from "../js/banners.js?v=pruebas-1";

export function cargarBanners(db, prepararImagen, entradas) {
    const lista = document.getElementById("banners-editoriales");
    const plantilla = document.getElementById("formulario-banner");
    const formularios = new Map([...lista.children].map(form => [form.dataset.id, form]));
    for (const [id, titulo] of entradas) {
        if (formularios.has(id)) {
            formularios.get(id).querySelector("h3").textContent = titulo;
            continue;
        }
        const form = plantilla.content.querySelector("form").cloneNode(true);
        form.dataset.id = id;
        form.querySelector("h3").textContent = titulo;
        const controles = form.querySelector("fieldset");
        const estado = form.querySelector("[role=status]");
        const vista = form.querySelector("img");
        const quitar = form.querySelector("[data-quitar]");
        const { archivo, visible, enlace } = form.elements;
        const ref = doc(db, "banners_editoriales", id);
        let imagen = "";

        function actualizarImagen(valor) {
            imagen = valor;
            vista.hidden = quitar.hidden = !imagen;
            if (imagen) vista.src = imagen;
            else vista.removeAttribute("src");
        }

        lista.append(form);
        estado.textContent = "Cargando configuración…";
        getDocFromServer(ref).then(snapshot => {
            if (snapshot.exists()) {
                const datos = snapshot.data();
                visible.checked = datos.visible;
                enlace.value = datos.enlace;
                actualizarImagen(datos.imagen);
            }
            controles.disabled = false;
            estado.textContent = "";
        }).catch(() => {
            estado.textContent = "No se pudo cargar el banner. Recarga la página para reintentar.";
        });

        archivo.addEventListener("change", async () => {
            const elegido = archivo.files[0];
            if (!elegido) return;
            archivo.value = "";
            controles.disabled = true;
            estado.textContent = "Preparando imagen…";
            try {
                actualizarImagen(await prepararImagen(elegido));
                estado.textContent = "Imagen preparada. Guarda para aplicar el cambio.";
            } catch (error) {
                estado.textContent = error.message || "No se pudo preparar la imagen.";
            } finally {
                controles.disabled = false;
            }
        });
        quitar.addEventListener("click", () => {
            actualizarImagen("");
            estado.textContent = "Imagen retirada. Guarda para aplicar el cambio.";
        });
        form.addEventListener("submit", async event => {
            event.preventDefault();
            if (controles.disabled) return;
            controles.disabled = true;
            estado.textContent = "Guardando…";
            try {
                let url;
                try {
                    url = enlaceBanner(enlace.value.trim());
                } catch {
                    estado.textContent = "Escribe un enlace HTTPS válido, sin credenciales.";
                    return;
                }
                await setDoc(ref, { visible: visible.checked, imagen, enlace: url });
                estado.textContent = "Banner guardado.";
            } catch {
                estado.textContent = "No se pudo guardar. Comprueba la conexión y el acceso editorial.";
            } finally {
                controles.disabled = false;
            }
        });
    }
}
