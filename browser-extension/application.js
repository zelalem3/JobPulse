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

function latestEntry(entries) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  return entries.find((entry) => entry.is_current) ?? entries[entries.length - 1];
}

function formatExperience(entries) {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((entry) =>
      [
        [entry.job_title, entry.company].filter(Boolean).join(" at "),
        [entry.location, entry.employment_type].filter(Boolean).join(" · "),
        [entry.start_date, entry.is_current ? "Present" : entry.end_date]
          .filter(Boolean)
          .join(" - "),
        entry.description,
        ...(Array.isArray(entry.achievements) ? entry.achievements : []),
      ]
        .filter(Boolean)
        .join("\n")
    )
    .filter(Boolean)
    .join("\n\n");
}

function formatEducation(entries) {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((entry) =>
      [
        [entry.degree, entry.field_of_study].filter(Boolean).join(" in "),
        [entry.institution, entry.location].filter(Boolean).join(" · "),
        [entry.start_date, entry.is_current ? "Present" : entry.end_date]
          .filter(Boolean)
          .join(" - "),
        entry.grade,
        entry.description,
      ]
        .filter(Boolean)
        .join("\n")
    )
    .filter(Boolean)
    .join("\n\n");
}

function formatProjects(entries) {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((entry) =>
      [
        [entry.project_name, entry.role].filter(Boolean).join(" - "),
        entry.url,
        Array.isArray(entry.technologies) ? entry.technologies.join(", ") : "",
        entry.description,
      ]
        .filter(Boolean)
        .join("\n")
    )
    .filter(Boolean)
    .join("\n\n");
}

function formatCertifications(entries) {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((entry) =>
      [entry.name, entry.issuer, entry.credential_id, entry.credential_url]
        .filter(Boolean)
        .join(" · ")
    )
    .filter(Boolean)
    .join("\n");
}

function formatLanguages(entries) {
  if (!Array.isArray(entries)) return "";
  return entries
    .map((entry) => [entry.language, entry.proficiency].filter(Boolean).join(" - "))
    .filter(Boolean)
    .join(", ");
}

function formatSalary(profile) {
  const { expected_salary_min: minimum, expected_salary_max: maximum } = profile;
  if (minimum == null && maximum == null) return "";
  const amount =
    minimum != null && maximum != null
      ? `${minimum}-${maximum}`
      : String(minimum ?? maximum);
  const period = {
    yearly: "per year",
    monthly: "per month",
    hourly: "per hour",
  }[profile.salary_period] ?? "";
  return [profile.salary_currency, amount, period].filter(Boolean).join(" ");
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

function setFieldValue(field, value) {
  if (!value || field.disabled || field.readOnly || field.value) return false;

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

function valueForField(label, profile) {
  const nameParts = String(profile.name ?? "").trim().split(/\s+/);
  const firstName = nameParts.shift() ?? "";
  const lastName = nameParts.join(" ");
  const recentExperience = latestEntry(profile.work_experience);
  const recentEducation = latestEntry(profile.education);
  const recentProject = latestEntry(profile.projects);

  if (/\b(first name|firstname|given name)\b/.test(label)) return firstName;
  if (/\b(last name|lastname|family name|surname)\b/.test(label)) return lastName;
  if (/\b(current company|current employer|previous employer|last employer)\b/.test(label)) {
    return recentExperience?.company;
  }
  if (/\b(current job title|previous job title|last job title|position title)\b/.test(label)) {
    return recentExperience?.job_title || profile.headline || profile.role;
  }
  if (/\b(work experience|employment history|professional experience)\b/.test(label)) {
    return formatExperience(profile.work_experience);
  }
  if (/\b(project history|personal projects|project experience|projects portfolio)\b/.test(label)) {
    return formatProjects(profile.projects);
  }
  if (/\b(project url|project link)\b/.test(label)) return recentProject?.url;
  if (/\b(education history|education details)\b/.test(label)) {
    return formatEducation(profile.education);
  }
  if (/\b(school|university|institution)\b/.test(label)) return recentEducation?.institution;
  if (/\b(degree|qualification)\b/.test(label)) {
    return recentEducation?.degree || recentEducation?.field_of_study;
  }
  if (/\b(field of study|major|area of study)\b/.test(label)) {
    return recentEducation?.field_of_study;
  }
  if (/\b(education|academic history)\b/.test(label)) {
    return formatEducation(profile.education);
  }
  if (/\b(certifications|professional certificates|licenses)\b/.test(label)) {
    return formatCertifications(profile.certifications);
  }
  if (/\b(languages|spoken languages)\b/.test(label)) {
    return formatLanguages(profile.languages);
  }
  if (/\b(authorized to work|legally eligible to work|right to work)\b/.test(label)) {
    return profile.authorized_to_work == null
      ? ""
      : profile.authorized_to_work
        ? "Yes"
        : "No";
  }
  if (/\b(visa sponsorship|require sponsorship|sponsorship required)\b/.test(label)) {
    return profile.requires_sponsorship == null
      ? ""
      : profile.requires_sponsorship
        ? "Yes"
        : "No";
  }
  if (/\b(willing to relocate|open to relocation)\b/.test(label)) {
    return profile.willing_to_relocate == null
      ? ""
      : profile.willing_to_relocate
        ? "Yes"
        : "No";
  }
  if (/\b(expected salary|salary expectation|desired salary|salary requirement|compensation)\b/.test(label)) {
    return formatSalary(profile);
  }
  if (/\b(notice period)\b/.test(label)) return profile.notice_period;
  if (/\b(availability|earliest start|available to start)\b/.test(label)) {
    return profile.availability;
  }
  if (/\b(employment type|type of employment)\b/.test(label)) {
    return Array.isArray(profile.employment_types)
      ? profile.employment_types
          .map((type) => type.replaceAll("_", " "))
          .join(", ")
      : "";
  }
  if (/\b(preferred locations|preferred work location)\b/.test(label)) {
    return Array.isArray(profile.preferred_locations)
      ? profile.preferred_locations.join(", ")
      : "";
  }
  if (/\b(cover letter|application statement)\b/.test(label)) {
    return profile.cover_letter;
  }
  if (/\b(company|organization|employer)\b/.test(label)) return "";
  if (/\b(full name|your name|applicant name|^name$)\b/.test(label)) return profile.name;
  if (/\b(email|e mail)\b/.test(label)) return profile.email;
  if (/\b(phone|mobile|telephone)\b/.test(label)) return profile.phone;
  if (/\b(linkedin profile|linkedin url)\b/.test(label)) return profile.linkedin_url;
  if (/\b(github|portfolio|website|personal site)\b/.test(label)) {
    return /\bgithub\b/.test(label)
      ? profile.github_url
      : profile.portfolio_url;
  }
  if (/\b(location|city|address)\b/.test(label)) return profile.location;
  if (/\b(job title|headline|professional title)\b/.test(label)) {
    return profile.headline || profile.role;
  }
  if (/\b(years of experience|experience years)\b/.test(label)) {
    return profile.years_of_experience == null
      ? ""
      : String(profile.years_of_experience);
  }
  if (/\b(skills|technical skills)\b/.test(label)) {
    return Array.isArray(profile.skills) ? profile.skills.join(", ") : "";
  }
  if (/\b(work preference|work arrangement)\b/.test(label)) {
    return profile.work_preference;
  }
  if (/\b(about you|professional summary|profile summary)\b/.test(label)) {
    return profile.bio;
  }
  return "";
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

async function reportResult(result, job, onRetry = null) {
  const report = { ...result, job };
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
      context.job
    );
    return;
  }

  const blockedReason = pageIsBlocked();
  if (blockedReason) {
    await reportResult(
      { status: "blocked", site: site.name, message: blockedReason },
      context.job,
      () => runApplication(context, site)
    );
    return;
  }

  const forms = suitableForms();
  if (forms.length !== 1) {
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message:
          forms.length > 1
            ? "More than one possible application form was found. To avoid submitting the wrong form, continue manually."
            : "No supported application form was found on this page. Continue manually or open the application form and retry.",
      },
      context.job,
      () => runApplication(context, site)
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
        () => runApplication(context, site)
      );
      return;
    }

    if (field instanceof HTMLInputElement && field.type === "file") {
      if (/\b(resume|cv|curriculum vitae)\b/.test(label)) {
        hasResumeField = true;
        attachResume(field, context.resume);
      }
      continue;
    }

    const value = valueForField(label, context.profile);
    if (value) setFieldValue(field, value);
  }

  if (!hasResumeField) {
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message: "No CV upload field was found. To ensure your CV is included, the application was not submitted.",
      },
      context.job,
      () => runApplication(context, site)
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
      () => runApplication(context, site)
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
      () => runApplication(context, site)
    );
    return;
  }

  showStatus(`Submitting your application on ${site.name}...`);
  const submittedState = await chrome.runtime.sendMessage({
    type: "MARK_AUTO_APPLY_SUBMITTED",
  });
  if (!submittedState?.ok) {
    await reportResult(
      {
        status: "blocked",
        site: site.name,
        message: "Could not safely track submission state, so the form was not submitted.",
      },
      context.job,
      () => runApplication(context, site)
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
        context.job
      );
      return;
    }

    await reportResult(
      {
        status: "submitted_unverified",
        site: site.name,
        message: "The submit action was sent, but the site did not show a confirmation. Check your account before applying again.",
      },
      context.job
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
