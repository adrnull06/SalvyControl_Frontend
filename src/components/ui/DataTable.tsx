"use client";

import type { ReactNode } from "react";

export type Column<T> = { title: string; render: (record: T) => ReactNode };
export type DataTableColumn<T> = Column<T>;

type Props<T> = {
  rows: T[];
  columns: Column<T>[];
  idKey: keyof T;
  selected?: number[];
  onSelect?: (ids: number[]) => void;
  empty?: string;
};

export default function DataTable<T extends object>({
  rows, columns, selected = [], onSelect, idKey, empty = "Sin registros",
}: Props<T>) {
  const ids = rows.map((record) => Number(record[idKey]));
  const all = ids.length > 0 && ids.every((id) => selected.includes(id));
  const toggle = (id: number) => onSelect?.(
    selected.includes(id) ? selected.filter((v) => v !== id) : [...selected, id]
  );
  const toggleAll = () => onSelect?.(
    all ? selected.filter((id) => !ids.includes(id)) : [...new Set([...selected, ...ids])]
  );

  return (
    <div className="table-card">
      <div className="table-wrap">
        <table className="rtable data-table">
          <thead>
            <tr>
              {onSelect && <th className="sel"><input className="chk" type="checkbox" aria-label="Seleccionar todos" checked={all} onChange={toggleAll}/></th>}
              {columns.map((column, index) => <th key={`${column.title}-${index}`}>{column.title}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr className="empty"><td colSpan={columns.length + (onSelect ? 1 : 0)}>{empty}</td></tr>
            ) : rows.map((record) => {
              const id = Number(record[idKey]);
              return (
                <tr key={id} className={selected.includes(id) ? "sel-on" : ""}>
                  {onSelect && <td className="sel" data-label="Seleccionar"><input className="chk" type="checkbox" aria-label={`Seleccionar ${id}`} checked={selected.includes(id)} onChange={() => toggle(id)}/></td>}
                  {columns.map((column, index) => (
                    <td key={index} data-label={column.title} className={column.title.toLowerCase().includes("accion") ? "acts" : ""}>
                      {column.render(record)}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
