import {
    collection, limit, onSnapshot, query, updateDoc, where
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { lecturas } from "./plantilla.js";

const fecha = new Intl.DateTimeFormat("es-MX", {
    dateStyle: "medium", timeStyle: "short", timeZone: "America/Mexico_City"
});

export function abrirModeracion(db) {
    const bandeja = document.getElementById("moderacion-comentarios");
    const filtro = bandeja.querySelector("select");
    const estado = bandeja.querySelector("[role=status]");
    const lista = bandeja.querySelector("[data-comentarios-pendientes]");
    const resumen = bandeja.querySelector("[data-estado-bandeja]");
    let cancelar;
    filtro.options.length = 1;
    for (const [id, titulo] of lecturas) filtro.add(new Option(titulo, "articulo-" + id));

    filtro.onchange = () => {
        cancelar?.();
        cancelar = null;
        lista.replaceChildren();
        estado.textContent = "";
        const origen = filtro.value;
        resumen.textContent = "";
        if (!origen) return;
        estado.textContent = "Cargando comentarios…";
        const pendientes = query(collection(db, "participacion", origen, "comentarios"),
            where("estado", "==", "pendiente"), limit(50));
        cancelar = onSnapshot(pendientes, resultado => {
            lista.replaceChildren();
            const documentos = [...resultado.docs].sort((a, b) =>
                (b.data().fecha?.toMillis() ?? 0) - (a.data().fecha?.toMillis() ?? 0));
            for (const registro of documentos) {
                const datos = registro.data();
                const fila = document.createElement("li");
                const autor = document.createElement("strong");
                autor.textContent = datos.nombre;
                const momento = document.createElement("time");
                const publicada = datos.fecha?.toDate();
                if (publicada) {
                    momento.dateTime = publicada.toISOString();
                    momento.textContent = " · " + fecha.format(publicada);
                }
                const texto = document.createElement("p");
                texto.className = "texto-comentario-moderacion";
                texto.textContent = datos.texto;
                const acciones = document.createElement("div");
                acciones.className = "acciones-articulo";
                for (const [valor, etiqueta] of [["aprobado", "Aprobar"], ["rechazado", "Rechazar"]]) {
                    const boton = document.createElement("button");
                    boton.className = "boton-articulo";
                    boton.type = "button";
                    boton.textContent = etiqueta;
                    boton.onclick = async () => {
                        for (const control of acciones.children) control.disabled = true;
                        try {
                            await updateDoc(registro.ref, { estado: valor });
                            if (filtro.value === origen) estado.textContent = "Comentario " + valor + ".";
                        } catch {
                            if (filtro.value === origen) estado.textContent = "No se pudo moderar. Si ya fue revisado, saldrá de la bandeja.";
                            for (const control of acciones.children) control.disabled = false;
                        }
                    };
                    acciones.append(boton);
                }
                fila.append(autor, momento, texto, acciones);
                lista.append(fila);
            }
            resumen.textContent = documentos.length
                ? `${documentos.length} comentarios pendientes`
                : "No hay comentarios pendientes en este artículo.";
            if (estado.textContent === "Cargando comentarios…") estado.textContent = "";
        }, () => {
            estado.textContent = "No se pudieron cargar los comentarios. Vuelve a seleccionar el artículo.";
        });
    };

    return () => {
        cancelar?.();
        filtro.onchange = null;
        lista.replaceChildren();
        estado.textContent = "";
        resumen.textContent = "";
    };
}
