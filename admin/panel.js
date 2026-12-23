import { prepararTraducciones } from "./traducciones.js?v=1";
import { configurarSeries } from "./series.js?v=1";
import {
    createUserWithEmailAndPassword, getAuth, onAuthStateChanged, sendEmailVerification,
    sendPasswordResetEmail, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import {
    collection, doc, getDocFromServer, getDocsFromServer, getFirestore,
    serverTimestamp, Timestamp, writeBatch
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase, mostrarArticulo } from "./firebase.js?v=traducciones-1";
import { cargarBanners } from "./banners.js?v=pruebas-1";
import { iniciarCorrecciones } from "./correcciones.js?v=archivos-idiomas-1";
import { configurarLecturas } from "./lecturas.js?v=pruebas-1";
import { abrirModeracion } from "./moderacion.js";
import { camposPlantilla, lecturas, leerPlantilla } from "./plantilla.js?v=archivos-idiomas-1";

const app = conectarFirebase("editorial-jhh");
const auth = getAuth(app);
auth.languageCode = "es";
const db = getFirestore(app);
const articulos = collection(db, "articulos_editoriales");
const porId = id => document.getElementById(id);
const acceso = porId("acceso");
const estado = porId("estado");
const editor = porId("editor");
const mensajeEditor = porId("estado-editor");
const lista = porId("articulos");
const dialogo = document.querySelector(".panel-vista");
const traduccionesEditor = prepararTraducciones(editor);
const campos = ["titulo", "autor", "tema", "resumen"];
const selectorLecturas = editor.elements.relacionadas;
for (const [id, titulo] of lecturas) selectorLecturas.add(new Option(titulo, id));
const zona = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "America/Mexico_City", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23"
});
let seleccionado = null;
let publicacionActual = null;
let portada = null;
let versionPortada = 0;
let procesandoPortada = false;
const archivoPortada = porId("archivo-portada");
const estadoPortada = porId("estado-portada");

function mostrarPortada(imagen) {
    portada = imagen;
    const miniatura = porId("miniatura-portada");
    miniatura.hidden = !imagen;
    porId("quitar-portada").hidden = !imagen;
    if (imagen) miniatura.src = imagen;
    else miniatura.removeAttribute("src");
}

async function prepararPortada(archivo) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(archivo.type) || archivo.size > 15 * 1024 * 1024) {
        throw new Error("Usa una imagen JPG, PNG o WebP de hasta 15 MB.");
    }
    const imagen = await createImageBitmap(archivo);
    try {
        const lienzo = document.createElement("canvas");
        const contexto = lienzo.getContext("2d", { alpha: false });
        for (const limite of [1440, 1100, 820, 600]) {
            const escala = Math.min(1, limite / Math.max(imagen.width, imagen.height));
            lienzo.width = Math.max(1, Math.round(imagen.width * escala));
            lienzo.height = Math.max(1, Math.round(imagen.height * escala));
            contexto.fillStyle = "#fff";
            contexto.fillRect(0, 0, lienzo.width, lienzo.height);
            contexto.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
            const resultado = lienzo.toDataURL("image/jpeg", 0.82);
            if (resultado.startsWith("data:image/jpeg;base64,") && resultado.length <= 350000) return resultado;
        }
        throw new Error("La imagen es demasiado compleja. Prueba con un archivo más pequeño.");
    } finally {
        imagen.close();
    }
}

archivoPortada.addEventListener("change", async () => {
    const archivo = archivoPortada.files[0];
    if (!archivo) return;
    archivoPortada.value = "";
    const version = ++versionPortada;
    procesandoPortada = true;
    estadoPortada.textContent = "Preparando la imagen…";
    try {
        const imagen = await prepararPortada(archivo);
        if (version !== versionPortada) return;
        mostrarPortada(imagen);
        estadoPortada.textContent = "Portada preparada. Guarda el artículo para aplicar el cambio.";
    } catch (error) {
        if (version === versionPortada) estadoPortada.textContent = error.message || "No se pudo abrir la imagen.";
    } finally {
        if (version === versionPortada) procesandoPortada = false;
    }
});

porId("quitar-portada").onclick = () => {
    versionPortada++;
    procesandoPortada = false;
    mostrarPortada(null);
    estadoPortada.textContent = "Portada quitada. Guarda el artículo para aplicar el cambio.";
};

function fechaLocal(fecha) {
    return zona.format(fecha).replace(" ", "T");
}

function fechaProgramada(valor) {
    if (!valor) return null;
    const valorUtc = Date.parse(valor + ":00Z");
    if (!Number.isFinite(valorUtc)) return null;
    const desplazamiento = Date.parse(fechaLocal(new Date(valorUtc)) + ":00Z") - valorUtc;
    const fecha = new Date(valorUtc - desplazamiento);
    return fechaLocal(fecha) === valor ? fecha : null;
}

function leerEditor() {
    const valores = Object.fromEntries([...campos, ...camposPlantilla].map(campo => [
        campo, editor.elements.namedItem(campo).value.trim()
    ]));
    const { titulo, autor, tema, resumen, ...secciones } = valores;
    const relacionadas = [...selectorLecturas.selectedOptions].map(opcion => opcion.value);
    return { titulo, autor, tema, resumen, contenido: JSON.stringify({ version: 1, ...secciones, relacionadas }) };
}

async function ejecutar(boton, mensaje, operacion) {
    boton.disabled = true;
    mensaje.textContent = "";
    try {
        await operacion();
    } catch (error) {
        mensaje.textContent = error.code === "permission-denied"
            ? "Firebase no autorizó esta operación. Revisa el acceso editorial o la fecha."
            : "No se pudo completar la operación. Comprueba los datos y vuelve a intentarlo.";
    } finally {
        boton.disabled = false;
    }
}

function esPublicacionActiva(fecha) {
    return fecha && fecha.toMillis() <= Date.now();
}

function actualizarAccionesEditor() {
    const publicado = Boolean(esPublicacionActiva(publicacionActual));
    editor.elements.publicarEn.disabled = publicado;
    porId("guardar-borrador").hidden = publicado;
    porId("programar").hidden = publicado;
    porId("guardar-publicado").hidden = !publicado;
}

function abrirEditor(id = null, articulo = {}) {
    publicacionActual = articulo.publicarEn ?? null;
    seleccionado = id;
    editor.reset();
    traduccionesEditor.cargar(articulo.traducciones);
    versionPortada++;
    procesandoPortada = false;
    mostrarPortada(articulo.portada ?? null);
    estadoPortada.textContent = "";
    for (const campo of campos) editor.elements.namedItem(campo).value = articulo[campo] ?? "";
    const plantilla = leerPlantilla(articulo.contenido);
    for (const campo of camposPlantilla) {
        editor.elements.namedItem(campo).value = plantilla?.[campo] ?? (campo === "desarrollo" ? articulo.contenido ?? "" : "");
    }
    for (const opcion of selectorLecturas.options) opcion.selected = plantilla?.relacionadas?.includes(opcion.value) ?? false;
    if (articulo.publicarEn) editor.elements.publicarEn.value = fechaLocal(articulo.publicarEn.toDate());
    porId("titulo-editor").textContent = id ? "Editar artículo" : "Nuevo artículo";
    mensajeEditor.textContent = "";
    actualizarAccionesEditor();
    editor.hidden = false;
    editor.elements.titulo.focus();
}

async function cargarLista() {
    const usuario = auth.currentUser;
    const documentos = await getDocsFromServer(articulos);
    if (auth.currentUser !== usuario) return;
    lista.replaceChildren();
    const orden = [...documentos.docs].sort((a, b) => b.data().actualizadoEn.toMillis() - a.data().actualizadoEn.toMillis());
    configurarLecturas(db, orden.map(registro => {
        const { titulo, contenido, publicarEn } = registro.data();
        return { id: registro.id, titulo, contenido, publicado: esPublicacionActiva(publicarEn) };
    }));
    cargarBanners(db, prepararPortada, [
        ["inicio", "Inicio"],
        ...lecturas.map(([id, titulo]) => [id === "005" ? "smtp" : "articulo-" + id, titulo]),
        ...orden.map(registro => [registro.id, registro.data().titulo])
    ]);
    for (const registro of orden) {
        const articulo = registro.data();
        const fila = document.createElement("li");
        const boton = document.createElement("button");
        boton.type = "button";
        boton.className = "boton-articulo";
        boton.textContent = articulo.titulo;
        boton.onclick = () => abrirEditor(registro.id, articulo);
        fila.append(boton, articulo.publicarEn ? ` · ${esPublicacionActiva(articulo.publicarEn) ? "Publicado" : "Programado"}: ${fechaLocal(articulo.publicarEn.toDate()).replace("T", " ")} (CDMX) ` : " · Borrador");
        if (articulo.publicarEn) {
            const enlace = document.createElement("a");
            enlace.href = "/admin/lectura.html?id=" + encodeURIComponent(registro.id);
            enlace.textContent = "Abrir enlace de prueba";
            fila.append(enlace);
        }
        lista.append(fila);
    }
    if (lista.childElementCount === 0) {
        const vacio = document.createElement("li");
        vacio.textContent = "Aún no hay artículos. Pulsa «Nuevo artículo» para empezar.";
        lista.append(vacio);
    }
}

let cerrarModeracion;
let cerrarSeries;
async function mostrarSesion(usuario) {
    cerrarSeries?.();
    cerrarModeracion?.();
    cerrarModeracion = null;
    porId("editorial").hidden = true;
    porId("banners-editoriales").replaceChildren();
    editor.hidden = true;
    lista.replaceChildren();
    seleccionado = null;
    if (dialogo.open) dialogo.close();
    acceso.hidden = Boolean(usuario);
    porId("sesion").hidden = !usuario;
    porId("verificar").hidden = !usuario || usuario.emailVerified;
    porId("comprobar").hidden = !usuario || usuario.emailVerified;
    if (!usuario) {
        estado.textContent = "Inicia sesión con tu cuenta autorizada.";
        return;
    }
    if (!usuario.emailVerified) {
        estado.textContent = "Verifica tu correo y pulsa «Ya verifiqué mi correo».";
        return;
    }
    estado.textContent = "Comprobando el permiso editorial…";
    try {
        const control = await getDocFromServer(doc(db, "editorial_config", "control"));
        if (auth.currentUser !== usuario) return;
        if (!control.exists()) throw new Error("Sin configuración");
        await cargarLista();
        if (auth.currentUser !== usuario) return;
        iniciarCorrecciones(db);
        iniciarCorrecciones(db, "editor-traducciones-originales");
        cerrarModeracion = abrirModeracion(db);
        cerrarSeries = configurarSeries(db, porId("editor-series"), async () =>
            (await getDocsFromServer(articulos)).docs.map(registro => [registro.id, registro.data().titulo]));
        porId("editorial").hidden = false;
        estado.textContent = "Sesión editorial activa.";
    } catch (error) {
        if (auth.currentUser === usuario) {
            estado.textContent = error.code === "permission-denied"
                ? "Esta cuenta no tiene acceso editorial."
                : "No se pudo comprobar el acceso editorial.";
        }
    }
}

onAuthStateChanged(auth, mostrarSesion);
acceso.addEventListener("submit", event => {
    event.preventDefault();
    const boton = event.submitter;
    const correo = acceso.elements.correo.value.trim();
    const clave = acceso.elements.clave.value;
    ejecutar(boton, estado, async () => {
        if (boton.value === "activar") {
            const { user } = await createUserWithEmailAndPassword(auth, correo, clave);
            await sendEmailVerification(user);
        } else {
            await signInWithEmailAndPassword(auth, correo, clave);
        }
        acceso.reset();
    });
});
porId("restablecer").onclick = event => {
    const correo = acceso.elements.correo;
    if (!correo.reportValidity()) return;
    ejecutar(event.currentTarget, estado, async () => {
        await sendPasswordResetEmail(auth, correo.value.trim());
        estado.textContent = "Si la cuenta existe, recibirás un enlace de recuperación.";
    });
};
porId("salir").onclick = event => ejecutar(event.currentTarget, estado, () => signOut(auth));
porId("verificar").onclick = event => ejecutar(event.currentTarget, estado, async () => {
    await sendEmailVerification(auth.currentUser);
    estado.textContent = "Enviamos un enlace de verificación.";
});
porId("comprobar").onclick = event => ejecutar(event.currentTarget, estado, async () => {
    const usuario = auth.currentUser;
    await usuario.reload();
    await usuario.getIdToken(true);
    await mostrarSesion(usuario);
});
porId("nuevo").onclick = () => abrirEditor();
for (const dispositivo of ["escritorio", "movil"]) {
    porId(`vista-${dispositivo}`).onclick = () => {
        dialogo.querySelector(".articulo-vista").dataset.dispositivo = dispositivo;
        porId("vista-escritorio").setAttribute("aria-pressed", String(dispositivo === "escritorio"));
        porId("vista-movil").setAttribute("aria-pressed", String(dispositivo === "movil"));
    };
}
const idiomaVista = porId("idioma-vista");
function actualizarVista() {
    const original = leerEditor();
    const variantes = traduccionesEditor.leer(leerPlantilla(original.contenido).relacionadas);
    const idioma = idiomaVista.value;
    mostrarArticulo(dialogo, {
        ...original, ...variantes[idioma], portada, idioma: variantes[idioma] ? idioma : "es",
        fechaVista: fechaProgramada(editor.elements.publicarEn.value)
    });
}
idiomaVista.onchange = actualizarVista;
porId("previsualizar").onclick = () => {
    const variantes = traduccionesEditor.leer([]);
    for (const opcion of idiomaVista.options) opcion.disabled = opcion.value !== "es" && !variantes[opcion.value];
    idiomaVista.value = "es";
    actualizarVista();
    dialogo.showModal();
};
editor.addEventListener("submit", event => {
    event.preventDefault();
    if (procesandoPortada) {
        mensajeEditor.textContent = "Espera a que termine de prepararse la portada.";
        return;
    }
    const boton = event.submitter;
    const contenido = leerEditor();
    if (Object.values(contenido).some(valor => !valor)) {
        mensajeEditor.textContent = "Completa todos los campos del artículo.";
        return;
    }
    const publicado = boton.value === "publicado";
    if (Boolean(esPublicacionActiva(publicacionActual)) !== publicado) {
        actualizarAccionesEditor();
        mensajeEditor.textContent = "El artículo ya se publicó. Pulsa «Guardar cambios publicados».";
        return;
    }
    const programado = boton.value === "programado" || publicado;
    const plantilla = leerPlantilla(contenido.contenido);
    if (contenido.contenido.length > 40000) {
        mensajeEditor.textContent = "Reduce el contenido a menos de 40 000 caracteres, incluyendo el formato.";
        return;
    }
    if (!publicado && programado && (camposPlantilla.some(campo => !plantilla[campo]) || !plantilla.relacionadas.length)) {
        mensajeEditor.textContent = "Completa los siete puntos y selecciona al menos una lectura relacionada antes de programar.";
        return;
    }
    const fecha = programado ? fechaProgramada(editor.elements.publicarEn.value) : null;
    if (!publicado && programado && (!fecha || fecha <= new Date())) {
        mensajeEditor.textContent = "Elige una fecha y hora futuras en Ciudad de México.";
        return;
    }
    const traducciones = traduccionesEditor.leer(plantilla.relacionadas);
    const errorTraduccion = traduccionesEditor.validar(traducciones, programado);
    if (errorTraduccion) {
        mensajeEditor.textContent = errorTraduccion;
        return;
    }
    const datos = {
        ...contenido, traducciones, estado: programado ? "programado" : "borrador",
        publicarEn: publicado ? publicacionActual : fecha ? Timestamp.fromDate(fecha) : null, actualizadoEn: serverTimestamp(), portada
    };
    ejecutar(boton, mensajeEditor, async () => {
        const articulo = seleccionado ? doc(articulos, seleccionado) : doc(articulos);
        const ficha = doc(db, "catalogo_editorial", articulo.id);
        const lote = writeBatch(db);
        lote.set(articulo, datos);
        if (programado) {
            const { titulo, autor, tema, resumen, publicarEn } = datos;
            const fichasTraducidas = Object.fromEntries(Object.entries(traducciones).map(([idioma, version]) =>
                [idioma, { titulo: version.titulo, tema: version.tema, resumen: version.resumen }]));
            lote.set(ficha, { titulo, autor, tema, resumen, publicarEn, traducciones: fichasTraducidas });
        } else {
            lote.delete(ficha);
        }
        await lote.commit();
        seleccionado = articulo.id;
        publicacionActual = datos.publicarEn;
        actualizarAccionesEditor();
        mensajeEditor.textContent = publicado ? "Cambios publicados." : programado ? "Publicación programada." : "Borrador guardado.";
        await cargarLista().catch(() => {
            mensajeEditor.textContent += " Recarga el panel para actualizar la lista.";
        });
    });
});
