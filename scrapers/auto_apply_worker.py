from __future__ import annotations

import asyncio
import os
import re
import tempfile
from pathlib import Path
from typing import TYPE_CHECKING, Any, Callable
from urllib.parse import urljoin, urlparse

import requests

if TYPE_CHECKING:
    from playwright.async_api import Page


SITE_HOSTS = {
    "linkedin": ("linkedin.com",),
    "hahu": ("hahu.jobs",),
    "ethiojobs": ("ethiojobs.net", "ethiojobs.org.et", "ethiojobs.info"),
}
MAX_TASKS_PER_RUN = 25
APPLY_ACTION = re.compile(r"\b(apply|submit|send application)\b", re.IGNORECASE)
LOGIN_ACTION = re.compile(r"\b(sign in|log in|login|continue)\b", re.IGNORECASE)
BLOCKED_TEXT = re.compile(
    r"\b(captcha|human verification|verify that you are human|one.time password|"
    r"verification code|two.factor authentication|2fa|access denied|unusual activity)\b",
    re.IGNORECASE,
)


def allowed_url(site: str, url: str) -> bool:
    try:
        parsed = urlparse(url)
        port = parsed.port
    except ValueError:
        return False

    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username is not None
        or parsed.password is not None
        or port not in (None, 443)
    ):
        return False
    host = parsed.hostname.lower().rstrip(".")
    return any(
        host == domain or host.endswith(f".{domain}")
        for domain in SITE_HOSTS.get(site, ())
    )


def _latest_entry(entries: Any) -> dict[str, Any]:
    if not isinstance(entries, list) or not entries:
        return {}
    return next(
        (entry for entry in entries if isinstance(entry, dict) and entry.get("is_current")),
        entries[-1] if isinstance(entries[-1], dict) else {},
    )


def _format_experience(entries: Any) -> str:
    if not isinstance(entries, list):
        return ""
    formatted = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        dates = [entry.get("start_date"), "Present" if entry.get("is_current") else entry.get("end_date")]
        parts = [
            " at ".join(filter(None, (entry.get("job_title"), entry.get("company")))),
            " · ".join(filter(None, (entry.get("location"), entry.get("employment_type")))),
            " - ".join(str(value) for value in dates if value),
            entry.get("description"),
            "\n".join(entry.get("achievements") or []),
        ]
        text = "\n".join(str(part) for part in parts if part)
        if text:
            formatted.append(text)
    return "\n\n".join(formatted)


def _format_education(entries: Any) -> str:
    if not isinstance(entries, list):
        return ""
    formatted = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        qualification = " in ".join(
            filter(None, (entry.get("degree"), entry.get("field_of_study")))
        )
        dates = [entry.get("start_date"), "Present" if entry.get("is_current") else entry.get("end_date")]
        parts = [
            qualification,
            " · ".join(filter(None, (entry.get("institution"), entry.get("location")))),
            " - ".join(str(value) for value in dates if value),
            entry.get("grade"),
            entry.get("description"),
        ]
        text = "\n".join(str(part) for part in parts if part)
        if text:
            formatted.append(text)
    return "\n\n".join(formatted)


def _role_type(job: dict[str, Any]) -> str:
    heading = " ".join(
        str(job.get(key) or "") for key in ("title", "category")
    ).lower()
    details = " ".join(
        str(job.get(key) or "")
        for key in ("description", "requirements", "responsibilities")
    ).lower()
    if re.search(
        r"\b(software|developer|programmer|engineering|engineer|backend|frontend|full.?stack|devops|qa engineer)\b",
        heading + " " + details,
    ):
        return "engineering"
    if re.search(
        r"\b(operations|support|analyst|service desk|customer success|technical assistant)\b",
        heading + " " + details,
    ):
        return "operations"
    return ""


def _render_cover_letter(template: Any, profile: dict[str, Any], job: dict[str, Any]) -> str:
    if not isinstance(template, str) or not template.strip():
        return ""

    experience = _latest_entry(profile.get("work_experience"))
    education = _latest_entry(profile.get("education"))
    skills = ", ".join(str(skill) for skill in profile.get("skills", []) if skill)
    links = "\n".join(
        f"{label}: {profile.get(key)}"
        for label, key in (
            ("GitHub", "github_url"),
            ("Portfolio", "portfolio_url"),
            ("LinkedIn", "linkedin_url"),
        )
        if profile.get(key)
    )
    availability = str(profile.get("availability") or "").strip()
    company = str(job.get("company") or "")
    education_summary = " at ".join(
        filter(
            None,
            (
                education.get("degree") or education.get("field_of_study"),
                education.get("institution"),
            ),
        )
    )
    experience_summary = " at ".join(
        filter(None, (experience.get("job_title"), experience.get("company")))
    )
    profile_summary = profile.get("bio") or " ".join(
        sentence
        for sentence in (
            f"My education includes {education_summary}." if education_summary else "",
            f"My experience includes {experience_summary}." if experience_summary else "",
            f"My skills include {skills}." if skills else "",
        )
        if sentence
    )
    values = {
        "job_title": str(job.get("title") or "").strip() or "the role",
        "company": company,
        "company_clause": f" at {company}" if company else "",
        "name": profile.get("name") or "",
        "headline": profile.get("headline") or profile.get("role") or "",
        "bio": profile.get("bio") or "",
        "education_summary": education_summary,
        "experience_summary": experience_summary,
        "skills": skills,
        "availability": availability,
        "availability_sentence": f"My availability is {availability}." if availability else "",
        "profile_summary": profile_summary,
        "github_url": profile.get("github_url") or "",
        "portfolio_url": profile.get("portfolio_url") or "",
        "linkedin_url": profile.get("linkedin_url") or "",
        "contact_links": links,
    }

    role = _role_type(job)
    rendered = re.sub(
        r"\{\{#(engineering|operations)\}\}([\s\S]*?)\{\{/\1\}\}",
        lambda match: match.group(2) if role == match.group(1) else "",
        template,
    )
    unresolved = False

    def replace_token(match: re.Match[str]) -> str:
        nonlocal unresolved
        value = values.get(match.group(1).lower())
        if value is None:
            unresolved = True
            return ""
        return str(value)

    rendered = re.sub(r"\{\{([a-z_]+)\}\}", replace_token, rendered, flags=re.IGNORECASE)
    if unresolved or "{{" in rendered or "}}" in rendered:
        return ""
    return re.sub(r"\n{3,}", "\n\n", rendered).strip()


def field_value(label: str, profile: dict[str, Any], job: dict[str, Any]) -> str:
    normalized = re.sub(r"[^a-z0-9]+", " ", label.lower()).strip()
    full_name = str(profile.get("name") or "").strip()
    name_parts = full_name.split()
    first_name = name_parts[0] if name_parts else ""
    last_name = " ".join(name_parts[1:])
    experience = _latest_entry(profile.get("work_experience"))
    education = _latest_entry(profile.get("education"))

    if re.search(r"\b(first name|firstname|given name)\b", normalized):
        return first_name
    if re.search(r"\b(last name|lastname|family name|surname)\b", normalized):
        return last_name
    if re.search(r"\b(current company|current employer|previous employer|last employer)\b", normalized):
        return str(experience.get("company") or "")
    if re.search(r"\b(current job title|previous job title|last job title|position title)\b", normalized):
        return str(experience.get("job_title") or profile.get("headline") or profile.get("role") or "")
    if re.search(r"\b(work experience|employment history|professional experience)\b", normalized):
        return _format_experience(profile.get("work_experience"))
    if re.search(r"\b(education history|education details|education|academic history)\b", normalized):
        return _format_education(profile.get("education"))
    if re.search(r"\b(school|university|institution)\b", normalized):
        return str(education.get("institution") or "")
    if re.search(r"\b(degree|qualification|field of study|major|area of study)\b", normalized):
        return str(education.get("degree") or education.get("field_of_study") or "")
    if re.search(r"\b(project history|personal projects|project experience|projects portfolio)\b", normalized):
        projects = profile.get("projects") or []
        return "\n\n".join(
            "\n".join(
                str(value)
                for value in (
                    " - ".join(filter(None, (item.get("project_name"), item.get("role")))),
                    item.get("url"),
                    ", ".join(item.get("technologies") or []),
                    item.get("description"),
                )
                if value
            )
            for item in projects
            if isinstance(item, dict)
        )
    if re.search(r"\b(certifications|professional certificates|licenses)\b", normalized):
        entries = profile.get("certifications") or []
        return "\n".join(
            " · ".join(
                str(value)
                for value in (
                    item.get("name"),
                    item.get("issuer"),
                    item.get("credential_id"),
                    item.get("credential_url"),
                )
                if value
            )
            for item in entries
            if isinstance(item, dict)
        )
    if re.search(r"\b(languages|spoken languages)\b", normalized):
        entries = profile.get("languages") or []
        return ", ".join(
            " - ".join(str(value) for value in (item.get("language"), item.get("proficiency")) if value)
            for item in entries
            if isinstance(item, dict)
        )
    if re.search(r"\b(expected salary|salary expectation|desired salary|salary requirement|compensation)\b", normalized):
        minimum = profile.get("expected_salary_min")
        maximum = profile.get("expected_salary_max")
        if minimum is None and maximum is None:
            return ""
        amount = f"{minimum}-{maximum}" if minimum is not None and maximum is not None else str(minimum or maximum)
        period = {
            "yearly": "per year",
            "monthly": "per month",
            "hourly": "per hour",
        }.get(profile.get("salary_period"), "")
        return " ".join(
            part for part in (str(profile.get("salary_currency") or ""), amount, period) if part
        )
    if re.search(r"\b(full name|your name|applicant name|^name$)\b", normalized):
        return full_name
    if re.search(r"\b(email|e mail)\b", normalized):
        return str(profile.get("email") or "")
    if re.search(r"\b(phone|mobile|telephone)\b", normalized):
        return str(profile.get("phone") or "")
    if re.search(r"\b(location|city|address)\b", normalized):
        return str(profile.get("location") or "")
    if re.search(r"\b(job title|headline|professional title)\b", normalized):
        return str(profile.get("headline") or profile.get("role") or "")
    if re.search(r"\b(linkedin profile|linkedin url)\b", normalized):
        return str(profile.get("linkedin_url") or "")
    if re.search(r"\bgithub\b", normalized):
        return str(profile.get("github_url") or "")
    if re.search(r"\b(portfolio|website|personal site)\b", normalized):
        return str(profile.get("portfolio_url") or "")
    if re.search(r"\b(years of experience|experience years)\b", normalized):
        years = profile.get("years_of_experience")
        return "" if years is None else str(years)
    if re.search(r"\b(skills|technical skills)\b", normalized):
        skills = profile.get("skills") or []
        return ", ".join(str(skill) for skill in skills if skill)
    if re.search(r"\b(about you|professional summary|profile summary)\b", normalized):
        return str(profile.get("bio") or "")
    if re.search(r"\b(authorized to work|legally eligible to work|right to work)\b", normalized):
        value = profile.get("authorized_to_work")
        return "" if value is None else ("Yes" if value else "No")
    if re.search(r"\b(visa sponsorship|require sponsorship|sponsorship required)\b", normalized):
        value = profile.get("requires_sponsorship")
        return "" if value is None else ("Yes" if value else "No")
    if re.search(r"\b(willing to relocate|open to relocation)\b", normalized):
        value = profile.get("willing_to_relocate")
        return "" if value is None else ("Yes" if value else "No")
    if re.search(r"\b(notice period)\b", normalized):
        return str(profile.get("notice_period") or "")
    if re.search(r"\b(availability|earliest start|available to start)\b", normalized):
        return str(profile.get("availability") or "")
    if re.search(r"\b(employment type|type of employment)\b", normalized):
        return ", ".join(
            str(value).replace("_", " ")
            for value in profile.get("employment_types", [])
            if value
        )
    if re.search(r"\b(preferred locations|preferred work location)\b", normalized):
        return ", ".join(str(value) for value in profile.get("preferred_locations", []) if value)
    if re.search(r"\b(cover letter|application statement)\b", normalized):
        return _render_cover_letter(profile.get("cover_letter"), profile, job)
    if re.search(r"\b(company|organization|employer)\b", normalized):
        return ""
    if re.search(r"\b(job title|position title)\b", normalized):
        return str(job.get("title") or "")
    return ""


async def _visible(locator: Any) -> bool:
    from playwright.async_api import Error as PlaywrightError

    try:
        return await locator.is_visible()
    except PlaywrightError:
        return False


async def _first_visible(locator: Any) -> Any | None:
    for index in range(await locator.count()):
        item = locator.nth(index)
        if await _visible(item):
            return item
    return None


async def _action_control(locator: Any, pattern: re.Pattern[str]) -> Any | None:
    for index in range(await locator.count()):
        control = locator.nth(index)
        if not await _visible(control):
            continue
        label = (
            (await control.inner_text())
            or (await control.get_attribute("value"))
            or (await control.get_attribute("aria-label"))
            or ""
        )
        if pattern.search(label):
            return control
    return None


async def _page_block_reason(page: Page) -> str | None:
    for selector in (
        'iframe[src*="captcha" i]',
        '[id*="captcha" i]',
        '[class*="captcha" i]',
    ):
        if await _first_visible(page.locator(selector)) is not None:
            return "CAPTCHA or human verification needs manual completion."

    text = await page.locator("body").inner_text()
    if BLOCKED_TEXT.search(text):
        if re.search(r"captcha|human verification", text, re.IGNORECASE):
            return "CAPTCHA or human verification needs manual completion."
        if re.search(r"one.time password|verification code|two.factor|2fa", text, re.IGNORECASE):
            return "The site requires a verification code or MFA."
        return "The job site blocked this attempt or flagged unusual activity."
    return None


async def _login_if_required(page: Page, site: str, job_url: str, credential: dict[str, str]) -> str | None:
    password = await _first_visible(page.locator('input[type="password"]'))
    if password is None:
        return None

    blocked = await _page_block_reason(page)
    if blocked:
        return blocked

    username = await _first_visible(
        page.locator(
            'input[type="email"], input[autocomplete="username"], '
            'input[name*="email" i], input[name*="user" i], input[type="text"]'
        )
    )
    if username is None:
        return "The sign-in form is not recognized; continue manually."

    await username.fill(credential["login_identifier"])
    await password.fill(credential["password"])
    form = await _first_visible(page.locator("form"))
    if form is not None:
        action = await form.get_attribute("action")
        if action and not allowed_url(site, urljoin(page.url, action)):
            return "The sign-in form submits outside the supported job site."

    submit = await _action_control(
        page.locator('button[type="submit"], input[type="submit"], button'),
        LOGIN_ACTION,
    )
    if submit is None:
        return "A supported sign-in button was not found."

    await submit.click()
    await page.wait_for_timeout(2500)
    blocked = await _page_block_reason(page)
    if blocked:
        return blocked
    if await _first_visible(page.locator('input[type="password"]')) is not None:
        return "The job site did not complete sign-in; continue manually."

    if not allowed_url(site, page.url):
        return "The sign-in flow redirected outside the supported job site."
    await page.goto(job_url, wait_until="domcontentloaded", timeout=45000)
    return await _page_block_reason(page)


async def _application_form(page: Page) -> Any | None:
    forms = page.locator("form")
    for index in range(await forms.count()):
        form = forms.nth(index)
        if not await _visible(form):
            continue
        fields = form.locator("input:not([type=hidden]), textarea, select")
        for field_index in range(await fields.count()):
            field = fields.nth(field_index)
            if not await _visible(field):
                continue
            kind = (await field.get_attribute("type") or "").lower()
            name = (await field.get_attribute("name") or "").lower()
            if kind == "file" or any(word in name for word in ("email", "name", "resume", "cv")):
                return form
        submit = await _action_control(
            form.locator('button[type="submit"], input[type="submit"]'),
            APPLY_ACTION,
        )
        if submit is not None:
            return form
    return None


async def _click_apply_action(page: Page) -> bool:
    control = await _action_control(page.locator("a, button, [role=button]"), APPLY_ACTION)
    if control is None:
        return False
    await control.click()
    await page.wait_for_timeout(1200)
    return True


async def _field_label(field: Any) -> str:
    return await field.evaluate(
        """element => {
          const labels = element.labels
            ? Array.from(element.labels).map(label => label.innerText || label.textContent || '')
            : [];
          return [
            ...labels,
            element.getAttribute('aria-label'),
            element.getAttribute('name'),
            element.id,
            element.getAttribute('placeholder')
          ].filter(Boolean).join(' ');
        }"""
    )


async def _fill_form(
    form: Any,
    profile: dict[str, Any],
    job: dict[str, Any],
    resume_path: Path,
) -> str | None:
    fields = form.locator("input:not([type=hidden]), textarea, select")
    for index in range(await fields.count()):
        field = fields.nth(index)
        if not await _visible(field):
            continue

        kind = (await field.get_attribute("type") or "").lower()
        label = await _field_label(field)
        required = (
            (await field.get_attribute("required")) is not None
            or (await field.get_attribute("aria-required")) == "true"
        )

        if kind in {"submit", "button", "reset", "password"}:
            continue
        if kind in {"checkbox", "radio"}:
            if required:
                return "A required consent or choice needs your review."
            continue
        if kind == "file":
            if re.search(r"\b(resume|cv|curriculum vitae)\b", label, re.IGNORECASE):
                await field.set_input_files(str(resume_path))
            elif required:
                return "A required file field is not clearly identified as a CV."
            continue

        value = field_value(label, profile, job)
        if not value:
            if required:
                return "A required application question has no verified answer in your profile."
            continue

        if await field.evaluate("element => element.tagName.toLowerCase()") == "select":
            options = field.locator("option")
            matching_label = None
            wanted = re.sub(r"[^a-z0-9]+", " ", value.casefold()).strip()
            for option_index in range(await options.count()):
                option = options.nth(option_index)
                option_text = ((await option.inner_text()) or "").strip()
                normalized_option = re.sub(r"[^a-z0-9]+", " ", option_text.casefold()).strip()
                if normalized_option == wanted:
                    matching_label = option_text
                    break
            if matching_label is None:
                if required:
                    return "A required selection does not match a known profile value."
                continue
            await field.select_option(label=matching_label)
        else:
            await field.fill(value)

    return None


async def automate_task(
    task: dict[str, Any],
    resume_path: Path,
    authorize_submission: Callable[[int], bool],
) -> tuple[str, str]:
    from playwright.async_api import async_playwright

    site = task["site"]
    job_url = task["job"]["url"]
    if not allowed_url(site, job_url):
        return "blocked", "The job URL is outside the supported HTTPS domains."

    async with async_playwright() as playwright:
        browser = await playwright.chromium.launch(headless=True)
        try:
            context = await browser.new_context(accept_downloads=False)
            try:
                page = await context.new_page()

                async def guard_navigation(route: Any) -> None:
                    if (
                        route.request.is_navigation_request()
                        and not allowed_url(site, route.request.url)
                    ):
                        await route.abort()
                    else:
                        await route.continue_()

                await page.route("**/*", guard_navigation)
                await page.goto(job_url, wait_until="domcontentloaded", timeout=45000)
                reason = await _page_block_reason(page)
                if reason:
                    return "blocked", reason

                reason = await _login_if_required(page, site, job_url, task["credential"])
                if reason:
                    return "blocked", reason

                form = await _application_form(page)
                if form is None:
                    await _click_apply_action(page)
                    form = await _application_form(page)
                if form is None:
                    return "blocked", "No supported online application form was found."

                reason = await _fill_form(form, task["profile"], task["job"], resume_path)
                if reason:
                    return "blocked", reason
                if not await form.evaluate("applicationForm => applicationForm.checkValidity()"):
                    return "blocked", "A required application field is still incomplete."

                action = await form.get_attribute("action")
                if action and not allowed_url(site, urljoin(page.url, action)):
                    return "blocked", "The application form submits outside the supported job site."

                submit = await _action_control(
                    form.locator('button[type="submit"], input[type="submit"]'),
                    APPLY_ACTION,
                )
                if submit is None:
                    return "blocked", "A supported application submit button was not found."

                if not authorize_submission(task["attempt_id"]):
                    return "blocked", "Background auto-apply was disabled before submission."

                await submit.click()
                await page.wait_for_timeout(2500)
                reason = await _page_block_reason(page)
                if reason:
                    return "blocked", reason

                result_text = await page.locator("body").inner_text()
                if re.search(
                    r"\b(application submitted|successfully applied|thank you for applying|"
                    r"application received)\b",
                    result_text,
                    re.IGNORECASE,
                ):
                    return "submitted", "The site displayed an application confirmation."
                return "submitted_unverified", "The application was submitted, but confirmation was unclear."
            finally:
                await context.close()
        finally:
            await browser.close()


def _api_url(base_url: str, path: str) -> str:
    return urljoin(base_url.rstrip("/") + "/", path.lstrip("/"))


def run_worker() -> None:
    from playwright.async_api import Error as PlaywrightError

    base_url = os.environ.get("JOBPULSE_API_URL", "").strip()
    token = os.environ.get("JOBPULSE_AUTO_APPLY_WORKER_TOKEN", "").strip()
    if not base_url or not token or not base_url.startswith("https://"):
        raise RuntimeError("Set JOBPULSE_API_URL to the HTTPS API origin and configure the worker token.")

    headers = {"Authorization": f"Bearer {token}", "Accept": "application/json"}
    session = requests.Session()
    session.headers.update(headers)

    for _ in range(MAX_TASKS_PER_RUN):
        response = session.post(
            _api_url(base_url, "/api/internal/auto-apply/claim"),
            timeout=30,
        )
        response.raise_for_status()
        task = response.json().get("task")
        if not task:
            break

        status = "failed"
        message = "The scheduled application worker failed."
        attempt_id = task["attempt_id"]
        site = task["site"]

        try:
            def authorize_submission(attempt_id: int) -> bool:
                authorization = session.post(
                    _api_url(
                        base_url,
                        f"/api/internal/auto-apply/attempts/{attempt_id}/authorize",
                    ),
                    timeout=30,
                )
                if authorization.status_code == 409:
                    return False
                authorization.raise_for_status()
                return authorization.json().get("authorized") is True

            if not authorize_submission(attempt_id):
                status = "blocked"
                message = "Background auto-apply was disabled before this attempt started."
            else:
                resume_url = _api_url(base_url, task["resume_path"])
                resume_response = session.get(resume_url, timeout=60)
                resume_response.raise_for_status()
                disposition = resume_response.headers.get("Content-Disposition", "")
                match = re.search(r'filename="?([^";]+)', disposition)
                suffix = Path(match.group(1)).suffix.lower() if match else ".pdf"
                if suffix not in {".pdf", ".doc", ".docx"}:
                    raise RuntimeError("The stored CV has an unsupported file type.")

                with tempfile.TemporaryDirectory(prefix="jobpulse-auto-apply-") as directory:
                    resume_path = Path(directory) / f"resume{suffix}"
                    resume_path.write_bytes(resume_response.content)
                    status, message = asyncio.run(
                        automate_task(task, resume_path, authorize_submission)
                    )
        except (requests.RequestException, OSError, RuntimeError, PlaywrightError):
            status = "failed"
            message = "The worker could not complete this application; review it manually."

        result_response = session.post(
            _api_url(base_url, f"/api/internal/auto-apply/attempts/{attempt_id}/result"),
            json={"status": status, "site": site, "message": message},
            timeout=30,
        )
        result_response.raise_for_status()
        print(f"Recorded auto-apply attempt {attempt_id}: {status} ({site}).")


if __name__ == "__main__":
    run_worker()
