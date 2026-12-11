import { camposPlantilla, leerPlantilla } from "./plantilla.js";

const idiomas = { en: "Inglés", fr: "Francés" };
const campos = [
    ["titulo", "Título", 150], ["tema", "Tema", 80], ["resumen", "Bajada editorial", 400],
    ["lead", "Introducción"], ["desarrollo", "Desarrollo"], ["recurso", "Recurso visual o interactivo"],
    ["practica", "Aplicación práctica o seguridad"], ["cierre", "Conclusión"], ["pregunta", "Pregunta para el lector", 250]
];

export function prepararTraducciones(editor) {
    const contenedor = editor.querySelector("[data-editor-traducciones]");
    for (const [idioma, nombre] of Object.entries(idiomas)) {
        const seccion = document.createElement("details");
        const resumen = document.createElement("summary");
        resumen.textContent = nombre;
        seccion.append(resumen);
        for (const [campo, etiqueta, limite] of campos) {
            const label = document.createElement("label");
            label.textContent = etiqueta;
            const control = document.createElement(campo === "titulo" || campo === "tema" || campo === "pregunta" ? "input" : "textarea");
            control.name = idioma + "_" + campo;
            control.maxLength = limite ?? 40000;
            if (control.tagName === "TEXTAREA") control.rows = campo === "desarrollo" ? 8 : 3;
            label.append(control);
            seccion.append(label);
        }
        contenedor.append(seccion);
    }

    function leer(relacionadas) {
        const traducciones = {};
        for (const idioma of Object.keys(idiomas)) {
            const valores = Object.fromEntries(campos.map(([campo]) => [campo, editor.elements[idioma + "_" + campo].value.trim()]));
            if (!Object.values(valores).some(Boolean)) continue;
            const { titulo, tema, resumen, ...secciones } = valores;
            traducciones[idioma] = { titulo, tema, resumen, contenido: JSON.stringify({ version: 1, ...secciones, relacionadas }) };
        }
        return traducciones;
    }

    function cargar(traducciones = {}) {
        for (const [idioma, traduccion] of Object.entries(traducciones)) {
            if (!(idioma in idiomas)) continue;
            const datos = { ...traduccion, ...leerPlantilla(traduccion.contenido) };
            for (const [campo] of campos) editor.elements[idioma + "_" + campo].value = datos[campo] ?? "";
        }
    }

    function validar(traducciones, publicar) {
        for (const [idioma, datos] of Object.entries(traducciones)) {
            if (datos.contenido.length > 40000) return "Reduce a 40 000 caracteres el contenido de " + idiomas[idioma] + ".";
            if (publicar && (!datos.titulo || !datos.tema || !datos.resumen
                || camposPlantilla.some(campo => !leerPlantilla(datos.contenido)?.[campo]))) {
                return "Completa la traducción en " + idiomas[idioma] + " o deja todos sus campos vacíos.";
            }
        }
        return "";
    }
    return { leer, cargar, validar };
}
