(() => {
    const dialog = document.querySelector(".visor-infografia");
    if (typeof dialog?.showModal !== "function") return;

    const canvas = dialog.querySelector(".lienzo-infografia");
    const image = canvas.querySelector("img");
    const minus = dialog.querySelector("[data-zoom-menos]");
    const plus = dialog.querySelector("[data-zoom-mas]");
    const fit = dialog.querySelector("[data-zoom-ajustar]");
    const status = dialog.querySelector("[data-nivel-zoom]");
    const levels = [1, 1.5, 2, 3, 4];
    const aspectRatio = image.width / image.height;
    let level = 0;
    let imageWidth = 0;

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

    document.querySelectorAll("[data-abrir-infografia]").forEach(link => {
        link.setAttribute("aria-haspopup", "dialog");
        link.addEventListener("click", event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
            event.preventDefault();
            if (!image.hasAttribute("src")) image.src = link.href;
            level = 0;
            dialog.showModal();
            resize();
        });
    });
    minus.addEventListener("click", () => { level--; resize(); });
    plus.addEventListener("click", () => { level++; resize(); });
    fit.addEventListener("click", () => { level = 0; resize(); });
    new ResizeObserver(resize).observe(canvas);
})();
