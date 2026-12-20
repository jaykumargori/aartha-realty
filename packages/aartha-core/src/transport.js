// Transport picks the desktop bridge, or same-origin cloud/local HTTP.
export function createTransport({ bridgeKey = "aarthaDesktop", headerName = "X-Aartha", endpoint = "/api" } = {}) {
  return function request(action, x = {}, k, version) {
    if (typeof window !== "undefined" && window[bridgeKey])
      return window[bridgeKey].request({ action, x, k, version });
    return fetch(endpoint, {
      method: "POST",
      headers: { [headerName]: "1", "Content-Type": "application/json" },
      body: JSON.stringify({ action, x, k, version }),
    }).then(async (response) => {
      const body = await response.json();
      if (!response.ok && !body.error) throw Error("AARTHA service unavailable");
      return body;
    });
  };
}
