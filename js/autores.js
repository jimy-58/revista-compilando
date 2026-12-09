export function claveAutor(nombre) {
    return nombre.replace(/^Ing\.\s+/i, "").normalize("NFD")
        .replace(/\p{M}/gu, "").toLocaleLowerCase("es").trim()
        .replace(/[^a-z0-9]+/g, "-");
}
