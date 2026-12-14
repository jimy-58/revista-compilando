for (const bloque of document.querySelectorAll('pre.ejemplo-powershell')) {
    const codigo = bloque.querySelector('code');
    const controles = document.createElement('div');
    controles.className = 'controles-comando';

    const boton = document.createElement('button');
    boton.type = 'button';
    boton.className = 'boton-articulo';
    boton.textContent = ({ en: 'Copy commands', fr: 'Copier les commandes' })[document.documentElement.lang] ?? 'Copiar comandos';

    const estado = document.createElement('span');
    estado.setAttribute('role', 'status');
    controles.append(boton, estado);
    bloque.before(controles);

    boton.addEventListener('click', async () => {
        try {
            await navigator.clipboard.writeText(codigo.textContent.trim());
            estado.textContent = ({ en: 'Copied', fr: 'Copié' })[document.documentElement.lang] ?? 'Copiado';
        } catch {
            const seleccion = window.getSelection();
            const rango = document.createRange();
            rango.selectNodeContents(codigo);
            seleccion.removeAllRanges();
            seleccion.addRange(rango);
            estado.textContent = 'Copia el texto seleccionado.';
        }
    });
}
