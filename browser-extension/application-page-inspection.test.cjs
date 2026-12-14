const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

const applicationSource = fs.readFileSync(
  path.join(__dirname, "application.js"),
  "utf8"
);

function inspectPage(siteHost, elements) {
  const document = {
    title: "Test job page",
    querySelector(selector) {
      return elements[selector] ?? null;
    },
    querySelectorAll() {
      return elements.applyControls ?? [];
    },
  };
  const context = {
    JobPulseProfileMapping: { valueForField() {} },
    location: { hostname: "unsupported.test" },
    document,
  };

  vm.runInNewContext(
    `${applicationSource}\nglobalThis.inspectPageWithoutFormForTest = inspectPageWithoutForm;`,
    context
  );
  return context.inspectPageWithoutFormForTest({ host: siteHost });
}

describe("application page inspection", () => {
  it("explains when an EthioJobs listing gives manual application instructions", () => {
    const result = inspectPage("ethiojobs.net", {
      "main h1, h1": { textContent: "IT Officer" },
      "#how-to-apply-section": {
        innerText:
          "How To Apply Interested candidates should submit a CV to HR by email.",
      },
    });

    assert.equal(result.canRetry, false);
    assert.match(result.message, /IT Officer/);
    assert.match(result.message, /no visible online application form/);
    assert.match(result.message, /cannot email or deliver documents/);
  });

  it("asks the user to open Apply Now when a form is not open yet", () => {
    const result = inspectPage("hahu.jobs", {
      "main h1, h1": { textContent: "QA Engineer" },
      applyControls: [
        {
          innerText: "Apply Now",
          getClientRects: () => [{}],
        },
      ],
    });

    assert.equal(result.canRetry, true);
    assert.match(result.message, /QA Engineer/);
    assert.match(result.message, /Click Apply Now/);
  });
});
