const ACTIVE_APPLICATION_KEY = "jobpulse-active-application";
const AUTO_APPLY_AUTH_KEY = "jobpulse-auto-apply-auth";
const AUTO_APPLY_POLL_ALARM = "jobpulse-auto-apply-poll";
const AUTO_APPLY_POLL_MINUTES = 1;

const SUPPORTED_HOSTS = [
  "linkedin.com",
  "afriworket.com",
  "hahu.jobs",
  "ethiojobs.net",
  "ethiojobs.org.et",
  "ethiojobs.info",
  "ethiongojobs.com",
];

const JOBPULSE_URL_PATTERNS = [
  "https://job-pulse-five.vercel.app/*",
  "http://localhost:5173/*",
  "http://127.0.0.1:5173/*",
];

let applicationStarting = false;
let lastQueueError = null;

function validApiUrl(value) {
  try {
    const url = new URL(value);
    const isLocal =
      url.hostname === "localhost" || url.hostname === "127.0.0.1";
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
      return null;
    }

    return (
      (url.protocol === "https:" || (isLocal && url.protocol === "http:")) &&
      (url.hostname === "jobpulse-api-5zhn.onrender.com" || isLocal)
    )
      ? url.origin
      : null;
  } catch {
    return null;
  }
}

async function loadApplicationProfile(apiBaseUrl, token) {
  const headers = {
    Accept: "application/json",
    Authorization: `Bearer ${token}`,
  };
  const profileResponse = await fetch(`${apiBaseUrl}/api/profile`, { headers });
  if (profileResponse.status === 401) {
    throw new Error("Sign in to JobPulse again before starting an application.");
  }
  if (!profileResponse.ok) {
    throw new Error("Could not load your JobPulse profile.");
  }

  const user = await profileResponse.json();
  if (!user.profile?.resume_path) {
    throw new Error("Upload a CV to your JobPulse profile before applying.");
  }

  const resumeResponse = await fetch(`${apiBaseUrl}/api/profile/resume`, {
    headers,
  });
  if (!resumeResponse.ok) {
    const errorBody = await resumeResponse.json().catch(() => null);
    const detail =
      typeof errorBody?.message === "string" ? `: ${errorBody.message}` : "";
    throw new Error(
      `Could not download your saved CV from JobPulse (HTTP ${resumeResponse.status})${detail}`
    );
  }

  const bytes = new Uint8Array(await resumeResponse.arrayBuffer());
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }

  return {
    profile: {
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.profile?.phone,
      skills: Array.isArray(user.skills)
        ? user.skills
            .map((skill) => (typeof skill === "string" ? skill : skill.name))
            .filter(Boolean)
        : [],
      ...user.profile,
    },
    resume: {
      base64: btoa(binary),
      filename:
        resumeResponse.headers
          .get("content-disposition")
          ?.match(/filename="?([^";]+)"?/i)?.[1] ?? "resume.pdf",
      contentType:
        resumeResponse.headers.get("content-type") ?? "application/pdf",
    },
  };
}

function isSupportedHost(hostname) {
  return SUPPORTED_HOSTS.some(
    (host) => hostname === host || hostname.endsWith(`.${host}`)
  );
}

function isAllowedApplicationUrl(value) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      isSupportedHost(url.hostname)
    );
  } catch {
    return false;
  }
}

function isJobPulseSender(sender) {
  try {
    const url = new URL(sender.url);
    return (
      url.hostname === "job-pulse-five.vercel.app" ||
      url.hostname === "localhost" ||
      url.hostname === "127.0.0.1"
    );
  } catch {
    return false;
  }
}

async function updateAutoApplyAuth(apiBaseUrl, token) {
  const validBaseUrl = validApiUrl(apiBaseUrl);
  if (!validBaseUrl || typeof token !== "string" || token.length === 0) {
    await chrome.storage.session.remove(AUTO_APPLY_AUTH_KEY);
    await chrome.alarms.clear(AUTO_APPLY_POLL_ALARM);
    return;
  }

  const current = await chrome.storage.session.get(AUTO_APPLY_AUTH_KEY);
  const auth = { apiBaseUrl: validBaseUrl, token };
  await chrome.storage.session.set({ [AUTO_APPLY_AUTH_KEY]: auth });
  await chrome.alarms.create(AUTO_APPLY_POLL_ALARM, {
    periodInMinutes: AUTO_APPLY_POLL_MINUTES,
  });

  if (
    current[AUTO_APPLY_AUTH_KEY]?.apiBaseUrl !== auth.apiBaseUrl ||
    current[AUTO_APPLY_AUTH_KEY]?.token !== auth.token
  ) {
    void pollAutoApplyQueue();
  }
}

async function authenticatedRequest(auth, path, options = {}) {
  return fetch(`${auth.apiBaseUrl}${path}`, {
    ...options,
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${auth.token}`,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
}

async function saveAutoApplyResult(auth, attemptId, result) {
  const body = {
    status: result.status,
    site: result.site,
    message: result.message,
  };
  if (Array.isArray(result.filledFields)) {
    body.filled_fields = result.filledFields;
  }

  const response = await authenticatedRequest(
    auth,
    `/api/auto-apply/attempts/${attemptId}/result`,
    {
      method: "POST",
      body: JSON.stringify(body),
    }
  );
  if (!response.ok) {
    throw new Error(`Could not save application result (${response.status}).`);
  }
}

async function pollAutoApplyQueue() {
  if (applicationStarting) return;

  const [authResult, activeResult] = await Promise.all([
    chrome.storage.session.get(AUTO_APPLY_AUTH_KEY),
    chrome.storage.session.get(ACTIVE_APPLICATION_KEY),
  ]);
  const auth = authResult[AUTO_APPLY_AUTH_KEY];
  if (!auth || activeResult[ACTIVE_APPLICATION_KEY]) return;

  applicationStarting = true;
  let attempt;
  let job;
  let tabId;

  try {
    const nextResponse = await authenticatedRequest(auth, "/api/auto-apply/next");
    if (nextResponse.status === 401) {
      await updateAutoApplyAuth(auth.apiBaseUrl, null);
      return;
    }
    if (!nextResponse.ok) {
      throw new Error(`Could not check matching job alerts (${nextResponse.status}).`);
    }
    lastQueueError = null;

    const next = await nextResponse.json();
    if (!next.job) return;
    job = next.job;

    const startResponse = await authenticatedRequest(
      auth,
      "/api/auto-apply/attempts",
      {
        method: "POST",
        body: JSON.stringify({ job_listing_id: job.id }),
      }
    );
    if (startResponse.status === 409 || startResponse.status === 429) return;
    if (startResponse.status === 401) {
      await updateAutoApplyAuth(auth.apiBaseUrl, null);
      return;
    }
    if (!startResponse.ok) {
      throw new Error(`Could not start matching application (${startResponse.status}).`);
    }

    const started = await startResponse.json();
    attempt = started.attempt;
    job = started.job ?? job;
    if (!isAllowedApplicationUrl(job.url)) {
      const report = {
        status: "blocked",
        job,
        message:
          "This alert matched a job on an unsupported or insecure application site. No application was opened.",
      };
      await saveAutoApplyResult(auth, attempt.id, report);
      await notifyJobPulseTabs(report);
      return;
    }

    const applicationProfile = await loadApplicationProfile(
      auth.apiBaseUrl,
      auth.token
    );
    const tab = await chrome.tabs.create({ url: "about:blank", active: false });
    if (typeof tab.id !== "number") {
      throw new Error("Could not create an application tab.");
    }
    tabId = tab.id;

    await chrome.storage.session.set({
      [ACTIVE_APPLICATION_KEY]: {
        tabId,
        job,
        ...applicationProfile,
        autoApplyAttemptId: attempt.id,
        automated: true,
      },
    });
    await chrome.tabs.update(tabId, { url: new URL(job.url).href });
  } catch (error) {
    console.error("Could not process an alert-matched application:", error);
    const message =
      error instanceof Error
        ? error.message
        : "The extension could not process matching job alerts.";
    if (attempt?.id) {
      try {
        await saveAutoApplyResult(auth, attempt.id, {
          status: "failed",
          message,
        });
      } catch (reportError) {
        console.error("Could not report the failed auto-application:", reportError);
      }
    }
    if (typeof tabId === "number") {
      await chrome.storage.session.remove(ACTIVE_APPLICATION_KEY);
      await chrome.tabs.remove(tabId).catch(() => undefined);
    }
    if (lastQueueError !== message) {
      await notifyJobPulseTabs({
        status: "failed",
        job,
        message,
      });
      lastQueueError = message;
    }
  } finally {
    applicationStarting = false;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "UPDATE_AUTO_APPLY_AUTH") {
    if (!isJobPulseSender(sender)) {
      sendResponse({ ok: false });
      return false;
    }

    updateAutoApplyAuth(
      message.payload?.apiBaseUrl,
      message.payload?.token
    )
      .then(() => sendResponse({ ok: true }))
      .catch((error) => {
        console.error("Could not update JobPulse auto-apply sign-in state:", error);
        sendResponse({ ok: false });
      });
    return true;
  }

  if (message?.type === "START_AUTO_APPLY") {
    if (!isJobPulseSender(sender)) {
      sendResponse({ ok: false, message: "Start applications from JobPulse." });
      return false;
    }

    let targetUrl;
    const apiBaseUrl = validApiUrl(message.payload?.apiBaseUrl);
    try {
      targetUrl = new URL(message.payload?.job?.url);
    } catch {
      sendResponse({ ok: false, message: "The job link is invalid." });
      return false;
    }

    if (
      targetUrl.protocol !== "https:" ||
      targetUrl.username ||
      targetUrl.password ||
      (targetUrl.port && targetUrl.port !== "443") ||
      !isSupportedHost(targetUrl.hostname) ||
      !apiBaseUrl ||
      !message.payload?.token
    ) {
      sendResponse({
        ok: false,
        message:
          "This job link is not supported, or you are not signed in to JobPulse.",
      });
      return false;
    }

    if (applicationStarting) {
      sendResponse({
        ok: false,
        message: "Another application is already being prepared.",
      });
      return false;
    }

    const auth = { apiBaseUrl, token: message.payload.token };
    applicationStarting = true;
    (async () => {
      let tabId;
      let attempt;
      try {
        await updateAutoApplyAuth(apiBaseUrl, message.payload.token);
        const existing = await chrome.storage.session.get(
          ACTIVE_APPLICATION_KEY
        );
        if (existing[ACTIVE_APPLICATION_KEY]) {
          sendResponse({
            ok: false,
            message:
              "Finish or close the current application tab before starting another.",
          });
          return;
        }

        const startResponse = await authenticatedRequest(
          auth,
          "/api/auto-apply/manual-attempts",
          {
            method: "POST",
            body: JSON.stringify({
              job_listing_id: message.payload.job.id,
            }),
          }
        );
        if (startResponse.status === 401) {
          await updateAutoApplyAuth(apiBaseUrl, null);
          throw new Error("Sign in to JobPulse again before starting an application.");
        }
        const started = await startResponse.json();
        if (!startResponse.ok) {
          throw new Error(
            started.message || `Could not create application history (${startResponse.status}).`
          );
        }
        attempt = started.attempt;
        const job = started.job ?? message.payload.job;
        if (!isAllowedApplicationUrl(job.url)) {
          const result = {
            status: "blocked",
            site: targetUrl.hostname,
            message: "The job link changed to an unsupported or insecure application site. No application was opened.",
          };
          await saveAutoApplyResult(auth, attempt.id, result);
          sendResponse({ ok: false, message: result.message });
          return;
        }

        const tab = await chrome.tabs.create({
          url: "about:blank",
          active: true,
        });
        if (typeof tab.id !== "number") {
          throw new Error("Could not create an application tab.");
        }
        tabId = tab.id;
        await chrome.storage.session.set({
          [ACTIVE_APPLICATION_KEY]: {
            tabId,
            job,
            autoApplyAttemptId: attempt.id,
            automated: false,
          },
        });

        const applicationProfile = await loadApplicationProfile(
          apiBaseUrl,
          message.payload.token
        );

        await chrome.storage.session.set({
          [ACTIVE_APPLICATION_KEY]: {
            tabId,
            job,
            autoApplyAttemptId: attempt.id,
            automated: false,
            ...applicationProfile,
          },
        });
        await chrome.tabs.update(tabId, { url: new URL(job.url).href });
        sendResponse({
          ok: true,
          message: "Application opened. The extension will report its result on the job site.",
        });
      } catch (error) {
        console.error("Could not start JobPulse application:", error);
        const errorMessage =
          error instanceof Error
            ? error.message
            : "Could not open the application page.";
        if (attempt?.id) {
          try {
            await saveAutoApplyResult(auth, attempt.id, {
              status: "failed",
              message: errorMessage,
            });
          } catch (reportError) {
            console.error("Could not report the failed manual application:", reportError);
          }
        }
        sendResponse({
          ok: false,
          message: errorMessage,
        });
        if (typeof tabId === "number") {
          await chrome.storage.session.remove(ACTIVE_APPLICATION_KEY);
          await chrome.tabs.remove(tabId).catch(() => undefined);
        }
      } finally {
        applicationStarting = false;
      }
    })();

    return true;
  }

  if (message?.type === "INSPECT_AUTO_APPLY_PAGE") {
    const tabId = sender.tab?.id;
    let senderHost;
    try {
      senderHost = new URL(sender.url).hostname;
    } catch {
      sendResponse({ ok: false, message: "Page inspection is only available on a supported job site." });
      return false;
    }

    if (
      typeof tabId !== "number" ||
      sender.frameId !== 0 ||
      !isSupportedHost(senderHost) ||
      !message.page ||
      JSON.stringify(message.page).length > 60000
    ) {
      sendResponse({ ok: false, message: "The page inspection request was invalid." });
      return false;
    }

    void (async () => {
      const activeResult = await chrome.storage.session.get(
        ACTIVE_APPLICATION_KEY
      );
      const active = activeResult[ACTIVE_APPLICATION_KEY];
      if (active?.tabId !== tabId) {
        sendResponse({
          ok: false,
          message: "Start the application from JobPulse before inspecting a page.",
        });
        return;
      }

      if ((active.aiInspectionCount ?? 0) >= 3) {
        sendResponse({
          ok: false,
          message: "The page inspection limit was reached for this application.",
        });
        return;
      }

      const authResult = await chrome.storage.session.get(AUTO_APPLY_AUTH_KEY);
      const auth = authResult[AUTO_APPLY_AUTH_KEY];
      if (!auth) {
        sendResponse({
          ok: false,
          message: "Sign in to JobPulse before using AI page inspection.",
        });
        return;
      }

      await chrome.storage.session.set({
        [ACTIVE_APPLICATION_KEY]: {
          ...active,
          aiInspectionCount: (active.aiInspectionCount ?? 0) + 1,
        },
      });

      const response = await authenticatedRequest(
        auth,
        "/api/auto-apply/inspect-page",
        {
          method: "POST",
          body: JSON.stringify({ page: message.page }),
        }
      );
      const body = await response.json().catch(() => null);
      if (!response.ok) {
        sendResponse({
          ok: false,
          message:
            typeof body?.message === "string"
              ? body.message
              : `AI page inspection failed (HTTP ${response.status}).`,
        });
        return;
      }
      if (!body?.analysis || typeof body.analysis !== "object") {
        sendResponse({
          ok: false,
          message: "The AI page inspection returned an invalid response.",
        });
        return;
      }

      sendResponse({ ok: true, analysis: body.analysis });
    })().catch((error) => {
      console.error("Could not inspect the job application page:", error);
      sendResponse({
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : "AI page inspection failed.",
      });
    });
    return true;
  }

  if (message?.type === "MARK_AUTO_APPLY_ACTION_ATTEMPTED") {
    const tabId = sender.tab?.id;
    let senderHost;
    try {
      senderHost = new URL(sender.url).hostname;
    } catch {
      sendResponse({ ok: false, message: "Could not safely track this action." });
      return false;
    }

    if (
      typeof tabId !== "number" ||
      sender.frameId !== 0 ||
      !isSupportedHost(senderHost)
    ) {
      sendResponse({ ok: false, message: "Could not safely track this action." });
      return false;
    }

    chrome.storage.session
      .get(ACTIVE_APPLICATION_KEY)
      .then(async (result) => {
        const active = result[ACTIVE_APPLICATION_KEY];
        if (active?.tabId !== tabId || active.aiActionAttempted) {
          sendResponse({
            ok: false,
            message: "An application action was already attempted.",
          });
          return;
        }
        await chrome.storage.session.set({
          [ACTIVE_APPLICATION_KEY]: {
            ...active,
            aiActionAttempted: true,
          },
        });
        sendResponse({ ok: true });
      })
      .catch((error) => {
        console.error("Could not track the application action:", error);
        sendResponse({
          ok: false,
          message: "Could not safely track the application action.",
        });
      });
    return true;
  }

  if (message?.type === "GET_AUTO_APPLY_CONTEXT") {
    const tabId = sender.tab?.id;
    if (typeof tabId !== "number") {
      sendResponse({ context: null });
      return false;
    }

    chrome.storage.session
      .get(ACTIVE_APPLICATION_KEY)
      .then((result) => {
        const active = result[ACTIVE_APPLICATION_KEY];
        sendResponse({
          context: active?.tabId === tabId ? active : null,
        });
      })
      .catch((error) => {
        console.error("Could not load JobPulse application context:", error);
        sendResponse({ context: null });
      });
    return true;
  }

  if (message?.type === "MARK_AUTO_APPLY_SUBMITTED") {
    const tabId = sender.tab?.id;
    if (typeof tabId !== "number") {
      sendResponse({ ok: false });
      return false;
    }

    const key = ACTIVE_APPLICATION_KEY;
    chrome.storage.session
      .get(key)
      .then(async (result) => {
        const context = result[key];
        if (!context || context.tabId !== tabId) {
          sendResponse({ ok: false });
          return;
        }
        await chrome.storage.session.set({
          [key]: {
            ...context,
            submitted: true,
            filledFields: message.filledFields ?? context.filledFields ?? [],
          },
        });
        sendResponse({ ok: true });
      })
      .catch((error) => {
        console.error("Could not update JobPulse application state:", error);
        sendResponse({ ok: false });
      });
    return true;
  }

  if (message?.type === "REPORT_AUTO_APPLY_RESULT") {
    const tabId = sender.tab?.id;
    if (typeof tabId === "number") {
      void (async () => {
        const activeResult = await chrome.storage.session.get(
          ACTIVE_APPLICATION_KEY
        );
        const active = activeResult[ACTIVE_APPLICATION_KEY];
        if (active?.tabId !== tabId) return;

        await chrome.storage.session.set({
          [ACTIVE_APPLICATION_KEY]: {
            ...active,
            lastStatus: message.result?.status,
            filledFields:
              message.result?.filledFields ?? active.filledFields ?? [],
          },
        });

        if (active.autoApplyAttemptId) {
          const authResult = await chrome.storage.session.get(AUTO_APPLY_AUTH_KEY);
          const auth = authResult[AUTO_APPLY_AUTH_KEY];
          if (auth) {
            try {
              await saveAutoApplyResult(auth, active.autoApplyAttemptId, {
                ...message.result,
                filledFields:
                  message.result?.filledFields ?? active.filledFields ?? [],
              });
            } catch (error) {
              console.error("Could not save the application result:", error);
            }
          }
        }

        if (["blocked", "failed"].includes(message.result?.status)) {
          await chrome.tabs.update(tabId, { active: true }).catch((error) => {
            console.error("Could not focus the blocked application tab:", error);
          });
        }

        await notifyJobPulseTabs(message.result);
        if (
          ["submitted", "submitted_unverified", "failed"].includes(
            message.result?.status
          )
        ) {
          await chrome.storage.session.remove(ACTIVE_APPLICATION_KEY);
        }
      })().catch((error) => {
        console.error("Could not save the application result:", error);
      });
    }
    return false;
  }

});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === AUTO_APPLY_POLL_ALARM) {
    void pollAutoApplyQueue();
  }
});

async function notifyJobPulseTabs(result) {
  const tabs = await chrome.tabs.query({ url: JOBPULSE_URL_PATTERNS });
  const publicResult = { ...result };
  delete publicResult.filledFields;
  await Promise.all(
    tabs
      .filter((tab) => typeof tab.id === "number")
      .map((tab) =>
        chrome.tabs
          .sendMessage(tab.id, { type: "AUTO_APPLY_REPORT", result: publicResult })
          .catch(() => undefined)
      )
  );
}

chrome.tabs.onRemoved.addListener((tabId) => {
  void (async () => {
    const result = await chrome.storage.session.get(ACTIVE_APPLICATION_KEY);
    if (result[ACTIVE_APPLICATION_KEY]?.tabId === tabId) {
      const active = result[ACTIVE_APPLICATION_KEY];
      await chrome.storage.session.remove(ACTIVE_APPLICATION_KEY);
      if (active.autoApplyAttemptId && active.lastStatus !== "blocked") {
        const authResult = await chrome.storage.session.get(AUTO_APPLY_AUTH_KEY);
        const auth = authResult[AUTO_APPLY_AUTH_KEY];
        if (auth) {
          try {
            await saveAutoApplyResult(auth, active.autoApplyAttemptId, {
              status: "failed",
              message: "The application tab was closed before a result was recorded.",
              filledFields: active.filledFields ?? [],
            });
          } catch (error) {
            console.error("Could not report the closed application tab:", error);
          }
        }
      }
      void pollAutoApplyQueue();
    }
  })().catch((error) => {
    console.error("Could not clear closed application context:", error);
  });
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url || !tab.url?.startsWith("https://")) return;

  void (async () => {
    const key = ACTIVE_APPLICATION_KEY;
    const result = await chrome.storage.session.get(key);
    const context = result[key];
    if (
      !context ||
      context.tabId !== tabId ||
      isSupportedHost(new URL(tab.url).hostname)
    ) {
      return;
    }

    const report = {
      status: "blocked",
      job: context.job,
      filledFields: context.filledFields ?? [],
      message:
        "The job site redirected to an unsupported application provider. Continue manually; no automatic submission was attempted there.",
    };
    if (context.autoApplyAttemptId) {
      const authResult = await chrome.storage.session.get(AUTO_APPLY_AUTH_KEY);
      const auth = authResult[AUTO_APPLY_AUTH_KEY];
      if (auth) {
        try {
          await saveAutoApplyResult(auth, context.autoApplyAttemptId, report);
        } catch (error) {
          console.error("Could not save the unsupported-provider result:", error);
        }
      }
    }
    await notifyJobPulseTabs(report);
    await chrome.storage.session.remove(key);
  })().catch((error) => {
    console.error("Could not report an unsupported application redirect:", error);
  });
});
