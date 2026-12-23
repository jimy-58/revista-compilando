import { initializeApp } from "https://www.gstatic.com/firebasejs/12.7.0/firebase-app.js";
import {
    createUserWithEmailAndPassword, EmailAuthProvider, getAuth, linkWithCredential,
    onAuthStateChanged, sendEmailVerification, sendPasswordResetEmail, signInAnonymously,
    signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-auth.js";
import {
    addDoc, collection, doc, getDoc, getDocs, getFirestore, limit, query,
    runTransaction, serverTimestamp, where
} from "https://www.gstatic.com/firebasejs/12.7.0/firebase-firestore.js";

const app = initializeApp({
    apiKey: "AIzaSyAqvQFrbB0Nz0KU2YNiO0xq7V5ApjXla5w",
    authDomain: "revista-digital-74587.firebaseapp.com",
    projectId: "revista-digital-74587",
    appId: "1:934478350555:web:ebfba81a1dca3337df24fe"
});
const auth = getAuth(app);
auth.languageCode = "es";
const db = getFirestore(app);
const article = document.querySelector("[data-articulo]");
const articleRef = doc(db, "participacion", article.dataset.articulo);
const commentsRef = collection(articleRef, "comentarios");
const articleHeader = article.querySelector(".cabecera-articulo");
const buttons = document.createElement("div");
buttons.className = "botones-participacion";
buttons.innerHTML = `
    <button type="button" class="boton-articulo boton-reaccion" data-like aria-label="Me gusta" title="Me gusta" aria-pressed="false" disabled>
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M7 10v11M15 5l-1 5h5a2 2 0 0 1 2 2.4l-1.5 7a2 2 0 0 1-2 1.6H5a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h2l4-7a2 2 0 0 1 4 2Z"/></svg>
        <span data-count></span>
    </button>
    <button type="button" class="boton-articulo boton-reaccion" data-open-comments aria-label="Comentarios" title="Comentarios" aria-haspopup="dialog" aria-controls="panel-comentarios">
        <svg aria-hidden="true" viewBox="0 0 24 24"><path d="M5 4h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-7l-5 3v-3H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z"/></svg>
        <span data-comments-count></span>
    </button>
    <span class="estado-articulo" role="status" data-like-status></span>`;
const actionsContainer = articleHeader.querySelector(".texto-portada-articulo") ?? articleHeader;
const actions = actionsContainer.querySelector(".acciones-articulo") ?? actionsContainer.appendChild(document.createElement("div"));
actions.classList.add("acciones-articulo");
actions.prepend(buttons);

const section = document.createElement("dialog");
section.id = "panel-comentarios";
section.className = "panel-comentarios";
section.setAttribute("aria-labelledby", "titulo-comentarios");
section.innerHTML = `
    <header class="cabecera-comentarios">
        <div>
            <h2 id="titulo-comentarios">Comentarios</h2>
            <p data-article-title></p>
        </div>
        <button type="button" class="boton-articulo boton-reaccion" data-close-comments aria-label="Cerrar comentarios" title="Cerrar comentarios" autofocus>
            <svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18"/></svg>
        </button>
    </header>
    <div class="contenido-comentarios">
    <p>Los comentarios se publican después de la revisión editorial.</p>
    <div data-comments aria-live="polite">Cargando comentarios…</div>
    <details>
        <summary>Escribir un comentario</summary>
        <form data-account hidden>
            <label>Correo electrónico<input name="email" type="email" autocomplete="email" required></label>
            <label>Contraseña<input name="password" type="password" autocomplete="current-password" required minlength="6"></label>
            <div class="acciones-articulo">
                <button class="boton-articulo" name="mode" value="login">Iniciar sesión</button>
                <button class="boton-articulo" name="mode" value="register">Crear cuenta</button>
                <button class="boton-articulo" type="button" data-reset>Restablecer contraseña</button>
            </div>
        </form>
        <div data-session hidden>
            <p data-session-text></p>
            <button class="boton-articulo" type="button" data-signout>Cerrar sesión</button>
            <button class="boton-articulo" type="button" data-verify hidden>Reenviar correo de verificación</button>
            <button class="boton-articulo" type="button" data-refresh hidden>Ya verifiqué mi correo</button>
        </div>
        <form data-comment-form hidden>
            <label>Nombre público<input name="name" autocomplete="nickname" required minlength="2" maxlength="80"></label>
            <label>Comentario<textarea name="comment" required minlength="3" maxlength="2000" rows="5"></textarea></label>
            <button class="boton-articulo">Enviar a revisión</button>
        </form>
        <p role="status" data-account-status></p>
    </details>
    </div>`;
document.body.append(section);

const select = name => section.querySelector(`[data-${name}]`);
const like = buttons.querySelector("[data-like]");
const likeCount = buttons.querySelector("[data-count]");
const likeStatus = buttons.querySelector("[data-like-status]");
const openComments = buttons.querySelector("[data-open-comments]");
const commentsCount = buttons.querySelector("[data-comments-count]");
select("article-title").textContent = articleHeader.querySelector("h1").textContent.trim();
openComments.addEventListener("click", () => {
    section.showModal();
    cargarComentarios();
});
select("close-comments").addEventListener("click", () => section.close());
section.addEventListener("click", event => {
    if (event.target === section && event.clientX < section.getBoundingClientRect().left) section.close();
});
const account = select("account");
const commentForm = select("comment-form");
const accountStatus = select("account-status");
const ownLike = user => doc(articleRef, "likes", user.uid);
const showLike = (count, active) => {
    likeCount.textContent = count;
    like.setAttribute("aria-label", `Me gusta, ${count} ${count === 1 ? "reacción" : "reacciones"}`);
    like.setAttribute("aria-pressed", String(active));
};

async function refreshLike(user) {
    const [total, mine] = await Promise.all([getDoc(articleRef), user ? getDoc(ownLike(user)) : null]);
    if ((user?.uid ?? null) !== (auth.currentUser?.uid ?? null)) return;
    showLike(total.data()?.likes ?? 0, mine?.exists() ?? false);
}

function showAccount(user) {
    const registered = Boolean(user && !user.isAnonymous);
    account.hidden = registered;
    select("session").hidden = !registered;
    commentForm.hidden = !registered || !user.emailVerified;
    select("verify").hidden = !registered || user.emailVerified;
    select("refresh").hidden = !registered || user.emailVerified;
    select("session-text").textContent = registered && !user.emailVerified
        ? "Verifica tu correo antes de enviar comentarios."
        : "Sesión iniciada.";
}

auth.authStateReady().then(() => {
    like.disabled = false;
    onAuthStateChanged(auth, user => {
        showAccount(user);
        refreshLike(user).catch(() => {
            likeStatus.textContent = "No pudimos cargar las reacciones.";
        });
    });
});

like.addEventListener("click", async () => {
    like.disabled = true;
    likeStatus.textContent = "";
    const active = like.getAttribute("aria-pressed") === "true";
    try {
        const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
        const reference = ownLike(user);
        const count = await runTransaction(db, async transaction => {
            const [total, mine] = await Promise.all([transaction.get(articleRef), transaction.get(reference)]);
            const current = total.data()?.likes ?? 0;
            if (mine.exists() !== active) return current;
            const next = current + (active ? -1 : 1);
            if (active) transaction.delete(reference);
            else transaction.set(reference, { fecha: serverTimestamp() });
            transaction.set(articleRef, { likes: next });
            return next;
        });
        await refreshLike(auth.currentUser).catch(() => showLike(count, !active));
    } catch {
        likeStatus.textContent = "No pudimos guardar tu reacción. Inténtalo de nuevo.";
    } finally {
        like.disabled = false;
    }
});

async function withStatus(button, operation) {
    button.disabled = true;
    accountStatus.textContent = "";
    try {
        await operation();
    } catch {
        accountStatus.textContent = "No pudimos completar la solicitud. Revisa los datos e inténtalo de nuevo.";
    } finally {
        button.disabled = false;
    }
}

account.addEventListener("submit", event => {
    event.preventDefault();
    const button = event.submitter;
    if (!button) return;
    const { email, password } = account.elements;
    withStatus(button, async () => {
        if (button.value === "register") {
            const current = auth.currentUser;
            const result = current?.isAnonymous
                ? await linkWithCredential(current, EmailAuthProvider.credential(email.value.trim(), password.value))
                : await createUserWithEmailAndPassword(auth, email.value.trim(), password.value);
            showAccount(result.user);
            await sendEmailVerification(result.user);
            accountStatus.textContent = "Te enviamos un enlace para verificar tu correo.";
        } else {
            await signInWithEmailAndPassword(auth, email.value.trim(), password.value);
        }
        account.reset();
    });
});

select("reset").addEventListener("click", event => {
    const email = account.elements.email;
    if (!email.reportValidity()) return;
    withStatus(event.currentTarget, async () => {
        await sendPasswordResetEmail(auth, email.value.trim());
        accountStatus.textContent = "Si hay una cuenta con ese correo, recibirás un enlace para restablecer la contraseña.";
    });
});
select("signout").addEventListener("click", event => withStatus(event.currentTarget, () => signOut(auth)));
select("verify").addEventListener("click", event => withStatus(event.currentTarget, async () => {
    await sendEmailVerification(auth.currentUser);
    accountStatus.textContent = "Enviamos otro enlace de verificación.";
}));
select("refresh").addEventListener("click", event => withStatus(event.currentTarget, async () => {
    const user = auth.currentUser;
    await user.reload();
    await user.getIdToken(true);
    showAccount(user);
    if (!user.emailVerified) accountStatus.textContent = "El correo sigue pendiente de verificación.";
}));
commentForm.addEventListener("submit", event => {
    event.preventDefault();
    const nombre = commentForm.elements.name.value.trim();
    const texto = commentForm.elements.comment.value.trim();
    if (nombre.length < 2 || texto.length < 3) {
        accountStatus.textContent = "Escribe un nombre y un comentario válidos.";
        return;
    }
    withStatus(event.submitter, async () => {
        await addDoc(commentsRef, { nombre, texto, estado: "pendiente", fecha: serverTimestamp() });
        commentForm.elements.comment.value = "";
        accountStatus.textContent = "Tu comentario quedó pendiente de revisión.";
    });
});

const output = select("comments");
let revisionComentarios = 0;

async function cargarComentarios() {
    const revision = ++revisionComentarios;
    try {
        const snapshot = await getDocs(query(commentsRef, where("estado", "==", "aprobado"), limit(50)));
        if (revision !== revisionComentarios) return;
        const count = snapshot.size === 50 ? "50+" : snapshot.size;
        commentsCount.textContent = count;
        openComments.setAttribute("aria-label", `Comentarios, ${count} publicados`);
        output.textContent = "";
        if (snapshot.empty) {
            output.textContent = "Todavía no hay comentarios publicados.";
            return;
        }
        const comments = snapshot.docs.map(item => item.data());
        comments.sort((first, second) => second.fecha.toMillis() - first.fecha.toMillis());
        for (const { nombre, texto } of comments) {
            const comment = document.createElement("div");
            comment.className = "comentario-publicado";
            const name = document.createElement("strong");
            const body = document.createElement("p");
            name.textContent = nombre;
            body.textContent = texto;
            comment.append(name, body);
            output.append(comment);
        }
    } catch {
        if (revision === revisionComentarios && !commentsCount.textContent) {
            output.textContent = "No pudimos cargar los comentarios.";
        }
    }
}

cargarComentarios();
