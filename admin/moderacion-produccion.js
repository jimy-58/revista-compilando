import { configurarSeries } from "./series.js?v=1";
import {
    getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import {
    collection, doc, getDocFromServer, getDocsFromServer, getFirestore
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";
import { conectarFirebase } from "./firebase.js";
import { abrirModeracion } from "./moderacion.js?v=1";

const app = conectarFirebase("moderacion-produccion");
const auth = getAuth(app);
auth.languageCode = "es";
const db = getFirestore(app);
const acceso = document.getElementById("acceso");
const bandeja = document.getElementById("moderacion-comentarios");
const salir = document.getElementById("salir");
const estado = document.getElementById("estado");
let cerrarModeracion;
const series = document.getElementById("series-editoriales");
let cerrarSeries;

onAuthStateChanged(auth, async usuario => {
    cerrarSeries?.();
    series.hidden = true;
    cerrarModeracion?.();
    cerrarModeracion = null;
    bandeja.hidden = true;
    acceso.hidden = Boolean(usuario);
    salir.hidden = !usuario;
    if (!usuario) {
        estado.textContent = "Inicia sesión con tu cuenta editorial de producción.";
        return;
    }
    if (!usuario.emailVerified) {
        estado.textContent = "Verifica el correo de tu cuenta editorial y vuelve a iniciar sesión.";
        return;
    }
    estado.textContent = "Comprobando el permiso editorial…";
    try {
        const control = await getDocFromServer(doc(db, "editorial_config", "control"));
        if (auth.currentUser !== usuario) return;
        if (!control.exists()) throw new Error("No hay cuenta editorial configurada");
        cerrarModeracion = abrirModeracion(db);
        bandeja.hidden = false;
        cerrarSeries = configurarSeries(db, document.getElementById("editor-series"), async () =>
            (await getDocsFromServer(collection(db, "articulos_editoriales"))).docs.map(registro => [registro.id, registro.data().titulo]));
        series.hidden = false;
        estado.textContent = "Sesión editorial de producción activa.";
    } catch (error) {
        if (auth.currentUser !== usuario) return;
        estado.textContent = error.code === "permission-denied"
            ? "Esta cuenta no tiene permiso para moderar en producción."
            : "No se pudo comprobar el acceso editorial.";
    }
});

acceso.onsubmit = async evento => {
    evento.preventDefault();
    const boton = evento.submitter;
    boton.disabled = true;
    estado.textContent = "Iniciando sesión…";
    try {
        await signInWithEmailAndPassword(auth, acceso.elements.correo.value.trim(), acceso.elements.clave.value);
        acceso.reset();
    } catch {
        estado.textContent = "No se pudo iniciar sesión. Revisa el correo y la contraseña de producción.";
    } finally {
        boton.disabled = false;
    }
};

salir.onclick = async () => {
    try {
        await signOut(auth);
    } catch {
        estado.textContent = "No se pudo cerrar la sesión. Inténtalo de nuevo.";
    }
};
