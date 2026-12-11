import { doc, getDocFromServer, setDoc } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { fichaOriginal } from "../js/lecturas.js?v=pruebas-1";
import { lecturas, leerPlantilla } from "./plantilla.js";

const originales = lecturas.map(([id, titulo]) => ({ id: "articulo-" + id, titulo, publicado: true }));

async function lecturasIniciales(articulo) {
    const ficha = fichaOriginal(articulo.id);
    if (!ficha) {
        const ids = leerPlantilla(articulo.contenido)?.relacionadas ?? [];
        return Array.isArray(ids) ? ids.map(id => "articulo-" + id) : [];
    }
    const respuesta = await fetch(ficha.url);
    if (!respuesta.ok) throw new Error("No se pudo abrir el artículo");
    const pagina = new DOMParser().parseFromString(await respuesta.text(), "text/html");
    return [...pagina.querySelectorAll(".lecturas-relacionadas a[href]")].map(enlace =>
        (enlace.getAttribute("href").match(/(?:^|\/)(articulo-\d{3})\.html$/) ?? [])[1]).filter(Boolean);
}

export function configurarLecturas(db, registros) {
    const formulario = document.getElementById("editor-lecturas");
    const selector = formulario.elements.origen;
    const campo = formulario.querySelector("fieldset");
    const lista = formulario.querySelector("[data-lecturas-opciones]");
    const estado = formulario.querySelector("[role=status]");
    const articulos = [...originales, ...registros];
    const porId = new Map(articulos.map(articulo => [articulo.id, articulo]));
    let solicitud = 0;

    selector.options.length = 1;
    for (const articulo of articulos) selector.add(new Option(articulo.titulo, articulo.id));
    campo.disabled = true;
    lista.replaceChildren();
    estado.textContent = "";

    selector.onchange = async () => {
        const version = ++solicitud;
        const origen = porId.get(selector.value);
        campo.disabled = true;
        lista.replaceChildren();
        estado.textContent = "";
        if (!origen) return;
        estado.textContent = "Cargando lecturas…";
        try {
            const lectura = await getDocFromServer(doc(db, "lecturas_editoriales", origen.id));
            const actuales = lectura.exists() ? lectura.data().destinos : await lecturasIniciales(origen);
            if (version !== solicitud || selector.value !== origen.id) return;
            for (const destino of articulos) {
                if (destino.id === origen.id || !destino.publicado) continue;
                const opcion = document.createElement("input");
                opcion.type = "checkbox";
                opcion.name = "destino";
                opcion.value = destino.id;
                opcion.checked = actuales.includes(destino.id);
                const etiqueta = document.createElement("label");
                etiqueta.append(opcion, destino.titulo);
                lista.append(etiqueta);
            }
            campo.disabled = false;
            estado.textContent = "";
        } catch {
            if (version === solicitud) estado.textContent = "No se pudieron cargar las lecturas. Vuelve a seleccionar el artículo.";
        }
    };

    formulario.onsubmit = async evento => {
        evento.preventDefault();
        if (campo.disabled) return;
        const origen = selector.value;
        const destinos = new FormData(formulario).getAll("destino");
        if (destinos.length > 12) {
            estado.textContent = "Selecciona hasta 12 lecturas.";
            return;
        }
        selector.disabled = campo.disabled = true;
        estado.textContent = "Guardando…";
        try {
            await setDoc(doc(db, "lecturas_editoriales", origen), { destinos });
            estado.textContent = destinos.length ? "Lecturas relacionadas guardadas." : "Sección de lecturas relacionadas oculta.";
        } catch {
            estado.textContent = "No se pudieron guardar las lecturas.";
        } finally {
            selector.disabled = campo.disabled = false;
        }
    };
}
