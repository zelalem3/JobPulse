window.addEventListener("message", (event) => {
  if (
    event.source !== window ||
    event.origin !== window.location.origin ||
    event.data?.source !== "jobpulse-web"
  ) {
    return;
  }

  if (event.data.type === "AUTO_APPLY_PING") {
    window.postMessage(
      { source: "jobpulse-extension", type: "AUTO_APPLY_PONG" },
      window.location.origin
    );
    return;
  }

  if (event.data.type === "AUTO_APPLY_START") {
    let token = null;
    try {
      const authState = JSON.parse(localStorage.getItem("auth-storage") || "{}");
      token = authState.state?.token ?? null;
    } catch (error) {
      console.error("Could not read the JobPulse sign-in state:", error);
    }

    chrome.runtime
      .sendMessage({
        type: "START_AUTO_APPLY",
        payload: { ...event.data.payload, token },
      })
      .then((result) => {
        window.postMessage(
          {
            source: "jobpulse-extension",
            type: "AUTO_APPLY_START_RESULT",
            requestId: event.data.requestId,
            result,
          },
          window.location.origin
        );
      })
      .catch((error) => {
        console.error("JobPulse extension could not start application:", error);
        window.postMessage(
          {
            source: "jobpulse-extension",
            type: "AUTO_APPLY_START_RESULT",
            requestId: event.data.requestId,
            result: {
              ok: false,
              message: "The JobPulse extension could not start the application.",
            },
          },
          window.location.origin
        );
      });
  }
});

const API_BASE_URL =
  window.location.hostname === "localhost" ||
  window.location.hostname === "127.0.0.1"
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : "https://jobpulse-api-5zhn.onrender.com";

let lastAuthSignature = null;

function syncAutoApplyAuth() {
  let token = null;
  try {
    const authState = JSON.parse(localStorage.getItem("auth-storage") || "{}");
    token = authState.state?.token ?? null;
  } catch (error) {
    console.error("Could not read the JobPulse sign-in state:", error);
  }

  const signature = `${API_BASE_URL}:${token ?? ""}`;
  if (signature === lastAuthSignature) return;
  lastAuthSignature = signature;

  chrome.runtime
    .sendMessage({
      type: "UPDATE_AUTO_APPLY_AUTH",
      payload: { apiBaseUrl: API_BASE_URL, token },
    })
    .catch((error) => {
      console.error("Could not sync JobPulse auto-apply sign-in state:", error);
    });
}

syncAutoApplyAuth();
window.setInterval(syncAutoApplyAuth, 10000);

chrome.runtime.onMessage.addListener((message) => {
  if (message?.type === "AUTO_APPLY_REPORT") {
    window.postMessage(
      {
        source: "jobpulse-extension",
        type: "AUTO_APPLY_REPORT",
        result: message.result,
      },
      window.location.origin
    );
  }
});
