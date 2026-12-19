export const RESUME_TEMPLATE_SECTIONS = [
  "基本信息",
  "教育背景",
  "专业技能",
  "项目经历",
  "实习/工作经历",
  "自我评价",
];

function isRecord(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanInline(value, maxLength) {
  if (typeof value !== "string" && typeof value !== "number") {
    return "";
  }

  const text = String(value)
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/__([^_]+)__/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .replace(/^#{1,6}\s+/, "")
    .replace(/^[-*•·]\s+/, "")
    .trim();

  return Array.from(text).slice(0, maxLength).join("");
}

function cleanListItem(value, maxLength) {
  return cleanInline(value, maxLength)
    .replace(/^(?:\d+[.、)]|[（(]\d+[）)])\s*/, "")
    .replace(/^[-*•·]\s*/, "")
    .trim();
}

function toList(value, { maxItems, maxLength }) {
  let items = [];

  if (Array.isArray(value)) {
    items = value;
  } else if (typeof value === "string") {
    items = value.split(/\n+|[；;]+/);
  }

  return items
    .map((item) => cleanListItem(item, maxLength))
    .filter(Boolean)
    .slice(0, maxItems);
}

function normalizeEducation(value) {
  if (typeof value === "string") {
    const school = cleanInline(value, 240);
    return school
      ? { school, major: "", degree: "", period: "", details: [] }
      : null;
  }

  if (!isRecord(value)) {
    return null;
  }

  const entry = {
    school: cleanInline(value.school ?? value.schoolName, 80),
    major: cleanInline(value.major, 60),
    degree: cleanInline(value.degree, 40),
    period: cleanInline(value.period ?? value.time, 60),
    details: toList(value.details ?? value.highlights ?? value.honors, {
      maxItems: 3,
      maxLength: 160,
    }),
  };

  return entry.school || entry.major || entry.degree || entry.period
    ? entry
    : null;
}

function normalizeProjects(value) {
  if (typeof value === "string") {
    const name = cleanInline(value, 240);
    return name
      ? {
          name,
          role: "",
          period: "",
          description: "",
          achievements: [],
        }
      : null;
  }

  if (!isRecord(value)) {
    return null;
  }

  const entry = {
    name: cleanInline(value.name ?? value.projectName, 80),
    role: cleanInline(value.role, 60),
    period: cleanInline(value.period ?? value.time, 60),
    description: cleanInline(value.description ?? value.summary, 360),
    achievements: toList(
      value.achievements ?? value.highlights ?? value.results,
      { maxItems: 4, maxLength: 180 }
    ),
  };

  return entry.name || entry.description || entry.achievements.length
    ? entry
    : null;
}

function normalizeExperiences(value) {
  if (typeof value === "string") {
    const organization = cleanInline(value, 240);
    return organization
      ? {
          organization,
          role: "",
          period: "",
          achievements: [],
        }
      : null;
  }

  if (!isRecord(value)) {
    return null;
  }

  const entry = {
    organization: cleanInline(
      value.organization ?? value.company ?? value.institution,
      80
    ),
    role: cleanInline(value.role ?? value.position, 60),
    period: cleanInline(value.period ?? value.time, 60),
    achievements: toList(
      value.achievements ?? value.highlights ?? value.results,
      { maxItems: 4, maxLength: 180 }
    ),
  };

  return entry.organization ||
    entry.role ||
    entry.period ||
    entry.achievements.length
    ? entry
    : null;
}

function compactEntries(value, normalize, maxItems) {
  if (value === undefined || value === null || value === "") {
    return [];
  }

  const items = Array.isArray(value) ? value : [value];
  return items.map(normalize).filter(Boolean).slice(0, maxItems);
}

export function normalizeGeneratedResume(payload) {
  if (!isRecord(payload)) {
    return null;
  }

  const raw = isRecord(payload.resume) ? payload.resume : payload;
  const basicSource =
    isRecord(raw.basicInfo) || isRecord(raw.basics)
      ? { ...raw, ...(isRecord(raw.basicInfo) ? raw.basicInfo : raw.basics) }
      : raw;

  const summarySource = raw.selfEvaluation ?? raw.summary ?? "";
  const summary = Array.isArray(summarySource)
    ? summarySource.map((item) => cleanInline(item, 600)).filter(Boolean).join(" ")
    : cleanInline(summarySource, 600);

  return {
    basicInfo: {
      name: cleanInline(
        basicSource.name ?? basicSource.fullName,
        40
      ),
      phone: cleanInline(
        basicSource.phone ?? basicSource.telephone ?? basicSource.mobile,
        40
      ),
      email: cleanInline(basicSource.email, 80),
      city: cleanInline(basicSource.city ?? basicSource.location, 40),
      jobTarget: cleanInline(
        basicSource.jobTarget ?? basicSource.targetRole ?? basicSource.intention,
        80
      ),
    },
    education: compactEntries(
      raw.education ?? raw.educations,
      normalizeEducation,
      4
    ),
    skills: toList(raw.skills, { maxItems: 12, maxLength: 100 }),
    projects: compactEntries(
      raw.projects ?? raw.projectExperiences,
      normalizeProjects,
      4
    ),
    experiences: compactEntries(
      raw.experiences ?? raw.workExperiences ?? raw.workExperience,
      normalizeExperiences,
      3
    ),
    summary,
  };
}

function addSection(lines, title, contents) {
  if (contents.length === 0) {
    return;
  }

  lines.push("", `【${title}】`, ...contents);
}

export function renderResumeTemplate(payload) {
  const resume = normalizeGeneratedResume(payload);

  if (!resume) {
    return "";
  }

  const { basicInfo } = resume;
  const basicLines = [
    ["姓名", basicInfo.name],
    ["电话", basicInfo.phone],
    ["邮箱", basicInfo.email],
    ["所在城市", basicInfo.city],
    ["求职意向", basicInfo.jobTarget],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}：${value}`);

  const educationLines = resume.education.flatMap((entry, index) => {
    const fields = [
      ["学校", entry.school],
      ["专业", entry.major],
      ["学历", entry.degree],
      ["时间", entry.period],
    ]
      .filter(([, value]) => value)
      .map(([label, value]) => `${label}：${value}`);
    const lines = [`${index + 1}. ${fields.join("｜")}`];

    if (entry.details.length) {
      lines.push("   补充说明：", ...entry.details.map((item) => `   - ${item}`));
    }

    return lines;
  });

  const skillLines = resume.skills.map(
    (skill, index) => `${index + 1}. ${skill}`
  );

  const projectLines = resume.projects.flatMap((entry, index) => {
    const header = entry.name || "项目经历";
    const meta = [
      entry.role ? `担任角色：${entry.role}` : "",
      entry.period ? `项目时间：${entry.period}` : "",
    ].filter(Boolean);
    const lines = [`${index + 1}. ${header}`];

    if (meta.length) {
      lines.push(`   ${meta.join("｜")}`);
    }

    if (entry.description) {
      lines.push(`   项目描述：${entry.description}`);
    }

    if (entry.achievements.length) {
      lines.push(
        "   主要工作与成果：",
        ...entry.achievements.map((item) => `   - ${item}`)
      );
    }

    return lines;
  });

  const experienceLines = resume.experiences.flatMap((entry, index) => {
    const header = entry.organization || "实习/工作经历";
    const meta = [
      entry.role ? `担任岗位：${entry.role}` : "",
      entry.period ? `工作时间：${entry.period}` : "",
    ].filter(Boolean);
    const lines = [`${index + 1}. ${header}`];

    if (meta.length) {
      lines.push(`   ${meta.join("｜")}`);
    }

    if (entry.achievements.length) {
      lines.push(
        "   主要工作与成果：",
        ...entry.achievements.map((item) => `   - ${item}`)
      );
    }

    return lines;
  });

  const lines = ["个人简历"];
  addSection(lines, RESUME_TEMPLATE_SECTIONS[0], basicLines);
  addSection(lines, RESUME_TEMPLATE_SECTIONS[1], educationLines);
  addSection(lines, RESUME_TEMPLATE_SECTIONS[2], skillLines);
  addSection(lines, RESUME_TEMPLATE_SECTIONS[3], projectLines);
  addSection(lines, RESUME_TEMPLATE_SECTIONS[4], experienceLines);
  addSection(
    lines,
    RESUME_TEMPLATE_SECTIONS[5],
    resume.summary ? [resume.summary] : []
  );

  return lines.length > 1 ? lines.join("\n").trim() : "";
}
