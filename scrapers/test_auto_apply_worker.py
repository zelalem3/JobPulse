import unittest

from auto_apply_worker import allowed_url, field_value


class AutoApplyWorkerTests(unittest.TestCase):
    def test_allowed_url_accepts_supported_https_hosts_and_subdomains(self):
        self.assertTrue(allowed_url("linkedin", "https://www.linkedin.com/jobs/view/123"))
        self.assertTrue(allowed_url("hahu", "https://hahu.jobs/job/123"))
        self.assertTrue(allowed_url("ethiojobs", "https://www.ethiojobs.org.et/jobs/123"))

    def test_allowed_url_rejects_lookalikes_plain_http_and_nonstandard_ports(self):
        self.assertFalse(allowed_url("linkedin", "https://linkedin.com.example.org/jobs/123"))
        self.assertFalse(allowed_url("linkedin", "http://linkedin.com/jobs/123"))
        self.assertFalse(allowed_url("hahu", "https://hahu.jobs:8443/job/123"))
        self.assertFalse(allowed_url("linkedin", "https://user:pass@linkedin.com/jobs/123"))
        self.assertFalse(allowed_url("linkedin", "https://linkedin.com:invalid/jobs/123"))
        self.assertFalse(allowed_url("unknown", "https://example.org/jobs/123"))

    def test_field_mapping_uses_profile_values_and_leaves_unknown_answers_blank(self):
        profile = {
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "phone": "+251900000000",
            "skills": ["Python", "Laravel"],
        }

        self.assertEqual(field_value("First name", profile, {}), "Ada")
        self.assertEqual(field_value("email address", profile, {}), "ada@example.com")
        self.assertEqual(field_value("technical skills", profile, {}), "Python, Laravel")
        self.assertEqual(field_value("Why do you want this job?", profile, {}), "")

    def test_profile_history_and_cover_letter_use_only_saved_values(self):
        profile = {
            "name": "Ada Lovelace",
            "email": "ada@example.com",
            "skills": ["Python"],
            "work_experience": [
                {"job_title": "Engineer", "company": "Analytical Engines"},
            ],
            "education": [
                {"degree": "Mathematics", "institution": "University of London"},
            ],
            "cover_letter": (
                "Applying for {{job_title}} at {{company}}. "
                "{{#engineering}}Skills: {{skills}}{{/engineering}}"
            ),
        }
        job = {
            "title": "Software Engineer",
            "company": "Babbage Labs",
            "description": "Build software",
        }

        self.assertIn("Engineer at Analytical Engines", field_value("work experience", profile, job))
        self.assertEqual(
            field_value("cover letter", profile, job),
            "Applying for Software Engineer at Babbage Labs. Skills: Python",
        )
        profile["cover_letter"] = "Unverified fact: {{unknown_claim}}"
        self.assertEqual(field_value("cover letter", profile, job), "")


if __name__ == "__main__":
    unittest.main()
