import { collection, doc, getDocsFromServer, runTransaction } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { lecturas } from "./plantilla.js";

const inicial = {
    id: "bombeo-contra-incendios",
    titulo: "Bombeo contra incendios",
    entregas: ["articulo-006", "articulo-007"]
};

export function configurarSeries(db, formulario, cargarArticulos) {
    const { serie, titulo, articulo } = formulario.elements;
    const campo = formulario.querySelector("fieldset");
    const lista = formulario.querySelector("ol");
    const estado = formulario.querySelector("[role=status]");
    const botonAgregar = formulario.querySelector("[data-agregar-entrega]");
    const seccion = formulario.closest("details");
    const originales = lecturas.map(([id, titulo]) => ["articulo-" + id, titulo]);
    let series;
    let articulos = new Map(originales);
    let entregas = [];
    let activo = true;
    let guardando = false;
    let solicitud = 0;

    function presentar() {
        articulo.replaceChildren(new Option("Selecciona un artículo", ""));
        for (const [id, nombre] of articulos) {
            if (!entregas.includes(id)) articulo.add(new Option(nombre, id));
        }
        lista.replaceChildren(...entregas.map((id, indice) => {
            const fila = document.createElement("li");
            fila.append(articulos.get(id) || id);
            const acciones = document.createElement("div");
            for (const [texto, desplazamiento] of [["Subir", -1], ["Bajar", 1], ["Quitar", 0]]) {
                const boton = document.createElement("button");
                boton.className = "boton-articulo";
                boton.type = "button";
                boton.textContent = texto;
                boton.setAttribute("aria-label", texto + ": " + (articulos.get(id) || id));
                const destino = indice + desplazamiento;
                boton.disabled = destino < 0 || destino >= entregas.length;
                boton.onclick = () => {
                    if (desplazamiento) [entregas[indice], entregas[destino]] = [entregas[destino], entregas[indice]];
                    else entregas.splice(indice, 1);
                    presentar();
                    lista.children[desplazamiento ? destino : Math.min(indice, entregas.length - 1)]
                        ?.querySelector("button:not(:disabled)")?.focus();
                };
                acciones.append(boton);
            }
            fila.append(acciones);
            return fila;
        }));
        botonAgregar.disabled = entregas.length >= 50;
    }

    function mostrarSerie() {
        const seleccion = series.get(serie.value);
        titulo.value = seleccion?.titulo ?? "";
        entregas = [...(seleccion?.entregas ?? [])];
        estado.textContent = "";
        presentar();
    }

    async function cargar(seleccion = "") {
        const version = ++solicitud;
        campo.disabled = true;
        estado.textContent = "Cargando series…";
        try {
            const [datos, registros] = await Promise.all([
                getDocsFromServer(collection(db, "series_editoriales")),
                cargarArticulos()
            ]);
            if (!activo || version !== solicitud) return;
            series = new Map([[inicial.id, inicial], ...datos.docs.map(registro => [registro.id, registro.data()])]);
            articulos = new Map([...originales, ...registros]);
            serie.replaceChildren(new Option("Crear serie nueva", ""));
            for (const [id, datos] of series) serie.add(new Option(datos.titulo, id));
            serie.value = seleccion;
            mostrarSerie();
            campo.disabled = false;
        } catch {
            estado.textContent = "No se pudieron cargar las series. Cierra y vuelve a abrir la sección.";
        }
    }

    seccion.ontoggle = () => {
        if (seccion.open && !guardando) cargar(serie.value);
    };
    serie.onchange = mostrarSerie;
    botonAgregar.onclick = () => {
        if (!articulo.value || entregas.length >= 50) return;
        entregas.push(articulo.value);
        presentar();
        articulo.focus();
    };
    formulario.onsubmit = async evento => {
        evento.preventDefault();
        const nombre = titulo.value.trim();
        if (!nombre) {
            estado.textContent = "Escribe el título de la serie.";
            return;
        }
        const id = serie.value || doc(collection(db, "series_editoriales")).id;
        const referencia = doc(db, "series_editoriales", id);
        const anterior = series.get(id);
        const orden = [...entregas];
        guardando = true;
        campo.disabled = true;
        estado.textContent = "Guardando serie…";
        try {
            await runTransaction(db, async transaccion => {
                const actual = (await transaccion.get(referencia)).data() ?? (id === inicial.id ? inicial : null);
                if (actual?.titulo !== anterior?.titulo || JSON.stringify(actual?.entregas) !== JSON.stringify(anterior?.entregas)) {
                    throw new Error("La serie cambió en otra sesión. Vuelve a abrir la sección y revisa el orden.");
                }
                const afectados = [...new Set([...(actual?.entregas ?? []), ...orden])];
                const refs = afectados.map(articuloId => doc(db, "entregas_editoriales", articuloId));
                const fichas = await Promise.all(refs.map(ref => transaccion.get(ref)));
                for (const [indice, ficha] of fichas.entries()) {
                    const articuloId = afectados[indice];
                    const asignada = ficha.exists() ? ficha.data().serie : inicial.entregas.includes(articuloId) ? inicial.id : "";
                    if (orden.includes(articuloId) && asignada && asignada !== id) {
                        throw new Error("Quita primero de su serie actual: " + articulos.get(articuloId));
                    }
                }
                transaccion.set(referencia, { titulo: nombre, entregas: orden });
                for (const [indice, ref] of refs.entries()) {
                    const parte = orden.indexOf(afectados[indice]) + 1;
                    transaccion.set(ref, parte ? { serie: id, titulo: nombre, parte } : { serie: "", titulo: "", parte: 0 });
                }
            });
            if (!activo) return;
            await cargar(id);
            if (!campo.disabled) estado.textContent = "Serie guardada.";
        } catch (error) {
            estado.textContent = error.code ? "No se pudo guardar la serie. Inténtalo de nuevo." : error.message;
            if (activo) campo.disabled = false;
        } finally {
            guardando = false;
        }
    };
    if (seccion.open) cargar();
    return () => { activo = false; seccion.open = false; campo.disabled = true; lista.replaceChildren(); };
}
