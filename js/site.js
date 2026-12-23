(async () => {
    const base = new URL('../', document.currentScript.src);
    const idioma = ["en", "fr"].includes(document.documentElement.lang) ? document.documentElement.lang : "es";
    const prefijo = idioma === "es" ? "" : "/" + idioma;
    const texto = (es, en, fr) => ({ es, en, fr })[idioma];
    const header = document.querySelector(".site-header");
    if (header || document.querySelector(".panel-lectura")) {
        import(new URL("./temporada.js?v=10", document.currentScript.src))
            .then(({ iniciarTemporada }) => iniciarTemporada())
            .catch(error => console.warn("No se pudo cargar la temporada de la revista.", error));
    }

    const footer = document.querySelector("[data-site-footer]");
    const articleHeader = document.querySelector(".articulo-detalle .cabecera-articulo");
    const paginacion = articleHeader?.nextElementSibling;
    if (paginacion?.matches(".paginacion-articulo") && !paginacion.querySelector('[rel="next"]')) {
        import("/js/navegacion-editorial.js?v=1").then(({ iniciarNavegacionEditorial }) => {
            iniciarNavegacionEditorial(articleHeader.closest("article"));
        }).catch(error => console.warn("Navegación editorial no disponible.", error.message));
    }
    const portadaArticulo = articleHeader?.querySelector(".imagen-portada-articulo[data-portada-cargando]");
    if (portadaArticulo) {
        portadaArticulo.decode().then(() => {
            delete portadaArticulo.dataset.portadaCargando;
        }).catch(() => {
            portadaArticulo.alt = "";
        });
    }
    const catalog = document.querySelector("[data-catalogo]");

    if (header) {
        const button = header.querySelector(".menu-toggle");
        const menu = header.querySelector(".menu-links");
        const search = document.createElement("form");
        search.className = "buscador-revista";
        search.setAttribute("role", "search");
        search.action = new URL("articulos/index.html", base);
        search.innerHTML = `
            <input type="search" name="q" aria-label="${texto("Buscar artículos", "Search articles", "Rechercher des articles")}" placeholder="${texto("Buscar artículos", "Search articles", "Rechercher des articles")}" maxlength="120">
            <button type="submit">${texto("Buscar", "Search", "Rechercher")}</button>`;
        menu.before(search);

        function setMenuOpen(isOpen) {
            menu.classList.toggle("active", isOpen);
            button.setAttribute("aria-expanded", String(isOpen));
            button.setAttribute("aria-label", isOpen ? "Cerrar menú de navegación" : "Abrir menú de navegación");
        }

        button.hidden = false;
        header.classList.add("menu-enhanced");
        button.addEventListener("click", () => {
            setMenuOpen(button.getAttribute("aria-expanded") === "false");
        });
        header.addEventListener("keydown", (event) => {
            if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
                setMenuOpen(false);
                button.focus();
            }
        });
    }

    const anclaIdioma = header?.querySelector(".menu-container")
        ?? document.querySelector(".panel-lectura .logo-text");
    if (anclaIdioma) {
        const pagina = new URL(location.href);
        const idiomas = [["es", "mx", "Español"], ["en", "us", "English"], ["fr", "ca", "Français"]];
        const [, bandera, nombre] = idiomas.find(([codigo]) => codigo === idioma);
        const original = new URL(pagina);
        original.pathname = original.pathname.replace(/^\/(?:en|fr)(?=\/|$)/, "") || "/";
        if (!/^\/(?:index\.html|sobre-el-autor\.html|informacion-revista\.html|404\.html|articulos\/(?:index\.html|articulo-(?:00[1-9]|01[01])\.html)?|admin\/lectura\.html)?$/.test(original.pathname)) {
            original.pathname = "/404.html";
        }
        const parametro = "idioma-compilando";
        const eleccion = original.searchParams.get(parametro);
        original.searchParams.delete(parametro);
        const valida = idiomas.some(([codigo]) => codigo === eleccion);
        let preferencia = valida ? eleccion : idioma;
        try {
            if (valida || idioma !== "es") localStorage.setItem(parametro, preferencia);
            else preferencia = localStorage.getItem(parametro) ?? idioma;
        } catch {
            // Las rutas localizadas funcionan aunque se bloquee el almacenamiento.
        }
        const ruta = codigo => {
            const destino = new URL(original);
            if (codigo !== "es") destino.pathname = "/" + codigo + destino.pathname;
            return destino;
        };
        if (idiomas.some(([codigo]) => codigo === preferencia) && preferencia !== idioma) {
            location.replace(ruta(preferencia).href);
            return;
        }
        if (eleccion !== null) history.replaceState(history.state, "", ruta(idioma));

        const selector = document.createElement("details");
        selector.className = "selector-idioma";
        selector.translate = false;
        selector.innerHTML = `
            <summary aria-label="${nombre}"><img src="/img/bandera-${bandera}.png" alt="" width="20" height="14"> ${idioma.toUpperCase()}</summary>
            <ul aria-label="${texto("Idiomas", "Languages", "Langues")}">${idiomas.map(([codigo, icono, etiqueta]) =>
                `<li><a lang="${codigo}"><img src="/img/bandera-${icono}.png" alt="" width="20" height="14"> ${etiqueta}</a></li>`).join("")}</ul>`;
        if (header) anclaIdioma.append(selector);
        else anclaIdioma.after(selector);
        const resumen = selector.querySelector("summary");
        const cerrar = () => {
            selector.open = false;
            resumen.focus();
        };
        for (const enlace of selector.querySelectorAll("a")) {
            if (enlace.lang === idioma) {
                enlace.setAttribute("aria-current", "true");
                enlace.href = pagina.href;
                enlace.onclick = evento => { evento.preventDefault(); cerrar(); };
            } else {
                const destino = ruta(enlace.lang);
                destino.searchParams.set(parametro, enlace.lang);
                enlace.href = destino.href;
            }
        }
        selector.addEventListener("keydown", evento => {
            if (evento.key !== "Escape" || !selector.open) return;
            evento.stopPropagation();
            cerrar();
        });
        document.addEventListener("click", evento => {
            if (selector.open && !selector.contains(evento.target)) selector.open = false;
        });

    }

    const canonical = document.querySelector('link[rel="canonical"]');
    const shareHeader = articleHeader ?? document.querySelector(".panel-lectura .articulo-vista");
    const editorialId = new URLSearchParams(location.search).get("id") ?? "";
    const publicUrl = new URL("https://revistacompilando.com/");
    if (articleHeader && canonical?.getAttribute("href")?.startsWith("https://")) {
        publicUrl.pathname = new URL(canonical.href).pathname;
    } else if (shareHeader && /^[A-Za-z0-9]{20}$/.test(editorialId)) {
        publicUrl.pathname = prefijo + "/admin/lectura.html";
        publicUrl.searchParams.set("id", editorialId);
    }

    if (shareHeader && publicUrl.pathname !== "/") {
        const actions = document.createElement("div");
        actions.className = "acciones-articulo";
        actions.innerHTML = `
            <button class="boton-articulo" type="button" data-compartir>${texto("Compartir artículo", "Share article", "Partager")}</button>
            <input class="enlace-articulo" aria-label="Enlace al artículo" readonly hidden>
            <span class="estado-articulo" role="status"></span>`;
        const field = actions.querySelector("input");
        const status = actions.querySelector('[role="status"]');
        field.value = publicUrl.href;

        async function copiar() {
            status.textContent = "";
            field.hidden = true;
            try {
                await navigator.clipboard.writeText(field.value);
                status.textContent = "Enlace copiado.";
            } catch {
                field.hidden = false;
                field.focus();
                field.select();
                status.textContent = "Copia el enlace seleccionado.";
            }
        }

        actions.querySelector("[data-compartir]").onclick = async () => {
            status.textContent = "";
            if (typeof navigator.share === "function") {
                try {
                    await navigator.share({ title: shareHeader.querySelector("h1").textContent.trim(), url: field.value });
                    return;
                } catch (error) {
                    if (error.name === "AbortError") return;
                }
            }
            await copiar();
        };
        if (articleHeader) {
            const actionsContainer = articleHeader.querySelector(".texto-portada-articulo") ?? articleHeader;
            actionsContainer.append(actions);
        } else {
            shareHeader.querySelector("[data-meta-editorial]").after(actions);
        }
    }

    if (catalog) {
        const { claveAutor } = await import(new URL("./autores.js?v=1", document.currentScript.src));
        const search = header.querySelector(".buscador-revista");
        const query = search.elements.q;
        const url = new URL(location.href);
        query.value = (url.searchParams.get("q") ?? "").slice(0, query.maxLength);
        const normalize = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es");
        const explorer = document.querySelector("[data-explorar-temas]");
        const filters = explorer.querySelector(".filtros-catalogo");
        const status = explorer.querySelector("[role=status]");

        let cards = [];
        let selected = url.searchParams.get("tema") ?? "";
        const autorActivo = url.searchParams.get("autor") ?? "";

        if (autorActivo) {
            const enlace = document.createElement("a");
            const catalogoCompleto = new URL(url);
            catalogoCompleto.searchParams.delete("autor");
            catalogoCompleto.searchParams.delete("serie");
            enlace.href = catalogoCompleto.href;
            enlace.textContent = texto("Ver todos los artículos", "View all articles", "Voir tous les articles");
            status.after(enlace);
        }

        function actualizarFiltros() {
            cards = [...catalog.querySelectorAll(".tarjeta-articulo")].map(card => {
                const nombre = card.querySelector("[data-autor-catalogo]")?.textContent.trim() ?? "";
                return {
                    card,
                    topic: card.querySelector(".etiqueta").textContent.trim(),
                    autor: nombre ? claveAutor(nombre) : "",
                    text: normalize(card.textContent)
                };
            });
            const temas = [...new Set(cards.map(entry => entry.topic))].sort((a, b) => a.localeCompare(b, "es"));
            filters.replaceChildren(...["", ...temas].map(topic => {
                const button = document.createElement("button");
                button.className = "boton-articulo";
                button.type = "button";
                button.textContent = topic || texto("Todos", "All", "Tous");
                button.dataset.tema = topic;
                button.onclick = () => { selected = topic; filter(true); };
                return button;
            }));
            filter();
        }

        function filter(guardar = false) {
            const words = normalize(query.value.trim()).split(/\s+/).filter(Boolean);
            if (guardar) {
                for (const [campo, valor] of [["q", query.value.trim()], ["tema", selected], ["autor", autorActivo]]) {
                    if (valor) url.searchParams.set(campo, valor);
                    else url.searchParams.delete(campo);
                }
                history.replaceState(null, "", url);
            }
            for (const button of filters.children) button.setAttribute("aria-pressed", String(button.dataset.tema === selected));
            let visible = 0;
            for (const entrada of cards) {
                const { card, topic, text } = entrada;
                card.hidden = Boolean((selected && topic !== selected)
                    || (autorActivo && entrada.autor !== autorActivo)
                    || !words.every(word => text.includes(word)));
                catalog.append(card);
                if (!card.hidden) visible++;
            }
            status.textContent = visible === 0 ? texto("No se encontraron artículos. Ajusta la búsqueda o los filtros.", "No articles found. Adjust the search or filters.", "Aucun article trouvé. Modifiez la recherche ou les filtres.")
                : visible === 1 ? texto("1 artículo", "1 article", "1 article") : `${visible} ${texto("artículos", "articles", "articles")}`;
        }

        query.addEventListener("input", () => filter());
        search.addEventListener("submit", event => {
            event.preventDefault();
            filter(true);
        });
        catalog.addEventListener("catalogo-actualizado", actualizarFiltros);
        explorer.hidden = false;
        actualizarFiltros();
    }

    if (footer) {
        footer.innerHTML = `
            <div class="site-footer-inner">
                <p><strong>Compilando</strong> · ${texto("Ingeniería, tecnología y aprendizaje aplicado.", "Engineering, technology and applied learning.", "Ingénierie, technologie et apprentissage appliqué.")}</p>
                <nav class="enlaces-pie-revista" aria-label="Información de la revista">
                    <a href="${base}informacion-revista.html#contacto">${texto("Contacto", "Contact", "Contact")}</a>
                    <a href="${base}informacion-revista.html#privacidad">${texto("Aviso de privacidad", "Privacy notice", "Avis de confidentialité")}</a>
                    <a href="${base}informacion-revista.html#politica-editorial">${texto("Política editorial", "Editorial policy", "Politique éditoriale")}</a>
                </nav>
                <p>© 2026 Jaime Hernández Hernández · Revista Compilando · Xalapa · Veracruz · México · ${texto("Contenido bajo", "Content licensed under", "Contenu sous licence")}
                    <a rel="license" href="https://creativecommons.org/licenses/by-nc-sa/4.0/deed.es">CC BY-NC-SA 4.0</a>.
                </p>
            </div>`;
    }
})();
