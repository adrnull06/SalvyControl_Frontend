
export function aCentavos(valor: string): number | null {
  const texto = valor.trim();

  if (!/^\d+(\.\d{1,2})?$/.test(texto)) {
    return null;
  }

  const [entero, decimal = ""] = texto.split(".");

  const centavos =
    Number(entero) * 100 +
    Number(decimal.padEnd(2, "0"));

  return Number.isSafeInteger(centavos)
    ? centavos
    : null;
}

export function centavosADolares(centavos: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(centavos / 100);
}

export function importeValido(
  valor: string,
  permitirCero = true
): boolean {
  const centavos = aCentavos(valor);

  return (
    centavos !== null &&
    centavos <= 9999999999 &&
    (permitirCero || centavos > 0)
  );
}

// Interpreta una fecha y hora escrita en horario
// de El Salvador y envía un ISO con zona explícita.
export function fechaPagoISO(valor: string): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(valor)) {
    throw new Error("Fecha y hora inválidas.");
  }

  const fecha = new Date(`${valor}:00-06:00`);

  if (Number.isNaN(fecha.getTime())) {
    throw new Error("Fecha y hora inválidas.");
  }

  if (fecha.getTime() > Date.now() + 5 * 60_000) {
    throw new Error("La fecha no puede estar en el futuro.");
  }

  return fecha.toISOString();
}

export function fechaInputSV(fecha: string | Date = new Date()) {
  const valor = typeof fecha === "string"
    ? new Date(fecha)
    : fecha;

  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/El_Salvador",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(valor);

  const obtener = (tipo: string) =>
    partes.find((parte) => parte.type === tipo)?.value ?? "";

  return `${obtener("year")}-${obtener("month")}-${obtener("day")}T${obtener("hour")}:${obtener("minute")}`;
}
