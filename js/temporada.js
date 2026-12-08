const zona = "America/Mexico_City";
const formatoIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit"
});
const formatoVisible = new Intl.DateTimeFormat("es-MX", {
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
    { archivo: "gato-programador.png", descripcion: "Gatito ingeniero con una llave y una computadora portátil", actividad: "Programando" },
    { archivo: "gato-idea.png", descripcion: "Gatito ingeniero que sostiene una bombilla encendida", actividad: "Explorando una idea" },
    { archivo: "gato-lector.png", descripcion: "Gatito ingeniero con un libro abierto y un lápiz", actividad: "Leyendo" }
];

function iniciarMascota() {
    const mascota = document.querySelector(".mascota-revista");
    if (!mascota) return;
    const imagen = mascota.querySelector("img");
    const estado = mascota.querySelector("[data-actividad-mascota]");
    const boton = mascota.querySelector("button");
    let poseActual = 0;

    boton.hidden = false;
    boton.onclick = () => {
        poseActual = (poseActual + 1) % poses.length;
        const pose = poses[poseActual];
        imagen.src = new URL("../img/" + pose.archivo, import.meta.url);
        imagen.alt = pose.descripcion;
        estado.textContent = pose.actividad;
        imagen.getAnimations().forEach(animacion => animacion.cancel());
        if (matchMedia("(prefers-reduced-motion: no-preference)").matches) {
            const gestos = [
                "translateY(-3px)",
                "translateY(-6px) rotate(-4deg)",
                "translateY(-2px) rotate(3deg)"
            ];
            imagen.animate([
                { transform: "none" },
                { transform: gestos[poseActual] },
                { transform: "none" }
            ], { duration: 520, easing: "ease-in-out" });
        }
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
    css.href = new URL("../css/temporada.css?v=3", import.meta.url);
    document.head.append(css);

    const franja = document.createElement("div");
    franja.className = "fecha-revista";
    const fecha = document.createElement("time");
    const celebracion = document.createElement("span");
    celebracion.className = "fecha-revista-celebracion";
    franja.append(fecha, celebracion);
    if (cabecera) cabecera.after(franja);
    else lectura.querySelector(".logo-text").after(franja);

    iniciarMascota();
    let nieve;
    let diaActual;
    function actualizar() {
        const dia = calendario(new Date());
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
}
