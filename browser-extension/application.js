const SITE_NAMES = [
  { host: "linkedin.com", name: "LinkedIn" },
  { host: "afriworket.com", name: "Afriwork" },
  { host: "hahu.jobs", name: "HahuJobs" },
  { host: "ethiojobs.net", name: "EthioJobs.net" },
  { host: "ethiojobs.org.et", name: "EthioJobs.org.et" },
  { host: "ethiojobs.info", name: "EthioJobs.info" },
  { host: "ethiongojobs.com", name: "Ethio NGO Jobs" },
];

const FORM_WAIT_MS = 1200;
const valueForField = globalThis.JobPulseProfileMapping.valueForField;

function matchingSite() {
  return SITE_NAMES.find(
    ({ host }) =>
      location.hostname === host || location.hostname.endsWith(`.${host}`)
  );
}

function showStatus(message, kind = "info", onRetry = null) {
  let host = document.getElementById("jobpulse-auto-apply-host");
  if (!host) {
    host = document.createElement("div");
    host.id = "jobpulse-auto-apply-host";
    host.style.cssText =
      "position:fixed;right:20px;bottom:20px;z-index:2147483647";
    document.documentElement.appendChild(host);
  }

  const root = host.shadowRoot || host.attachShadow({ mode: "open" });
  root.innerHTML = `
    <style>
      .card{width:320px;padding:16px;border:1px solid #334155;border-radius:14px;
        background:#0f172a;color:#e2e8f0;font:14px/1.5 system-ui,sans-serif;
        box-shadow:0 12px 40px #02061799}
      .title{margin:0 0 6px;font-size:14px;font-weight:700;color:#fff}
      .message{margin:0;color:#cbd5e1}
      .${kind}{color:${kind === "blocked" ? "#fda4af" : kind === "success" ? "#6ee7b7" : "#cbd5e1"}}
      .retry{margin-top:12px;padding:8px 11px;border:1px solid #475569;border-radius:8px;
        background:#1e293b;color:#e2e8f0;font:600 12px system-ui,sans-serif;cursor:pointer}
    </style>
    <section class="card" role="status" aria-live="polite">
      <h2 class="title">JobPulse Auto Apply</h2>
      <p class="message ${kind}">${escapeHtml(message)}</p>
      ${onRetry ? '<button class="retry" type="button">Retry after fixing</button>' : ""}
    </section>
  `;
  if (onRetry) root.querySelector(".retry")?.addEventListener("click", onRetry);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };
    return entities[character];
  });
}

function visible(element) {
  return Boolean(element && element.getClientRects().length);
}

function pageText() {
  if (typeof document.body?.innerText === "string" && document.body.innerText.trim()) {
    return document.body.innerText;
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const text = [];
  while (walker.nextNode()) {
    const element = walker.currentNode.parentElement;
    if (element && visible(element)) text.push(walker.currentNode.nodeValue ?? "");
  }
  return text.join(" ");
}

function normalized(value) {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function fieldLabel(field) {
  const labels = Array.from(field.labels ?? [])
    .map((label) => label.innerText || label.textContent || "")
    .join(" ");
  return [
      labels,
      field.getAttribute("aria-label"),
      field.getAttribute("name"),
      field.id,
      field.getAttribute("placeholder"),
    ]
      .filter(Boolean)
      .map(normalized)
      .filter((value, index, values) => values.indexOf(value) === index)
      .join(" ");
}

function fieldHistoryLabel(field) {
  const label = Array.from(field.labels ?? [])
    .map((item) => item.innerText || item.textContent || "")
    .map((value) => value.trim())
    .filter(Boolean)
    .join(" ");

  return (
    label ||
    field.getAttribute("aria-label") ||
    field.getAttribute("placeholder") ||
    field.getAttribute("name") ||
    field.id ||
    "Application field"
  );
}

function pageIsBlocked() {
  const bodyText = normalized(pageText());
  const captcha =
    Array.from(
      document.querySelectorAll(
        'iframe[src*="captcha"], iframe[src*="recaptcha"], iframe[src*="hcaptcha"], [id*="captcha" i], [class*="captcha" i]'
      )
    ).some(visible) ||
    /\b(verify (that )?you are human|complete (the )?captcha|i am not a robot|human verification)\b/.test(
      bodyText
    );
  if (captcha) return "A CAPTCHA or human verification is required. Complete it manually; JobPulse will not bypass it.";

  if (
    /\b(one time password|verification code|enter otp|two factor authentication|2fa)\b/.test(
      bodyText
    )
  ) {
    return "This site requires a verification code. Complete sign-in manually, then restart from JobPulse.";
  }

  if (/\b(access denied|temporarily blocked|unusual activity detected)\b/.test(bodyText)) {
    return "The site blocked this application attempt. Try again later or continue manually.";
  }

  if (
    Array.from(document.querySelectorAll('input[type="password"]')).some(visible)
  ) {
    return "Sign in to this job site manually, then restart the application from JobPulse.";
  }

  return null;
}

function suitableForms() {
  return Array.from(document.forms).filter((form) => {
    if (!visible(form)) return false;
    const fields = Array.from(form.querySelectorAll("input,textarea,select")).filter(
      visible
    );
    const hasApplicantField = fields.some((field) =>
      /\b(email|first name|last name|full name|applicant|resume|cv)\b/.test(
        fieldLabel(field)
      )
    );
    const hasApplyAction = Array.from(
      form.querySelectorAll('button[type="submit"],input[type="submit"]')
    ).some((button) =>
      /\b(apply|submit|send application)\b/.test(
        normalized(button.innerText || button.value || button.getAttribute("aria-label"))
      )
    );

    return hasApplicantField || hasApplyAction;
  });
}

function inspectPageWithoutForm(site) {
  const title =
    document.querySelector("main h1, h1")?.textContent?.trim() ||
    document.title ||
    "this job page";
  const applyControl = Array.from(
    document.querySelectorAll(
      'button,a,[role="button"],.job-detail-header-apply-now'
    )
  ).find(
    (element) =>
      visible(element) &&
      normalized(element.innerText || element.textContent) === "apply now"
  );
  const instructions =
    site.host === "ethiojobs.net"
      ? document.querySelector("#how-to-apply-section")
      : null;
  const instructionsText = (
    instructions?.innerText ||
    instructions?.textContent ||
    ""
  )
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^How To Apply\s*/i, "");

  if (instructionsText) {
    const excerpt =
      instructionsText.length > 280
        ? `${instructionsText.slice(0, 277).trimEnd()}...`
        : instructionsText;
    const requiresManualContact =
      /\b(email|in person|telephone|phone|mail|submit (?:your )?cv|send (?:your )?cv)\b/i.test(
        instructionsText
      );

    return {
      message: requiresManualContact
        ? `Page inspection: "${title}" has no visible online application form. EthioJobs' How To Apply section says: "${excerpt}" JobPulse cannot email or deliver documents, so follow those instructions manually.`
        : `Page inspection: "${title}" has no visible application form. EthioJobs' How To Apply section says: "${excerpt}" Open the site's Apply Now action, then retry if an online form appears.`,
      canRetry: !requiresManualContact,
    };
  }

  return {
    message: applyControl
      ? `Page inspection: "${title}" has an Apply Now action, but no application form is open. Click Apply Now on the page; then retry if a supported form appears.`
      : `Page inspection: "${title}" has no supported application form. Open the site's application form, then retry.`,
    canRetry: true,
  };
}

function setFieldValue(field, value) {
  if (!value || field.disabled || field.readOnly || field.value) return false;
  if (
    field instanceof HTMLInputElement &&
    (field.type === "checkbox" || field.type === "radio")
  ) {
    return false;
  }

  if (field instanceof HTMLSelectElement) {
    const option = Array.from(field.options).find((candidate) =>
      normalized(candidate.textContent).includes(normalized(value))
    );
    if (!option) return false;
    field.value = option.value;
  } else {
    const prototype =
      field instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(prototype, "value")?.set;
    if (setter) setter.call(field, value);
    else field.value = value;
  }

  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function attachResume(field, resume) {
  if (!resume?.base64 || field.files?.length) return false;
  const bytes = Uint8Array.from(atob(resume.base64), (character) =>
    character.charCodeAt(0)
  );
  const file = new File([bytes], resume.filename || "resume.pdf", {
    type: resume.contentType || "application/pdf",
  });
  const transfer = new DataTransfer();
  transfer.items.add(file);
  field.files = transfer.files;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function findSubmitButton(form) {
  return Array.from(
    form.querySelectorAll('button[type="submit"],input[type="submit"]')
  ).find((button) =>
    /\b(submit application|send application|submit|apply now)\b/.test(
      normalized(button.innerText || button.value || button.getAttribute("aria-label"))
    )
  );
}

function requiredFieldsMissing(form) {
  return Array.from(form.querySelectorAll(":required"))
    .filter(visible)
    .filter((field) => {
      if (field instanceof HTMLInputElement && field.type === "checkbox") {
        return !field.checked;
      }
      if (field instanceof HTMLInputElement && field.type === "file") {
        return !field.files?.length;
      }
      return !String(field.value ?? "").trim();
    });
}

function hasSubmissionConfirmation() {
  const bodyText = normalized(pageText());
  return /\b(application submitted|successfully submitted|application received|thank you for applying|we received your application)\b/.test(
    bodyText
  );
}

async function reportResult(result, job, onRetry = null, filledFields = []) {
  const report = { ...result, job, filledFields };
  showStatus(
    report.message,
    report.status === "blocked" ? "blocked" : "success",
    onRetry
  );
  await chrome.runtime.sendMessage({
    type: "REPORT_AUTO_APPLY_RESULT",
    result: report,
  });
}

async function runApplication(context, site) {
  const filledFields = [...(context.filledFields ?? [])];

  if (context.submitted) {
    await new Promise((resolve) => window.setTimeout(resolve, 1200));
    await reportResult(
      hasSubmissionConfirmation()
        ? {
            status: "submitted",
            site: site.name,
            message: `The site confirmed your application was submitted on ${site.name}.`,
          }
        : {
            status: "submitted_unverified",
            site: site.name,
            message: "The submit action was sent, but the site did not show a confirmation. Check your account before applying again.",
          },
      context.job,
      null,
      context.filledFields ?? []
    );
    return;
  }

  const blockedReason = pageIsBlocked();
  if (blockedReason) {
    await reportResult(
      { status: "blocked", site: site.name, message: blockedReason },
      context.job,
      () => runApplication({ ...context, filledFields }, site),
      filledFields
    );
    return;
  }

  const forms = suitableForms();
  if (forms.length !== 1) {
    const inspection =
      forms.length === 0 ? inspectPageWithoutForm(site) : null;
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message: inspection
          ? inspection.message
          : "More than one possible application form was found. To avoid submitting the wrong form, continue manually.",
      },
      context.job,
      inspection?.canRetry
        ? () => runApplication({ ...context, filledFields }, site)
        : null,
      filledFields
    );
    return;
  }

  const form = forms[0];
  const fields = Array.from(form.querySelectorAll("input,textarea,select")).filter(
    visible
  );
  let hasResumeField = false;

  for (const field of fields) {
    const label = fieldLabel(field);
    if (field instanceof HTMLInputElement && field.type === "password") {
      await reportResult(
        {
          status: "blocked",
          site: site.name,
          message: "A password field was found. Sign in manually; JobPulse never handles job-site passwords.",
        },
        context.job,
        () => runApplication({ ...context, filledFields }, site),
        filledFields
      );
      return;
    }

    if (field instanceof HTMLInputElement && field.type === "file") {
      if (/\b(resume|cv|curriculum vitae)\b/.test(label)) {
        hasResumeField = true;
        if (attachResume(field, context.resume)) {
          filledFields.push({
            label: fieldHistoryLabel(field),
            name: field.getAttribute("name") || field.id || null,
            value: context.resume.filename || "resume.pdf",
          });
        }
      }
      continue;
    }

    const value = valueForField(label, context.profile, context.job);
    if (
      /\b(cover letter|application statement)\b/.test(label) &&
      context.profile.cover_letter?.trim() &&
      !value
    ) {
      await reportResult(
        {
          status: "blocked",
          site: site.name,
          message:
            "JobPulse could not render your saved cover-letter template. Review its placeholders and saved profile details, then restart the application; nothing was submitted.",
        },
        context.job,
        null,
        filledFields
      );
      return;
    }
    if (value && setFieldValue(field, value)) {
      filledFields.push({
        label: fieldHistoryLabel(field),
        name: field.getAttribute("name") || field.id || null,
        value: String(field.value ?? ""),
      });
    }
  }

  if (!hasResumeField) {
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message: "No CV upload field was found. To ensure your CV is included, the application was not submitted.",
      },
      context.job,
      () => runApplication({ ...context, filledFields }, site),
      filledFields
    );
    return;
  }

  const missing = requiredFieldsMissing(form);
  if (missing.length) {
    const missingLabels = missing
      .slice(0, 4)
      .map((field) => fieldLabel(field) || "an unrecognized required field")
      .join(", ");
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message: `Required information is missing (${missingLabels}). Review the form manually; no application was submitted.`,
      },
      context.job,
      () => runApplication({ ...context, filledFields }, site),
      filledFields
    );
    return;
  }

  const submitButton = findSubmitButton(form);
  if (!submitButton || submitButton.disabled) {
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message: "A supported final submit button was not found. The form was filled but not submitted.",
      },
      context.job,
      () => runApplication({ ...context, filledFields }, site),
      filledFields
    );
    return;
  }

  showStatus(`Submitting your application on ${site.name}...`);
  const submittedState = await chrome.runtime.sendMessage({
    type: "MARK_AUTO_APPLY_SUBMITTED",
    filledFields,
  });
  if (!submittedState?.ok) {
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message: "Could not safely track submission state, so the form was not submitted.",
      },
      context.job,
      () => runApplication({ ...context, filledFields }, site),
      filledFields
    );
    return;
  }
  form.requestSubmit(submitButton);

  window.setTimeout(async () => {
    if (hasSubmissionConfirmation()) {
      await reportResult(
        {
          status: "submitted",
          site: site.name,
          message: `The site confirmed your application was submitted on ${site.name}.`,
        },
        context.job,
        null,
        filledFields
      );
      return;
    }

    await reportResult(
      {
        status: "submitted_unverified",
        site: site.name,
        message: "The submit action was sent, but the site did not show a confirmation. Check your account before applying again.",
      },
      context.job,
      null,
      filledFields
    );
  }, 2500);
}

async function start() {
  const site = matchingSite();
  if (!site) return;

  const response = await chrome.runtime.sendMessage({
    type: "GET_AUTO_APPLY_CONTEXT",
  });
  const context = response?.context;
  if (!context) return;

  showStatus(`Checking the application form on ${site.name}...`);
  await new Promise((resolve) => window.setTimeout(resolve, FORM_WAIT_MS));
  await runApplication(context, site);
}

void start().catch((error) => {
  console.error("JobPulse auto-apply failed:", error);
  showStatus("The application could not be completed. Continue manually.", "blocked");
  void chrome.runtime.sendMessage({
    type: "REPORT_AUTO_APPLY_RESULT",
    result: {
      status: "failed",
      site: matchingSite()?.name ?? "Unknown site",
      message: "The application could not be completed by the extension.",
    },
  });
});
