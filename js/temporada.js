const zona = "America/Mexico_City";
const formatoIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit"
});
const idioma = globalThis.document?.documentElement.lang ?? "es";
const formatoVisible = new Intl.DateTimeFormat(["en", "fr"].includes(idioma) ? idioma : "es-MX", {
    timeZone: zona, dateStyle: "full"
});
const conmemoraciones = new Map([
    ["01-01", "Año Nuevo"],
    ["01-06", "Día de Reyes"],
    ["02-05", "Día de la Constitución"],
    ["02-14", "Día del Amor y la Amistad"],
    ["03-08", "Día Internacional de la Mujer"],
    ["03-21", "Natalicio de Benito Juárez"],
    ["04-22", "Día de la Tierra"],
    ["04-30", "Día de la Niñez"],
    ["05-01", "Día del Trabajo"],
    ["05-10", "Día de las Madres"],
    ["05-15", "Día del Maestro"],
    ["06-05", "Día Mundial del Medio Ambiente"],
    ["07-01", "Día de la Ingeniera y el Ingeniero en México"],
    ["09-15", "Aniversario del Grito de Independencia"],
    ["09-16", "Día de la Independencia de México"],
    ["10-31", "Halloween"],
    ["11-01", "Día de Todos los Santos"],
    ["11-02", "Día de Muertos"],
    ["11-20", "Aniversario de la Revolución Mexicana"],
    ["12-12", "Día de la Virgen de Guadalupe"],
    ["12-24", "Nochebuena"],
    ["12-25", "Navidad"],
    ["12-31", "Nochevieja"]
]);

export function calendario(fecha) {
    const partes = Object.fromEntries(formatoIso.formatToParts(fecha).map(({ type, value }) => [type, value]));
    const { year, month, day } = partes;
    return {
        iso: `${year}-${month}-${day}`,
        mes: month,
        fecha: formatoVisible.format(fecha),
        celebracion: conmemoraciones.get(`${month}-${day}`) ?? ""
    };
}

const poses = [
    { archivo: "gato-programador.png", descripcion: "Gatito con una llave y una computadora portátil", actividad: "Programando" },
    { archivo: "gato-idea.png", descripcion: "Gatito con una bombilla encendida", actividad: "Explorando una idea" },
    { archivo: "gato-lector.png", descripcion: "Gatito con un libro abierto y un lápiz", actividad: "Leyendo" },
    { archivo: "gato-celebrando-portada.png", descripcion: "Gatito que levanta una pata y sostiene un plano", actividad: "Celebrando un logro" },
    { archivo: "gato-ingeniero.png", descripcion: "Gatito con casco y herramientas en una estación de trabajo", actividad: "En el taller" }
];

const poseNavidena = {
    archivo: "gato-navidad-portada.png",
    descripcion: "Gatito ingeniero con casco amarillo, gorro de Navidad y un plano envuelto con un lazo",
    actividad: "Celebrando la Navidad"
};

export function poseDeLaHora(fecha) {
    const hora = Math.floor(fecha.getTime() / 3600000);
    if (calendario(fecha).mes === "12") return poseNavidena;
    return poses[hora % poses.length];
}

function prepararMascota() {
    const mascota = document.querySelector(".mascota-revista");
    if (!mascota) return null;
    const imagen = mascota.querySelector("img");
    const estado = mascota.querySelector("[data-actividad-mascota]");
    let anterior;

    return async fecha => {
        const pose = poseDeLaHora(fecha);
        if (pose === anterior) return;
        anterior = pose;
        const foto = new Image();
        foto.src = new URL("../img/" + pose.archivo, import.meta.url);
        try {
            await foto.decode();
        } catch {
            if (anterior === pose) anterior = null;
            return;
        }
        if (anterior !== pose) return;
        imagen.src = foto.src;
        delete mascota.dataset.cargando;
        imagen.alt = pose.descripcion;
        const actividades = {
            en: ["Coding", "Exploring an idea", "Reading", "Celebrating a milestone", "In the workshop", "Celebrating Christmas"],
            fr: ["Programme", "Explore une idée", "Lit", "Célèbre une réussite", "À l’atelier", "Fête Noël"]
        };
        const indice = pose === poseNavidena ? poses.length : poses.indexOf(pose);
        estado.textContent = actividades[idioma]?.[indice] ?? pose.actividad;
        mascota.dataset.movimiento = pose === poseNavidena || poses.indexOf(pose) % 2 === 0 ? "flotante" : "lateral";
    };
}

function crearNieve() {
    const nieve = document.createElement("div");
    nieve.className = "nieve-revista";
    nieve.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 12; i++) {
        const copo = document.createElement("span");
        copo.textContent = i % 3 === 0 ? "❄" : "❅";
        copo.style.setProperty("--x", `${(i * 29 + 4) % 96}%`);
        copo.style.setProperty("--tamano", `${0.65 + (i % 5) * 0.24}rem`);
        copo.style.setProperty("--duracion", `${17 + (i * 5) % 13}s`);
        copo.style.setProperty("--demora", `-${(i * 7 + 3) % 23}s`);
        nieve.append(copo);
    }
    return nieve;
}


export function iniciarTemporada() {
    const cabecera = document.querySelector(".site-header");
    const lectura = document.querySelector(".panel-lectura");
    if (!cabecera && !lectura) return;
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = new URL("../css/temporada.css?v=5", import.meta.url);
    document.head.append(css);

    const franja = document.createElement("div");
    franja.className = "fecha-revista";
    const fecha = document.createElement("time");
    const celebracion = document.createElement("span");
    celebracion.className = "fecha-revista-celebracion";
    franja.append(fecha, celebracion);
    if (cabecera) cabecera.after(franja);
    else lectura.querySelector(".logo-text").after(franja);

    const actualizarMascota = prepararMascota();
    let nieve;
    let diaActual;
    function actualizar() {
        const ahora = new Date();
        actualizarMascota?.(ahora);
        const dia = calendario(ahora);
        if (diaActual === dia.iso) return;
        diaActual = dia.iso;
        document.body.dataset.mesRevista = dia.mes;
        if (dia.mes === "12" && !nieve) {
            nieve = crearNieve();
            document.body.prepend(nieve);
        } else if (dia.mes !== "12" && nieve) {
            nieve.remove();
            nieve = null;
        }
        fecha.dateTime = dia.iso;
        fecha.textContent = dia.fecha;
        celebracion.textContent = dia.celebracion;
        celebracion.hidden = !dia.celebracion;
    }
    actualizar();
    setInterval(actualizar, 15000);
    document.addEventListener("visibilitychange", actualizar);
    window.addEventListener("pageshow", actualizar);
}
