const assert = require("node:assert/strict");
const test = require("node:test");

require("./profile-mapping.js");

const { renderCoverLetter, valueForField } = globalThis.JobPulseProfileMapping;

const profile = {
  name: "Zelalem Getnet",
  bio: "I build reliable backend and full-stack applications.",
  availability: "immediately",
  skills: ["PHP", "Python"],
  github_url: "https://github.com/zelalem3",
  portfolio_url: "https://zelalem3.github.io/portfolio/",
  cover_letter:
    "Application: {{job_title}}\nI am applying{{company_clause}}.\n{{#engineering}}Engineering focus.{{/engineering}}{{#operations}}Operations focus.{{/operations}}\n{{profile_summary}}\n{{availability_sentence}}\n{{contact_links}}",
};

test("fills job and profile details and selects the engineering section", () => {
  const letter = valueForField("cover letter", profile, {
    title: "Backend Software Engineer",
    company: { name: "Example Corp" },
  });

  assert.match(letter, /Application: Backend Software Engineer/);
  assert.match(letter, /I am applying at Example Corp\./);
  assert.match(letter, /Engineering focus\./);
  assert.doesNotMatch(letter, /Operations focus/);
  assert.match(letter, /reliable backend and full-stack applications/);
  assert.match(letter, /My availability is immediately\./);
  assert.match(letter, /GitHub: https:\/\/github\.com\/zelalem3/);
});

test("selects the operations section for support and analyst roles", () => {
  const letter = renderCoverLetter(profile.cover_letter, profile, {
    title: "Technical Support Analyst",
    description: "Help customers use software products.",
  });

  assert.match(letter, /Operations focus\./);
  assert.doesNotMatch(letter, /Engineering focus/);
});

test("omits role-specific sections when the role type is unclear", () => {
  const letter = renderCoverLetter(profile.cover_letter, profile, {
    title: "Program Coordinator",
  });

  assert.doesNotMatch(letter, /Engineering focus|Operations focus/);
  assert.doesNotMatch(letter, /\{\{/);
});

test("leaves a static letter intact and refuses unknown placeholders", () => {
  assert.equal(renderCoverLetter("My own letter.", profile), "My own letter.");
  assert.equal(
    renderCoverLetter("Hello {{unsupported_field}}", profile),
    ""
  );
  assert.equal(
    renderCoverLetter("Hello {{unsupported-field}}", profile),
    ""
  );
});
