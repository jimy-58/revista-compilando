(() => {
    if (typeof HTMLDialogElement === "undefined" ||
        typeof HTMLDialogElement.prototype.showModal !== "function") return;

    function prepararVisor(dialog) {
        const canvas = dialog.querySelector(".lienzo-infografia");
        const image = canvas.querySelector("img");
        const minus = dialog.querySelector("[data-zoom-menos]");
        const plus = dialog.querySelector("[data-zoom-mas]");
        const fit = dialog.querySelector("[data-zoom-ajustar]");
        const status = dialog.querySelector("[data-nivel-zoom]");
        const levels = [1, 1.5, 2, 3, 4];
        let aspectRatio = 1;
        let level = 0;
        let imageWidth = 0;
        let trigger;

        function resize() {
            if (!dialog.open) return;
            const fitWidth = Math.min(canvas.clientWidth, canvas.clientHeight * aspectRatio);
            if (!fitWidth) return;
            const nextWidth = Math.floor(fitWidth * levels[level]);
            if (nextWidth !== imageWidth) {
                const centerX = canvas.scrollLeft + canvas.clientWidth / 2;
                const centerY = canvas.scrollTop + canvas.clientHeight / 2;
                const previousLeft = Math.max(0, (canvas.clientWidth - imageWidth) / 2);
                const previousTop = Math.max(0, (canvas.clientHeight - imageWidth / aspectRatio) / 2);
                const scale = imageWidth ? nextWidth / imageWidth : 1;
                image.style.width = `${nextWidth}px`;
                const left = Math.max(0, (canvas.clientWidth - nextWidth) / 2);
                const top = Math.max(0, (canvas.clientHeight - nextWidth / aspectRatio) / 2);
                canvas.scrollLeft = (centerX - previousLeft) * scale + left - canvas.clientWidth / 2;
                canvas.scrollTop = (centerY - previousTop) * scale + top - canvas.clientHeight / 2;
                imageWidth = nextWidth;
            }
            minus.disabled = level === 0;
            plus.disabled = level === levels.length - 1;
            status.textContent = `${levels[level] * 100}%`;
        }

        minus.addEventListener("click", () => { level--; resize(); });
        plus.addEventListener("click", () => { level++; resize(); });
        fit.addEventListener("click", () => { level = 0; resize(); });
        image.addEventListener("load", () => {
            aspectRatio = image.naturalWidth / image.naturalHeight;
            resize();
        });
        dialog.addEventListener("close", () => trigger?.focus());
        new ResizeObserver(resize).observe(canvas);

        return (source, alt, width, height, control) => {
            trigger = control;
            aspectRatio = width && height ? width / height : 1;
            imageWidth = 0;
            image.alt = alt;
            if (image.src !== source) image.src = source;
            if (image.complete && image.naturalWidth) {
                aspectRatio = image.naturalWidth / image.naturalHeight;
            }
            level = 0;
            dialog.showModal();
            resize();
        };
    }

    function conectar(control, abrir, obtenerImagen) {
        control.setAttribute("aria-haspopup", "dialog");
        control.addEventListener("click", event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            const imagen = obtenerImagen();
            if (!imagen.source) return;
            event.preventDefault();
            abrir(imagen.source, imagen.alt, imagen.width, imagen.height, control);
        });
    }

    const infografia = document.querySelector("dialog.visor-infografia");
    if (infografia) {
        const abrir = prepararVisor(infografia);
        const imagen = infografia.querySelector("img");
        document.querySelectorAll("[data-abrir-infografia]").forEach(enlace => conectar(enlace, abrir, () => ({
            source: enlace.href,
            alt: enlace.querySelector("img")?.alt ?? imagen.alt,
            width: Number(imagen.getAttribute("width")),
            height: Number(imagen.getAttribute("height")),
        })));
    }

    const portada = document.querySelector("[data-abrir-portada]");
    if (!portada) return;
    const etiquetas = {
        es: ["Imagen de portada", "Ampliar imagen de portada", "Reducir zoom", "Aumentar zoom", "Ajustar", "Cerrar", "Imagen ampliable. Desplázate para recorrerla."],
        en: ["Cover image", "Enlarge cover image", "Zoom out", "Zoom in", "Fit", "Close", "Zoomable image. Scroll to move around it."],
        fr: ["Image de couverture", "Agrandir l’image de couverture", "Réduire le zoom", "Agrandir le zoom", "Ajuster", "Fermer", "Image agrandissable. Faites défiler pour la parcourir."],
    };
    const idioma = document.documentElement.lang.split("-")[0];
    const [titulo, etiquetaPortada, reducir, aumentar, ajustar, cerrar, lienzo] = etiquetas[idioma] ?? etiquetas.es;
    const dialog = document.createElement("dialog");
    dialog.className = "visor-infografia";
    dialog.setAttribute("aria-labelledby", "titulo-visor-portada");
    dialog.innerHTML = `
        <div class="controles-infografia">
            <h2 id="titulo-visor-portada">${titulo}</h2>
            <div class="zoom-infografia" role="group" aria-label="Zoom">
                <button type="button" class="boton-articulo" data-zoom-menos aria-label="${reducir}">−</button>
                <button type="button" class="boton-articulo" data-zoom-mas aria-label="${aumentar}">+</button>
                <button type="button" class="boton-articulo" data-zoom-ajustar>${ajustar}</button>
                <output role="status" data-nivel-zoom></output>
            </div>
            <form method="dialog"><button class="boton-articulo" autofocus>${cerrar}</button></form>
        </div>
        <div class="lienzo-infografia" tabindex="0" role="region" aria-label="${lienzo}"><img alt=""></div>`;
    document.body.append(dialog);
    portada.setAttribute("aria-label", etiquetaPortada);
    const imagen = portada.querySelector("img");
    conectar(portada, prepararVisor(dialog), () => ({
        source: portada.href || imagen.currentSrc || imagen.getAttribute("src"),
        alt: imagen.alt || titulo,
        width: imagen.naturalWidth || Number(imagen.getAttribute("width")),
        height: imagen.naturalHeight || Number(imagen.getAttribute("height")),
    }));
})();
