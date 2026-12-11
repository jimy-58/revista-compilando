import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import { mostrarContenido } from "./plantilla.js";

const config = {
    apiKey: "AIzaSyAqvQFrbB0Nz0KU2YNiO0xq7V5ApjXla5w",
    authDomain: "revista-digital-74587.firebaseapp.com",
    projectId: "revista-digital-74587",
    appId: "1:934478350555:web:ebfba81a1dca3337df24fe"
};

export const conectarFirebase = nombre => initializeApp(config, nombre);

export function mostrarArticulo(elemento, articulo) {
    for (const campo of ["tema", "titulo", "autor", "resumen"]) {
        elemento.querySelector(`[data-${campo}]`).textContent = articulo[campo];
    }
    const fecha = articulo.publicarEn?.toDate?.() ?? articulo.fechaVista;
    const palabras = (articulo.contenido ?? "").trim().split(/\s+/).length;
    const tiempo = Math.max(1, Math.ceil(palabras / 200));
    const idioma = articulo.idioma ?? "es";
    elemento.querySelector("[data-contenido]").lang = idioma;
    const fechaTexto = fecha ? new Intl.DateTimeFormat(idioma === "es" ? "es-MX" : idioma, {
        dateStyle: "medium", timeZone: "America/Mexico_City"
    }).format(fecha) : "Fecha por programar";
    elemento.querySelector("[data-meta-editorial]").textContent = [fechaTexto, tiempo + ({ es: " min de lectura", en: " min read", fr: " min de lecture" })[idioma]].join(" · ");
    mostrarContenido(elemento.querySelector("[data-contenido]"), articulo, elemento.matches("dialog") ? "vista" : "lectura");
    const portada = elemento.querySelector("[data-portada]");
    const imagen = typeof articulo.portada === "string" && articulo.portada.startsWith("data:image/jpeg;base64,");
    portada.hidden = !imagen;
    if (imagen) portada.src = articulo.portada;
    else portada.removeAttribute("src");
}
