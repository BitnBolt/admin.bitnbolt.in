const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL;

function legacyToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem('adminToken');
  } catch {
    return null;
  }
}

/** Credentialed fetch to bitnbolt.in admin APIs (httpOnly cookie + optional legacy Bearer). */
export async function adminFetch(path: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers || {});
  const token = legacyToken();
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (init.body && !(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${BACKEND}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  if (response.status === 401 && typeof window !== 'undefined') {
    try {
      localStorage.removeItem('adminToken');
    } catch {
      // ignore
    }
  }

  return response;
}

export async function adminLogout() {
  try {
    await fetch(`${BACKEND}/api/admin/auth/logout`, {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // ignore network errors on logout
  }
  try {
    localStorage.removeItem('adminToken');
  } catch {
    // ignore
  }
  if (typeof window !== 'undefined') {
    window.location.href = '/auth/signin';
  }
}
