
const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000"
).replace(/\/+$/, "");

export type ApiErrorDetail = {
  campo?: string;
  mensaje?: string;
};

type ApiErrorResponse = {
  error?: {
    codigo?: string;
    mensaje?: string;
    detalles?: ApiErrorDetail[];
  };
};

export class ApiError extends Error {
  constructor(
    public status: number,
    public codigo: string,
    message: string,
    public detalles: ApiErrorDetail[] = []
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function api<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const ruta = path.startsWith("/") ? path : `/${path}`;
  const endpoint = `${API_URL}/api${ruta}`;

  const headers = new Headers(options.headers);

  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(endpoint, {
      ...options,
      headers,
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(
      0,
      "ERROR_RED",
      "No se pudo conectar con el backend. Comprueba que esté encendido."
    );
  }

  if (!response.ok) {
    const body = (await response
      .json()
      .catch(() => null)) as ApiErrorResponse | null;

    const error = body?.error;

    if (
      response.status === 401 &&
      ruta !== "/auth/login" &&
      ruta !== "/auth/me" &&
      typeof window !== "undefined"
    ) {
      window.dispatchEvent(
        new Event("salvy:sesion-expirada")
      );
    }

    throw new ApiError(
      response.status,
      error?.codigo || "ERROR_HTTP",
      error?.mensaje || "Ocurrió un error, intenta de nuevo",
      error?.detalles || []
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
}

export function apiPost<T>(
  path: string,
  body: unknown
): Promise<T> {
  return api<T>(path, {
    method: "POST",
    body: JSON.stringify(body),
  });
}
