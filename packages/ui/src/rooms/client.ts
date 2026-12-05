import { getLocale, getT } from '../i18n';
import { api, ApiError, bffUrl } from '../lib/api';
import { bridge, platform } from '../platform';

/** Public party GETs. Desktop uses the BFF; the site and the web app use this origin. */
export async function publicGet<T>(path: string): Promise<T> {
  const desktop = bridge();
  const base = desktop ? await bffUrl() : location.origin;
  const headers: Record<string, string> = {
    accept: 'application/json',
    'accept-language': getLocale(),
  };
  // The BFF attaches CORS only when this header (or Authorization) is present.
  if (desktop) headers['x-coopseat-client'] = 'desktop';
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      headers,
      credentials: 'omit',
    });
  } catch {
    throw new ApiError(0, 'network', getT().api.network);
  }
  const data = (await res.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;
  if (!res.ok || !data) {
    throw new ApiError(
      res.status,
      data?.error?.code ?? 'generic',
      data?.error?.message || getT().api.generic,
    );
  }
  return data as T;
}

type SendOpts = { method?: string; body?: unknown };

/**
 * Signed-in party calls. The app and the desktop use `api` (cookies or Bearer).
 * The marketing site never calls `configurePlatform`, so it sends its own cookies.
 */
export async function accountSend<T>(
  path: string,
  opts: SendOpts = {},
): Promise<T> {
  const host = platform();
  if (bridge() || (host.kind === 'web' && host.accounts))
    return api<T>(path, opts);
  return siteSend<T>(path, opts);
}

async function siteSend<T>(
  path: string,
  opts: SendOpts,
  retry = true,
): Promise<T> {
  const headers: Record<string, string> = {
    accept: 'application/json',
    'accept-language': getLocale(),
  };
  if (opts.body !== undefined) headers['content-type'] = 'application/json';
  let res: Response;
  try {
    res = await fetch(`${location.origin}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, 'network', getT().api.network);
  }
  if (res.status === 401 && retry) {
    const refresh = await fetch(`${location.origin}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'same-origin',
    }).catch(() => null);
    if (refresh?.ok) return siteSend<T>(path, opts, false);
  }
  const data = (await res.json().catch(() => null)) as {
    error?: { code?: string; message?: string };
  } | null;
  if (!res.ok || !data) {
    throw new ApiError(
      res.status,
      data?.error?.code ?? 'generic',
      data?.error?.message || getT().api.generic,
    );
  }
  return data as T;
}
