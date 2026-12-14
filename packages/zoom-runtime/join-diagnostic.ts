/** Solo durante join dentro del iframe. El SDK agrupa fallos distintos bajo el código 200. */
export function observeZoomJoin() {
  const original = window.XMLHttpRequest;
  const cleanup = new AbortController();
  let state: { http: number; accepted?: boolean; providerCode?: number } | undefined;
  class JoinRequest extends original {
    override open(method: string, url: string | URL, ...options: [boolean?, string?, string?]) {
      if (method === 'POST' && String(url) === 'https://zoom.us/wc/lsdk') {
        this.addEventListener('readystatechange', () => {
          if (this.readyState !== 4) return;
          const response = this.responseType === 'json' ? this.response : undefined;
          state = {
            http: this.status,
            ...(typeof response?.status === 'boolean' ? { accepted: response.status } : {}),
            ...(Number.isSafeInteger(response?.errorCode) ? { providerCode: response.errorCode } : {}),
          };
        }, { signal: cleanup.signal });
      }
      super.open(method, url, options[0] ?? true, options[1], options[2]);
    }
  }
  window.XMLHttpRequest = JoinRequest;
  return {
    result: () => state,
    stop() {
      cleanup.abort();
      if (window.XMLHttpRequest === JoinRequest) window.XMLHttpRequest = original;
    },
  };
}
