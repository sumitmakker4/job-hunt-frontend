// When the session expires, the app shows the login screen again.
export const AUTH_EXPIRED = "jobhunt:auth-expired";

async function req(url, init = {}) {
  const isForm = init.body instanceof FormData;
  const res = await fetch(url, {
    credentials: "same-origin",
    ...init,
    headers: isForm ? init.headers : { "Content-Type": "application/json", ...(init.headers || {}) },
  });
  if (res.status === 401 && !url.startsWith("/api/auth/")) {
    window.dispatchEvent(new Event(AUTH_EXPIRED));
  }
  if (!res.ok) {
    let msg = `${res.status} ${res.statusText}`;
    try {
      const body = await res.json();
      if (body?.detail)
        msg =
          typeof body.detail === "string"
            ? body.detail
            : body.detail.map?.((d) => `${d.loc?.slice(-1)[0] ?? ""}: ${d.msg}`).join("; ") ?? JSON.stringify(body.detail);
    } catch {
      /* not json */
    }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  const type = res.headers.get("content-type") || "";
  return type.includes("application/json") ? res.json() : res.blob();
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });

export const api = {
  // auth
  login: (email, password) => req("/api/auth/login", json("POST", { email, password })),
  logout: () => req("/api/auth/logout", { method: "POST" }),
  me: () => req("/api/me"),
  saveSettings: (s) => req("/api/me/settings", json("PUT", s)),
  geo: () => req("/api/geo"),
  changePassword: (current, next) => req("/api/me/password", json("PUT", { current, new: next })),

  // resume editor
  resume: () => req("/api/me/resume"),
  saveResume: (resume) => req("/api/me/resume", json("PUT", resume)),
  parseResume: (file, variant) => {
    const fd = new FormData();
    fd.append("file", file);
    fd.append("variant", variant);
    return req("/api/me/resume/parse", { method: "POST", body: fd });
  },
  previewResume: (resume, variant) => req("/api/me/resume/preview", json("POST", { resume, variant })),

  // jobs
  config: () => req("/api/config"),
  jobs: () => req("/api/jobs"),
  job: (id) => req(`/api/jobs/${id}`),
  startFetch: (search) => req("/api/fetch", json("POST", search)),
  hideJob: (jobId, hidden) => req(`/api/jobs/${jobId}/hidden`, json("PUT", { hidden })),
  fetchStatus: () => req("/api/fetch/status"),
  resumeSkills: (jobId) => req(`/api/jobs/${jobId}/resume-skills`),
  setStatus: (jobId, status, notes, resume) =>
    req(`/api/applications/${jobId}`, json("PUT", { status, notes, resume: resume ?? null })),
  clearStatus: (jobId) => req(`/api/applications/${jobId}`, { method: "DELETE" }),

  // companies
  companies: () => req("/api/companies"),
  saveCompany: (c) => req("/api/companies", json("POST", c)),
  deleteCompany: (key) => req(`/api/companies/${encodeURIComponent(key)}`, { method: "DELETE" }),
};

// skills: the job skills to show on the resume (omit = the job's major skills already on your resume)
export const resumeUrl = (base, jobId, inline = false, skills = null) =>
  `/api/resume/${base}?${new URLSearchParams({
    ...(jobId ? { job_id: jobId } : {}),
    ...(inline ? { inline: "true" } : {}),
    ...(skills ? { skills: skills.join(",") } : {}),
  })}`;

export const originalResumeUrl = (base) => `/api/me/resume-original/${base}`;

// a resume's short name ("Python"), from /api/me
export const resumeLabel = (me, key) => me.resumes.find((r) => r.key === key)?.label ?? "Your";
