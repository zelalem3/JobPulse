# JobPulse Auto Apply extension

The extension uses the user's already signed-in browser session. It does not collect or store job-site usernames or passwords. It can apply to jobs matching saved JobPulse alerts (up to five alert-driven attempts per day) while the browser is running and the user is signed in to JobPulse. A user can also start an application from a job's **Auto-apply** button. Only newly posted jobs after the alert's auto-apply start time are queued; existing job listings are not backfilled.

The extension handles one active application at a time. Application data stays in `chrome.storage.session` for the newly opened tab, remains available for a retry after a block, and is cleared after a submission result or when the tab closes. Results are reported on the application tab and, when open, the JobPulse alerts page.

Every alert-driven or manually started attempt is also saved to the signed-in user's dashboard history. It records a snapshot of the job title, company, description, and the values the extension successfully inserted into visible application fields. For a CV upload it records only the filename, never a copy of the CV. The history remains available if a job listing is later removed; attempts made before history snapshots were added may not contain the job or form details.

## Modular cover letters

The profile's reusable cover letter can be a template. Supported placeholders include `{{job_title}}`, `{{company}}`, `{{company_clause}}`, `{{name}}`, `{{headline}}`, `{{bio}}`, `{{profile_summary}}`, `{{education_summary}}`, `{{experience_summary}}`, `{{skills}}`, `{{availability}}`, `{{availability_sentence}}`, `{{github_url}}`, `{{portfolio_url}}`, `{{linkedin_url}}`, and `{{contact_links}}`. Optional `{{#engineering}}...{{/engineering}}` and `{{#operations}}...{{/operations}}` sections let the user maintain different paragraphs; the extension chooses a section using the job title and description, and omits both when it cannot identify a role type. These are keyword-based substitutions, not AI-generated claims. Review the starter text and saved profile details before using them. If a placeholder cannot be resolved, the extension blocks submission instead of sending an empty letter.

## Install for development

1. Upload a CV of at most 5 MB and complete your profile in JobPulse.
2. In Chrome, open `chrome://extensions` and enable **Developer mode**.
3. Choose **Load unpacked** and select this `browser-extension` folder.
4. Sign in to JobPulse. Keep a JobPulse tab open for alert-matched applications to be checked periodically, or use **Auto-apply** on an individual job.

The supported domains are LinkedIn, Afriwork, HahuJobs, EthioJobs.net, EthioJobs.org.et, EthioJobs.info, and Ethio NGO Jobs. These sites can change their application forms at any time. The extension only fills fields it can identify from the profile and submits when all visible required fields are populated and an explicit final submit button is found.

When no supported form is visible, the extension can send a minimized page summary to the JobPulse server for AI inspection. The AI can identify a clear Apply action, select an application form, and suggest mappings from field labels to known profile categories. The extension validates every returned id and mapping, then uses profile values and the saved CV locally. It never sends profile values, current form values, or CV bytes to the AI. Only visible page text, button labels, and field labels/types are sent; emails in page text are redacted. Configure `OPENAI_API_KEY` on the backend server to enable this feature, and optionally set `OPENAI_MODEL`. If the page requires email or other manual contact, JobPulse will report that it cannot send documents or contact anyone.

AI is used only to inspect the page and suggest mappings; it does not write cover letters or answer screening questions. The extension only clicks a high-confidence, same-site Apply action and submits after known profile values and the CV are present with an explicit final submit button. It stops and reports when it encounters a CAPTCHA, verification step, sign-in form, unsupported or ambiguous form, or unanswered required question. It does not bypass those checks or invent answers. If the site does not confirm submission, JobPulse reports that the result could not be verified. Use automation only where the job site's rules permit it.

For local development, the extension also recognizes `http://localhost:5173` and `http://127.0.0.1:5173`. If the JobPulse frontend is served from another origin, add that origin to the extension's `host_permissions` and JobPulse content-script matches before loading it.
