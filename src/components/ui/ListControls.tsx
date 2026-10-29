
"use client";

import { useEffect, useState } from "react";
import {
  usePathname,
  useRouter,
  useSearchParams,
} from "next/navigation";

type Filtro = {
  value: string;
  label: string;
};

type QuickFiltersProps = {
  value: string;
  items: Filtro[];
  onChange: (value: string) => void;
};

export function QuickFilters({
  value,
  items,
  onChange,
}: QuickFiltersProps) {
  return (
    <div className="quick-filters">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          onClick={() => onChange(item.value)}
          className={
            value === item.value
              ? "btn-sm active"
              : "btn-sm outline"
          }
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

type SearchFieldProps = {
  value: string;
  onApply: (texto: string) => void;
  placeholder?: string;
};

export function SearchField({
  value,
  onApply,
  placeholder = "Buscar...",
}: SearchFieldProps) {
  const [texto, setTexto] = useState(value);

  useEffect(() => {
    setTexto(value);
  }, [value]);

  return (
    <form
      className="search-field"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        onApply(texto.trim());
      }}
    >
      <input
        type="search"
        value={texto}
        maxLength={100}
        placeholder={placeholder}
        onChange={(event) => setTexto(event.target.value)}
      />

      <button className="btn-sm outline" type="submit">
        Buscar
      </button>

      {value && (
        <button
          className="btn-sm outline"
          type="button"
          onClick={() => {
            setTexto("");
            onApply("");
          }}
        >
          Limpiar
        </button>
      )}
    </form>
  );
}

type PaginationProps = {
  current: number;
  total: number;
  onChange: (page: number) => void;
};

export function Pagination({
  current,
  total,
  onChange,
}: PaginationProps) {
  const totalSeguro = Math.max(1, total);

  return (
    <div className="pagination">
      <button
        type="button"
        className="btn-sm outline"
        disabled={current <= 1}
        onClick={() => onChange(current - 1)}
      >
        Anterior
      </button>

      <span>
        Página {current} de {totalSeguro}
      </span>

      <button
        type="button"
        className="btn-sm outline"
        disabled={current >= totalSeguro}
        onClick={() => onChange(current + 1)}
      >
        Siguiente
      </button>
    </div>
  );
}

type Actualizacion = Record<
  string,
  string | number | null | undefined
>;

export function useListUrl() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const q = searchParams.get("q") ?? "";
  const filter = searchParams.get("filtro") ?? "todos";

  const paginaParametro = Number(
    searchParams.get("pagina") ?? "1"
  );

  const page =
    Number.isSafeInteger(paginaParametro) &&
    paginaParametro > 0
      ? paginaParametro
      : 1;

  function update(cambios: Actualizacion) {
    const params = new URLSearchParams(
      searchParams.toString()
    );

    Object.entries(cambios).forEach(([clave, valor]) => {
      if (
        valor === null ||
        valor === undefined ||
        String(valor).trim() === ""
      ) {
        params.delete(clave);
      } else {
        params.set(clave, String(valor));
      }
    });

    const query = params.toString();

    router.push(
      query ? `${pathname}?${query}` : pathname
    );
  }

  return {
    q,
    filter,
    page,
    update,
  };
}
