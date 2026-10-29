
export function dinero(valor: string | number | null | undefined) {
  if (valor === null || valor === undefined) return "Sin definir";

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(Number(valor));
}

export function fechaCorta(valor: string | null | undefined) {
  if (!valor) return "—";

  // Las fechas YYYY-MM-DD son fechas de calendario,
  // no instantes que deban convertirse de zona horaria.
  const partes = valor.slice(0, 10).split("-");
  if (partes.length !== 3) return "—";

  const [anio, mes, dia] = partes;
  return `${mes}/${dia}/${anio}`;
}

export function fechaHora(valor: string | null | undefined) {
  if (!valor) return "—";

  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return "—";

  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/El_Salvador",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(fecha);
}

export function consulta(params: Record<string, string | number>) {
  const search = new URLSearchParams();

  Object.entries(params).forEach(([key, value]) => {
    if (String(value).trim()) {
      search.set(key, String(value));
    }
  });

  return search.toString();
}
