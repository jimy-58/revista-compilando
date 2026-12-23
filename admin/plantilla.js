export const camposPlantilla = ["lead", "desarrollo", "recurso", "practica", "cierre", "pregunta"];

export const lecturas = [
    ["001", "Introducción a la Ingeniería en Sistemas Computacionales"],
    ["002", "Usos de PowerShell para tareas diarias"],
    ["003", "Método ACIN"],
    ["004", "Ciclo de vida del software (SDLC)"],
    ["005", "Servidor SMTP"],
    ["006", "Bombas contra incendios: el corazón oculto de la seguridad"],
    ["007", "Sistemas de bombeo contra incendios: criterios esenciales de diseño, selección y normativa"],
    ["008", "Direcciones IP: el pilar fundamental de las comunicaciones en red"],
    ["009", "Servidor DHCP: la clave de la automatización en redes informáticas"],
    ["010", "Puertos USB: diferencias entre USB 2.0, USB 3.0 y nuevas generaciones"],
    ["011", "Sistemas de archivos: funcionamiento en discos HDD y SSD"]
];

export function leerPlantilla(contenido) {
    try {
        const datos = JSON.parse(contenido);
        if (datos?.version === 1 && camposPlantilla.every(campo => typeof datos[campo] === "string")) return datos;
    } catch {
        // Los artículos previos al editor estructurado se guardaban como texto.
    }
    return null;
}

function nodo(tipo, texto) {
    const elemento = document.createElement(tipo);
    if (texto != null) elemento.textContent = texto;
    return elemento;
}

function contenidoSeccion(destino, texto) {
    for (const [i, parte] of texto.split(/^```[^\S\n]*(?:[\w-]+)?[^\S\n]*$\n?/m).entries()) {
        if (i % 2) {
            const codigo = parte.trim();
            if (!codigo) continue;
            const pre = nodo("pre");
            pre.className = "ejemplo-powershell";
            pre.append(nodo("code", codigo));
            const boton = nodo("button", "Copiar");
            boton.type = "button";
            boton.className = "boton-articulo";
            const estado = nodo("span");
            estado.setAttribute("role", "status");
            boton.onclick = async () => {
                try {
                    await navigator.clipboard.writeText(codigo);
                    estado.textContent = " Copiado.";
                } catch {
                    estado.textContent = " Selecciona el texto del bloque para copiarlo.";
                }
            };
            destino.append(boton, estado, pre);
            continue;
        }
        for (const bloque of parte.trim().split(/\n\s*\n/)) {
            if (!bloque.trim()) continue;
            const parrafo = nodo("p");
            for (const [pos, fragmento] of bloque.split(/\*\*(.+?)\*\*/g).entries()) {
                parrafo.append(pos % 2 ? nodo("strong", fragmento) : fragmento);
            }
            destino.append(parrafo);
        }
    }
}

export function mostrarContenido(contenedor, articulo, prefijo) {
    contenedor.replaceChildren();
    const datos = leerPlantilla(articulo.contenido);
    contenedor.classList.toggle("articulo-estructurado", Boolean(datos));
    if (!datos) {
        contenedor.textContent = articulo.contenido;
        return;
    }

    const indice = nodo("nav");
    indice.className = "indice-articulo indice-guia";
    indice.setAttribute("aria-label", "En este artículo");
    const lista = nodo("ol");
    indice.append(nodo("p", "En este artículo"), lista);
    const principal = nodo("div");
    let numero = 0;
    function seccion(titulo, texto, nivel = "h2") {
        if (!texto.trim()) return;
        const id = `${prefijo}-${++numero}`;
        const encabezado = nodo(nivel, titulo);
        encabezado.id = id;
        const enlace = nodo("a", titulo);
        enlace.href = "#" + id;
        if (prefijo === "vista") enlace.onclick = evento => {
            evento.preventDefault();
            encabezado.scrollIntoView({ block: "start" });
        };
        const item = nodo("li");
        item.append(enlace);
        lista.append(item);
        principal.append(encabezado);
        contenidoSeccion(principal, texto);
    }
    contenidoSeccion(contenedor, datos.lead);
    let titulo = "Desarrollo";
    let nivel = "h2";
    let dentroDeCodigo = false;
    let lineas = [];
    for (const linea of datos.desarrollo.split("\n")) {
        const encabezado = !dentroDeCodigo && /^(#{2,3}) (.+)$/.exec(linea);
        if (encabezado) {
            seccion(titulo, lineas.join("\n"), nivel);
            titulo = encabezado[2];
            nivel = encabezado[1].length === 3 && numero ? "h3" : "h2";
            lineas = [];
        } else {
            if (/^```[^\S\n]*(?:[\w-]+)?[^\S\n]*$/.test(linea)) dentroDeCodigo = !dentroDeCodigo;
            lineas.push(linea);
        }
    }
    seccion(titulo, lineas.join("\n"), nivel);
    seccion("Recurso", datos.recurso);
    seccion("Aplicación práctica", datos.practica);
    seccion("Conclusión", [datos.cierre, datos.pregunta && "**Para conversar.** " + datos.pregunta].filter(Boolean).join("\n\n"));
    if (lista.childElementCount) contenedor.append(indice);
    contenedor.append(principal);
    const relacionadas = lecturas.filter(([id]) => Array.isArray(datos.relacionadas) && datos.relacionadas.includes(id));
    if (relacionadas.length) {
        const cierre = nodo("section");
        cierre.className = "lecturas-relacionadas";
        const links = nodo("ul");
        for (const [id, titulo] of relacionadas) {
            const enlace = nodo("a", titulo);
            enlace.href = new URL(`../articulos/articulo-${id}.html`, import.meta.url);
            const item = nodo("li");
            item.append(enlace);
            links.append(item);
        }
        cierre.append(nodo("h2", "Lecturas relacionadas"), links);
        contenedor.append(cierre);
    }
}
