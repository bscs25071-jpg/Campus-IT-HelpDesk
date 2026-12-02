export async function api(path, method = 'GET', body) {
  const response = await fetch('/api/v1' + path, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify(body) : undefined
  });
  if (response.status === 429) throw new Error('Too many sign-in attempts. Wait a moment and try again.');
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(result.error?.message || 'The helpdesk is unavailable. Please try again.');
    error.status = response.status;
    if (error.status === 401 && !['/auth/login', '/auth/me'].includes(path)) {
      window.dispatchEvent(new Event('session-expired'));
    }
    throw error;
  }
  return result.data;
}
