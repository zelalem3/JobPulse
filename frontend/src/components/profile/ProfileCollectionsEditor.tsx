import React from "react";

export interface WorkExperienceEntry {
  job_title: string;
  company: string;
  location: string;
  employment_type: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  description: string;
  achievements: string[];
}

export interface EducationEntry {
  institution: string;
  degree: string;
  field_of_study: string;
  location: string;
  start_date: string;
  end_date: string;
  is_current: boolean;
  grade: string;
  description: string;
}

export interface ProjectEntry {
  project_name: string;
  role: string;
  url: string;
  start_date: string;
  end_date: string;
  description: string;
  technologies: string[];
}

export interface CertificationEntry {
  name: string;
  issuer: string;
  issue_date: string;
  expiry_date: string;
  credential_id: string;
  credential_url: string;
}

export interface LanguageEntry {
  language: string;
  proficiency: string;
}

export interface ProfileCollections {
  work_experience: WorkExperienceEntry[];
  education: EducationEntry[];
  projects: ProjectEntry[];
  certifications: CertificationEntry[];
  languages: LanguageEntry[];
}

interface ProfileCollectionsEditorProps {
  editing: boolean;
  values: ProfileCollections;
  onChange: <K extends keyof ProfileCollections>(
    key: K,
    entries: ProfileCollections[K]
  ) => void;
}

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "url" | "date";
  multiline?: boolean;
  placeholder?: string;
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  multiline = false,
  placeholder,
}: FieldProps) {
  const className =
    "w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-sm text-slate-200 outline-none focus:border-emerald-500";

  return (
    <label className="block space-y-1.5 text-xs font-semibold text-slate-400">
      <span>{label}</span>
      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          rows={3}
          className={className}
        />
      ) : (
        <input
          type={type}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          className={className}
        />
      )}
    </label>
  );
}

function ListField({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  return (
    <Field
      label={label}
      value={values.join(", ")}
      placeholder="Separate items with commas"
      onChange={(value) =>
        onChange(
          value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        )
      }
    />
  );
}

function CurrentEntryField({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-2 self-end pb-3 text-sm text-slate-300">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 accent-emerald-500"
      />
      {label}
    </label>
  );
}

function RepeatableSection<T>({
  title,
  emptyMessage,
  entries,
  editing,
  createEntry,
  onChange,
  getTitle,
  getSubtitle,
  getDetails,
  renderFields,
}: {
  title: string;
  emptyMessage: string;
  entries: T[];
  editing: boolean;
  createEntry: () => T;
  onChange: (entries: T[]) => void;
  getTitle: (entry: T) => string;
  getSubtitle: (entry: T) => string;
  getDetails: (entry: T) => string;
  renderFields: (entry: T, update: (patch: Partial<T>) => void) => React.ReactNode;
}) {
  const updateEntry = (index: number, patch: Partial<T>) => {
    onChange(entries.map((entry, entryIndex) =>
      entryIndex === index ? { ...entry, ...patch } : entry
    ));
  };

  return (
    <section className="rounded-3xl border border-slate-800/80 bg-slate-900/60 p-6 shadow-xl sm:p-8">
      <div className="mb-5 flex items-center justify-between gap-4">
        <h3 className="text-lg font-black text-white">{title}</h3>
        {editing && (
          <button
            type="button"
            onClick={() => onChange([...entries, createEntry()])}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20"
          >
            + Add
          </button>
        )}
      </div>

      {entries.length === 0 ? (
        <p className="text-sm text-slate-500">{emptyMessage}</p>
      ) : (
        <div className="space-y-4">
          {entries.map((entry, index) => (
            <article
              key={`${title}-${index}`}
              className="rounded-2xl border border-slate-800 bg-slate-950/50 p-4"
            >
              {editing ? (
                <>
                  <div className="mb-4 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onChange(entries.filter((_, entryIndex) => entryIndex !== index))
                      }
                      className="text-xs font-semibold text-rose-300 hover:text-rose-200"
                    >
                      Remove
                    </button>
                  </div>
                  {renderFields(entry, (patch) => updateEntry(index, patch))}
                </>
              ) : (
                <div>
                  <h4 className="font-bold text-white">
                    {getTitle(entry) || "Untitled entry"}
                  </h4>
                  {getSubtitle(entry) && (
                    <p className="mt-1 text-sm text-emerald-200">
                      {getSubtitle(entry)}
                    </p>
                  )}
                  {getDetails(entry) && (
                    <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-400">
                      {getDetails(entry)}
                    </p>
                  )}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const emptyWorkExperience = (): WorkExperienceEntry => ({
  job_title: "",
  company: "",
  location: "",
  employment_type: "",
  start_date: "",
  end_date: "",
  is_current: false,
  description: "",
  achievements: [],
});

const emptyEducation = (): EducationEntry => ({
  institution: "",
  degree: "",
  field_of_study: "",
  location: "",
  start_date: "",
  end_date: "",
  is_current: false,
  grade: "",
  description: "",
});

const emptyProject = (): ProjectEntry => ({
  project_name: "",
  role: "",
  url: "",
  start_date: "",
  end_date: "",
  description: "",
  technologies: [],
});

const emptyCertification = (): CertificationEntry => ({
  name: "",
  issuer: "",
  issue_date: "",
  expiry_date: "",
  credential_id: "",
  credential_url: "",
});

const emptyLanguage = (): LanguageEntry => ({
  language: "",
  proficiency: "",
});

const dateRange = (start: string, end: string, current = false) => {
  if (!start && !end && !current) return "";
  const from = start || "Start date not set";
  const to = current ? "Present" : end || "End date not set";
  return `${from} - ${to}`;
};

export default function ProfileCollectionsEditor({
  editing,
  values,
  onChange,
}: ProfileCollectionsEditorProps) {
  return (
    <div className="space-y-6">
      <RepeatableSection
        title="Work Experience"
        emptyMessage="No work history added. If you are new to work, add projects below to show practical experience."
        entries={values.work_experience}
        editing={editing}
        createEntry={emptyWorkExperience}
        onChange={(entries) => onChange("work_experience", entries)}
        getTitle={(entry) => entry.job_title}
        getSubtitle={(entry) =>
          [entry.company, entry.location, entry.employment_type]
            .filter(Boolean)
            .join(" · ")
        }
        getDetails={(entry) =>
          [
            dateRange(entry.start_date, entry.end_date, entry.is_current),
            entry.description,
            ...entry.achievements,
          ]
            .filter(Boolean)
            .join("\n")
        }
        renderFields={(entry, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Job title" value={entry.job_title} onChange={(value) => update({ job_title: value })} />
            <Field label="Company" value={entry.company} onChange={(value) => update({ company: value })} />
            <Field label="Location" value={entry.location} onChange={(value) => update({ location: value })} />
            <Field label="Employment type" value={entry.employment_type} onChange={(value) => update({ employment_type: value })} placeholder="Full-time, contract, internship..." />
            <Field label="Start date" type="date" value={entry.start_date} onChange={(value) => update({ start_date: value })} />
            <Field label="End date" type="date" value={entry.end_date} onChange={(value) => update({ end_date: value })} />
            <CurrentEntryField
              checked={entry.is_current}
              onChange={(value) => update({ is_current: value })}
              label="I currently work here"
            />
            <ListField label="Achievements" values={entry.achievements} onChange={(value) => update({ achievements: value })} />
            <div className="sm:col-span-2">
              <Field label="Responsibilities and results" value={entry.description} multiline onChange={(value) => update({ description: value })} />
            </div>
          </div>
        )}
      />

      <RepeatableSection
        title="Projects"
        emptyMessage="Add personal, academic, volunteer, or open-source projects here. Projects are useful when you have limited formal work experience."
        entries={values.projects}
        editing={editing}
        createEntry={emptyProject}
        onChange={(entries) => onChange("projects", entries)}
        getTitle={(entry) => entry.project_name}
        getSubtitle={(entry) => [entry.role, entry.technologies.join(", ")].filter(Boolean).join(" · ")}
        getDetails={(entry) =>
          [dateRange(entry.start_date, entry.end_date), entry.url, entry.description]
            .filter(Boolean)
            .join("\n")
        }
        renderFields={(entry, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Project name" value={entry.project_name} onChange={(value) => update({ project_name: value })} />
            <Field label="Your role" value={entry.role} onChange={(value) => update({ role: value })} />
            <Field label="Project URL" type="url" value={entry.url} onChange={(value) => update({ url: value })} />
            <ListField label="Technologies / skills" values={entry.technologies} onChange={(value) => update({ technologies: value })} />
            <Field label="Start date" type="date" value={entry.start_date} onChange={(value) => update({ start_date: value })} />
            <Field label="End date" type="date" value={entry.end_date} onChange={(value) => update({ end_date: value })} />
            <div className="sm:col-span-2">
              <Field label="What you built and your contribution" value={entry.description} multiline onChange={(value) => update({ description: value })} />
            </div>
          </div>
        )}
      />

      <RepeatableSection
        title="Education"
        emptyMessage="No education added yet."
        entries={values.education}
        editing={editing}
        createEntry={emptyEducation}
        onChange={(entries) => onChange("education", entries)}
        getTitle={(entry) => entry.institution}
        getSubtitle={(entry) =>
          [entry.degree, entry.field_of_study, entry.location, entry.grade]
            .filter(Boolean)
            .join(" · ")
        }
        getDetails={(entry) =>
          [dateRange(entry.start_date, entry.end_date, entry.is_current), entry.description]
            .filter(Boolean)
            .join("\n")
        }
        renderFields={(entry, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="School / institution" value={entry.institution} onChange={(value) => update({ institution: value })} />
            <Field label="Degree / qualification" value={entry.degree} onChange={(value) => update({ degree: value })} />
            <Field label="Field of study" value={entry.field_of_study} onChange={(value) => update({ field_of_study: value })} />
            <Field label="Location" value={entry.location} onChange={(value) => update({ location: value })} />
            <Field label="Start date" type="date" value={entry.start_date} onChange={(value) => update({ start_date: value })} />
            <Field label="End date" type="date" value={entry.end_date} onChange={(value) => update({ end_date: value })} />
            <Field label="Grade / GPA (optional)" value={entry.grade} onChange={(value) => update({ grade: value })} />
            <CurrentEntryField
              checked={entry.is_current}
              onChange={(value) => update({ is_current: value })}
              label="Currently studying"
            />
            <div className="sm:col-span-2">
              <Field label="Additional details" value={entry.description} multiline onChange={(value) => update({ description: value })} />
            </div>
          </div>
        )}
      />

      <RepeatableSection
        title="Certifications"
        emptyMessage="No certifications added yet."
        entries={values.certifications}
        editing={editing}
        createEntry={emptyCertification}
        onChange={(entries) => onChange("certifications", entries)}
        getTitle={(entry) => entry.name}
        getSubtitle={(entry) =>
          [entry.issuer, entry.credential_id].filter(Boolean).join(" · ")
        }
        getDetails={(entry) =>
          [
            dateRange(entry.issue_date, entry.expiry_date),
            entry.credential_url,
          ]
            .filter(Boolean)
            .join("\n")
        }
        renderFields={(entry, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Certification / license" value={entry.name} onChange={(value) => update({ name: value })} />
            <Field label="Issuing organization" value={entry.issuer} onChange={(value) => update({ issuer: value })} />
            <Field label="Issue date" type="date" value={entry.issue_date} onChange={(value) => update({ issue_date: value })} />
            <Field label="Expiry date" type="date" value={entry.expiry_date} onChange={(value) => update({ expiry_date: value })} />
            <Field label="Credential ID" value={entry.credential_id} onChange={(value) => update({ credential_id: value })} />
            <Field label="Credential URL" type="url" value={entry.credential_url} onChange={(value) => update({ credential_url: value })} />
          </div>
        )}
      />

      <RepeatableSection
        title="Languages"
        emptyMessage="Add languages and proficiency levels if you want to include them in applications."
        entries={values.languages}
        editing={editing}
        createEntry={emptyLanguage}
        onChange={(entries) => onChange("languages", entries)}
        getTitle={(entry) => entry.language}
        getSubtitle={(entry) => entry.proficiency}
        getDetails={() => ""}
        renderFields={(entry, update) => (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Language" value={entry.language} onChange={(value) => update({ language: value })} />
            <Field label="Proficiency" value={entry.proficiency} onChange={(value) => update({ proficiency: value })} placeholder="Native, fluent, professional..." />
          </div>
        )}
      />
    </div>
  );
}
