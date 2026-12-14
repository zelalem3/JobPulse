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
    `${applicationSource}\nglobalThis.inspectPageWithoutFormForTest = inspectPageWithoutForm;\nglobalThis.collectPageInspectionSnapshotForTest = collectPageInspectionSnapshot;`,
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

  it("sends field labels but never field values to AI inspection", () => {
    const form = {
      getClientRects: () => [{}],
      querySelectorAll: () => [field],
    };
    const field = {
      type: "email",
      value: "private-profile-value@example.com",
      required: true,
      labels: [{ innerText: "Email address" }],
      getAttribute: () => null,
      closest: () => form,
      getClientRects: () => [{}],
    };
    const applyControl = {
      tagName: "BUTTON",
      innerText: "Apply Now",
      disabled: false,
      getAttribute: () => null,
      closest: () => form,
      getClientRects: () => [{}],
    };
    const root = {
      querySelectorAll: () => [applyControl],
    };
    const context = {
      JobPulseProfileMapping: { valueForField() {} },
      location: { hostname: "unsupported.test" },
      NodeFilter: { SHOW_TEXT: 4 },
      HTMLTextAreaElement: class HTMLTextAreaElement {},
      HTMLSelectElement: class HTMLSelectElement {},
      document: {
        title: "Test job page",
        body: root,
        forms: [form],
        querySelectorAll: () => [applyControl],
        querySelector(selector) {
          if (selector === "main") return root;
          if (selector === "main h1, h1") {
            return { textContent: "Test job page" };
          }
          return null;
        },
        createTreeWalker() {
          let visited = false;
          return {
            currentNode: null,
            nextNode() {
              if (visited) return false;
              visited = true;
              this.currentNode = {
                nodeValue: "Contact private-profile-value@example.com",
                parentElement: {
                  getClientRects: () => [{}],
                  closest: () => null,
                },
              };
              return true;
            },
          };
        },
      },
    };

    vm.runInNewContext(
      `${applicationSource}\nglobalThis.snapshotForTest = collectPageInspectionSnapshot;`,
      context
    );
    const snapshot = context.snapshotForTest();

    assert.equal(snapshot.page.fields[0].label, "Email address");
    assert.equal("value" in snapshot.page.fields[0], false);
    assert.equal(
      JSON.stringify(snapshot.page).includes("private-profile-value"),
      false
    );
    assert.match(snapshot.page.text, /\[email redacted\]/);
  });

  it("only allows AI-selected Apply links that stay on the same origin", () => {
    class Anchor {
      constructor(href) {
        this.href = href;
        this.innerText = "Apply Now";
        this.target = "";
        this.disabled = false;
        this.attributes = {};
      }

      getAttribute(name) {
        return this.attributes[name] ?? null;
      }

      getClientRects() {
        return [{}];
      }
    }

    const context = {
      JobPulseProfileMapping: { valueForField() {} },
      location: {
        hostname: "unsupported.test",
        href: "https://ethiojobs.net/job/123",
        origin: "https://ethiojobs.net",
      },
      URL,
      HTMLAnchorElement: Anchor,
    };
    vm.runInNewContext(
      `${applicationSource}\nglobalThis.safeApplyControlForTest = safeAiApplyControl;`,
      context
    );

    assert.equal(
      context.safeApplyControlForTest(
        new Anchor("https://ethiojobs.net/apply/123")
      ),
      true
    );
    assert.equal(
      context.safeApplyControlForTest(
        new Anchor("https://other.example/apply/123")
      ),
      false
    );
  });
});
