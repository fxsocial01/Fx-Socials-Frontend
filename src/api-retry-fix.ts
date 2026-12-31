// Retry only idempotent API reads when the Render backend is waking up.
// Never automatically replay purchases, payments, refunds, or other mutations.
const originalFetch = window.fetch.bind(window);
const API_HOST = 'fx-socials-api.onrender.com';
const RETRY_DELAYS = [1000, 2200];

window.fetch = async (input: RequestInfo | URL, init: RequestInit = {}) => {
  const url = typeof input === 'string'
    ? input
    : input instanceof URL
      ? input.toString()
      : input.url;
  const method = String(init.method || (input instanceof Request ? input.method : 'GET')).toUpperCase();
  const isApi = url.includes(API_HOST);
  const isWalletRead = method === 'POST' && /\/api\/me\/wallet(?:\?|$)/.test(url);
  const isSafeRead = ['GET', 'HEAD', 'OPTIONS'].includes(method) || isWalletRead;

  if (!isApi || !isSafeRead) return originalFetch(input, init);

  for (let attempt = 0; ; attempt++) {
    try {
      const response = await originalFetch(input, init);
      const retryableStatus = [502, 503, 504].includes(response.status);
      if (!retryableStatus || attempt >= RETRY_DELAYS.length) return response;
    } catch (error) {
      const aborted = error instanceof DOMException && error.name === 'AbortError';
      if (aborted || attempt >= RETRY_DELAYS.length) throw error;
    }

    await new Promise(resolve => setTimeout(resolve, RETRY_DELAYS[attempt]));
  }
};
