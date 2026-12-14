globalThis.JobPulseProfileMapping = (() => {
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

  function companyName(job) {
    if (typeof job?.company === "string") return job.company;
    return job?.company?.name ?? job?.company_name ?? "";
  }

  function educationSummary(profile) {
    const education = latestEntry(profile.education);
    if (!education) return "";

    const degree = String(education.degree ?? "").trim();
    const field = String(education.field_of_study ?? "").trim();
    const qualification =
      degree && field && !degree.toLowerCase().includes(field.toLowerCase())
        ? `${degree} in ${field}`
        : degree || field;

    return [qualification, education.institution]
      .filter(Boolean)
      .join(" at ");
  }

  function experienceSummary(profile) {
    const experience = latestEntry(profile.work_experience);
    if (!experience) return "";
    return [experience.job_title, experience.company]
      .filter(Boolean)
      .join(" at ");
  }

  function profileSummary(profile, skills) {
    const bio = String(profile.bio ?? "").trim();
    if (bio) return bio;
    const education = educationSummary(profile);
    const experience = experienceSummary(profile);

    return [
      education ? `My education includes ${education}.` : "",
      experience ? `My experience includes ${experience}.` : "",
      skills ? `My skills include ${skills}.` : "",
    ]
      .filter(Boolean)
      .join(" ");
  }

  function roleType(job) {
    const heading = [job?.title, job?.category]
      .filter((value) => typeof value === "string")
      .join(" ")
      .toLowerCase();
    const details = [
      job?.description,
      job?.requirements,
      job?.responsibilities,
    ]
      .filter((value) => typeof value === "string")
      .join(" ")
      .toLowerCase();
    const engineeringRole =
      /\b(software|developer|programmer|engineering|engineer|backend|frontend|full.?stack|devops|qa engineer)\b/;
    const operationsRole =
      /\b(operations|support|analyst|service desk|customer success|technical assistant)\b/;

    if (engineeringRole.test(heading)) return "engineering";
    if (operationsRole.test(heading)) return "operations";

    if (engineeringRole.test(details)) return "engineering";
    if (operationsRole.test(details)) return "operations";
    return "";
  }

  function renderCoverLetter(template, profile, job = {}) {
    if (typeof template !== "string" || !template.trim()) return "";

    const company = companyName(job);
    const title = String(job.title ?? job.job_title ?? "").trim();
    const skills = Array.isArray(profile.skills)
      ? profile.skills.filter(Boolean).join(", ")
      : "";
    const links = [
      ["GitHub", profile.github_url],
      ["Portfolio", profile.portfolio_url],
      ["LinkedIn", profile.linkedin_url],
    ]
      .filter(([, url]) => Boolean(url))
      .map(([label, url]) => `${label}: ${url}`)
      .join("\n");
    const availability = String(profile.availability ?? "").trim();
    const values = {
      job_title: title || "the role",
      company,
      company_clause: company ? ` at ${company}` : "",
      name: profile.name ?? "",
      headline: profile.headline ?? profile.role ?? "",
      bio: profile.bio ?? "",
      education_summary: educationSummary(profile),
      experience_summary: experienceSummary(profile),
      skills,
      availability,
      availability_sentence: availability
        ? `My availability is ${availability}.`
        : "",
      profile_summary: profileSummary(profile, skills),
      github_url: profile.github_url ?? "",
      portfolio_url: profile.portfolio_url ?? "",
      linkedin_url: profile.linkedin_url ?? "",
      contact_links: links,
    };
    const activeRole = roleType(job);
    let unresolvedToken = false;
    let rendered = template.replace(
      /\{\{#(engineering|operations)\}\}([\s\S]*?)\{\{\/\1\}\}/g,
      (_, role, content) => (activeRole === role ? content : "")
    );

    rendered = rendered.replace(/\{\{([a-z_]+)\}\}/gi, (_, key) => {
      const value = values[key.toLowerCase()];
      if (value === undefined) {
        unresolvedToken = true;
        return "";
      }
      return String(value);
    });

    if (unresolvedToken || /\{\{|\}\}/.test(rendered)) return "";

    return rendered
      .replace(/[ \t]+/g, " ")
      .replace(/[ \t]*\n[ \t]*/g, "\n")
      .replace(/[ \t]+([.,])/g, "$1")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
  }

  function valueForField(label, profile, job) {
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
      return renderCoverLetter(profile.cover_letter, profile, job);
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

  return { renderCoverLetter, valueForField };
})();
