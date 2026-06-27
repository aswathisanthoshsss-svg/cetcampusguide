// ============================================================
// CET Campus Guide — server.js
// Zero-dependency Node backend (uses only Node's built-in
// "http", "fs", "path", "url", "crypto" modules — no npm
// install required). Serves the static frontend from /public
// and the JSON API under /api/*.
//
// Run:  node server.js
// Open: http://localhost:3000
// ============================================================

import http from "http";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, "public");
const DATA_FILE = path.join(ROOT, "data", "cet-data.json");
const USERS_FILE = path.join(ROOT, "data", "users.json");
const TOKEN_SECRET = process.env.TOKEN_SECRET || "cet-guide-demo-secret";
const ADMIN_EMAIL = process.env.ADMIN_EMAIL || "admin@cet.edu";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "admin123";
const ADMIN_SIGNUP_CODE = process.env.ADMIN_SIGNUP_CODE || "admin123";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon"
};

// ---------- small JSON file helpers ----------
function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return fallback;
  }
}
function writeJson(file, data) {
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error("Error writing JSON file:", err);
  }
}

// ---------- HTTP response helpers ----------
function corsHeaders() {
  return {
    "access-control-allow-origin": "*",
    "access-control-allow-methods": "GET,POST,PUT,DELETE,OPTIONS",
    "access-control-allow-headers": "content-type,authorization,cookie",
    "access-control-allow-credentials": "true"
  };
}
function sendJson(res, status, data, extraHeaders = {}) {
  res.writeHead(status, {
    "content-type": MIME[".json"],
    ...corsHeaders(),
    ...extraHeaders
  });
  res.end(JSON.stringify(data));
}
function getCookie(req, name) {
  const cookieHeader = req.headers.cookie || "";
  const cookies = cookieHeader.split(";").map((c) => c.trim().split("="));
  const match = cookies.find(([k]) => k === name);
  return match ? decodeURIComponent(match[1]) : null;
}
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      if (!body) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

// ---------- auth helpers ----------
function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
  const hash = crypto.pbkdf2Sync(String(password), salt, 100000, 32, "sha256").toString("hex");
  return `${salt}:${hash}`;
}
function verifyPassword(password, stored) {
  const [salt, hash] = String(stored || "").split(":");
  if (!salt || !hash) return false;
  const next = hashPassword(password, salt).split(":")[1];
  try {
    return crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(next));
  } catch {
    return false;
  }
}
function makeToken(user) {
  const payload = Buffer.from(
    JSON.stringify({ email: user.email, role: user.role, exp: Date.now() + 1000 * 60 * 60 * 8 })
  ).toString("base64url");
  const sig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}
function verifyToken(token) {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const nextSig = crypto.createHmac("sha256", TOKEN_SECRET).update(payload).digest("base64url");
  if (sig !== nextSig) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (data.exp < Date.now()) return null;
    return data;
  } catch {
    return null;
  }
}
function authCookie(token) {
  return `token=${token}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${60 * 60 * 8}`;
}

// ---------- data sanitizers ----------
function sanitizeLocation(input) {
  const lat = Number(input.lat);
  const lng = Number(input.lng);
  if (!input.name || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return {
    id: String(input.id || crypto.randomUUID()),
    name: String(input.name).slice(0, 120),
    category: String(input.category || "Other").slice(0, 40),
    icon: String(input.icon || input.category || "Other").slice(0, 40),
    lat,
    lng,
    note: String(input.note || "").slice(0, 600),
    faculty: String(input.faculty || "").slice(0, 180),
    clubDetails: String(input.clubDetails || "").slice(0, 400),
    updatedAt: Date.now()
  };
}

// ---------- default guide content (used the first time data/cet-data.json has no "guide" key) ----------
function defaultGuide() {
  return {
    checklist: ["Report to Main Block", "Verify certificates", "Get ID card", "Visit CCF"],
    academic: {
      S1: { subjects: ["Calculus", "Engineering Physics", "Engineering Mechanics"], notes: "First semester resources" },
      S2: { subjects: ["Vector Calculus", "Engineering Chemistry", "Basic Electrical"], notes: "Second semester resources" },
      S3: { subjects: ["Discrete Math", "Data Structures", "Logic Design"], notes: "Third semester CS resources" },
      S4: { subjects: ["Graph Theory", "Computer Org", "Operating Systems"], notes: "Fourth semester CS resources" }
    },
    driveLink: "https://drive.google.com/drive/folders/cet-study-drive",
    clubs: "Technical clubs include IEEE, ISTE, IEEE Computer Society. Arts club organizes annual Sargam festival.",
    events: ["Fresher Induction Day - Sept 1", "Sargam Festival - Oct 12", "Dhishna Tech Fest - Nov 5"],
    advice: ["Connect with seniors early", "Don't skip workshops", "Visit the library regularly"],
    whatsapp: "https://chat.whatsapp.com/cet-freshers-2026",
    libraryTiming: "9:00 AM - 7:00 PM on weekdays",
    libraryNotes: "Digital library access is available. Take library card from office.",
    transport: "College buses cover Sreekaryam, Kazhakootam, Thampanoor, and Nedumangad routes.",
    hostel: "Men's hostel and Ladies hostel admissions start after first allotment.",
    contacts: "Principal: principal@cet.ac.in | Hostel warden: hostel@cet.ac.in",
    faculty: "CS Advisor: Dr. Ajeesh Ramanujan"
  };
}

// ---------- API router ----------
async function handleApi(req, res, url) {
  if (req.method === "OPTIONS") return sendJson(res, 204, {});

  const data = readJson(DATA_FILE, {});

  if (req.method === "GET" && url.pathname === "/api/health") {
    return sendJson(res, 200, { ok: true, service: "cet-guide-backend", time: new Date().toISOString() });
  }

  // ----- session -----
  if (req.method === "GET" && url.pathname === "/api/session") {
    const userData = verifyToken(getCookie(req, "token"));
    if (!userData) return sendJson(res, 401, { error: "No active session." });
    if (userData.email === ADMIN_EMAIL) {
      return sendJson(res, 200, { user: { name: "CET Admin", email: userData.email, role: "admin" } });
    }
    const users = readJson(USERS_FILE, []);
    const user = users.find((u) => u.email === userData.email);
    if (!user) return sendJson(res, 401, { error: "User not found." });
    return sendJson(res, 200, { user: { name: user.name, email: user.email, role: user.role } });
  }

  // ----- guide content -----
  if (url.pathname === "/api/guide" && req.method === "GET") {
    return sendJson(res, 200, data.guide || defaultGuide());
  }
  if (url.pathname === "/api/guide" && req.method === "POST") {
    const body = await parseBody(req);
    data.guide = body;
    writeJson(DATA_FILE, data);
    return sendJson(res, 200, data.guide);
  }

  // ----- profile -----
  if (url.pathname === "/api/profile" && req.method === "GET") {
    const userData = verifyToken(getCookie(req, "token"));
    if (!userData) return sendJson(res, 401, { error: "Unauthorized" });
    const users = readJson(USERS_FILE, []);
    const user = users.find((u) => u.email === userData.email) || {
      name: "CET User",
      email: userData.email,
      role: userData.role
    };
    return sendJson(res, 200, {
      name: user.name,
      email: user.email,
      role: user.role,
      department: user.department || "",
      phone: user.phone || ""
    });
  }
  if (url.pathname === "/api/profile" && req.method === "POST") {
    const userData = verifyToken(getCookie(req, "token"));
    if (!userData) return sendJson(res, 401, { error: "Unauthorized" });
    const body = await parseBody(req);
    const users = readJson(USERS_FILE, []);
    const index = users.findIndex((u) => u.email === userData.email);
    if (index !== -1) {
      users[index] = {
        ...users[index],
        name: body.name || users[index].name,
        department: body.department,
        phone: body.phone
      };
      writeJson(USERS_FILE, users);
    }
    return sendJson(res, 200, { ok: true });
  }

  // ----- read-only curated data -----
  if (req.method === "GET" && url.pathname === "/api/cet") return sendJson(res, 200, data);
  if (req.method === "GET" && url.pathname === "/api/contacts") return sendJson(res, 200, data.contacts || []);
  if (req.method === "GET" && url.pathname === "/api/hods") return sendJson(res, 200, data.hods || []);
  if (req.method === "GET" && url.pathname === "/api/facilities") return sendJson(res, 200, data.facilities || []);
  if (req.method === "GET" && url.pathname === "/api/locations") return sendJson(res, 200, data.locations || []);
  if (req.method === "GET" && url.pathname === "/api/style-guide") {
    return sendJson(res, 200, { brand: data.brand, roles: data.roles, meta: data.meta });
  }

  // ----- signup / register -----
  if (req.method === "POST" && (url.pathname === "/api/auth/signup" || url.pathname === "/api/auth/register")) {
    const body = await parseBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const name = String(body.name || "Student").trim().slice(0, 80);
    const role = String(body.role || "student").trim().toLowerCase();
    const adminCode = String(body.adminCode || "").trim();

    if (!email.includes("@") || password.length < 4) {
      return sendJson(res, 400, { error: "Valid email and 4+ character password required." });
    }
    if (role === "admin" && adminCode !== ADMIN_SIGNUP_CODE) {
      return sendJson(res, 403, { error: "Incorrect admin code." });
    }
    const users = readJson(USERS_FILE, []);
    if (users.some((u) => u.email === email)) {
      return sendJson(res, 409, { error: "User already exists." });
    }
    const user = { id: crypto.randomUUID(), name, email, role, passwordHash: hashPassword(password), createdAt: Date.now() };
    users.push(user);
    writeJson(USERS_FILE, users);
    const token = makeToken(user);
    return sendJson(res, 201, { token, user: { name, email, role } }, { "set-cookie": authCookie(token) });
  }

  // ----- login -----
  if (req.method === "POST" && url.pathname === "/api/auth/login") {
    const body = await parseBody(req);
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");

    if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
      const user = { name: "CET Admin", email, role: "admin" };
      const token = makeToken(user);
      return sendJson(res, 200, { token, user }, { "set-cookie": authCookie(token) });
    }
    const users = readJson(USERS_FILE, []);
    const user = users.find((u) => u.email === email);
    if (!user || !verifyPassword(password, user.passwordHash)) {
      return sendJson(res, 401, { error: "Invalid credentials." });
    }
    const token = makeToken(user);
    return sendJson(
      res,
      200,
      { token, user: { name: user.name, email: user.email, role: user.role } },
      { "set-cookie": authCookie(token) }
    );
  }

  // ----- logout -----
  if (req.method === "POST" && url.pathname === "/api/auth/logout") {
    return sendJson(res, 200, { ok: true }, { "set-cookie": "token=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0" });
  }

  // ----- locations CRUD (admin) -----
  if (url.pathname === "/api/locations" && req.method === "POST") {
    const next = sanitizeLocation(await parseBody(req));
    if (!next) return sendJson(res, 400, { error: "Location name, lat and lng are required." });
    data.locations = [next, ...(data.locations || [])];
    writeJson(DATA_FILE, data);
    return sendJson(res, 201, next);
  }
  const locationMatch = url.pathname.match(/^\/api\/locations\/([^/]+)$/);
  if (locationMatch && req.method === "PUT") {
    const next = sanitizeLocation({ ...(await parseBody(req)), id: locationMatch[1] });
    if (!next) return sendJson(res, 400, { error: "Location name, lat and lng are required." });
    data.locations = (data.locations || []).map((item) => (item.id === locationMatch[1] ? next : item));
    writeJson(DATA_FILE, data);
    return sendJson(res, 200, next);
  }
  if (locationMatch && req.method === "DELETE") {
    data.locations = (data.locations || []).filter((item) => item.id !== locationMatch[1]);
    writeJson(DATA_FILE, data);
    return sendJson(res, 200, { ok: true });
  }

  sendJson(res, 404, { error: "API route not found." });
}

// ---------- static file serving ----------
function routePath(urlPath) {
  const safePath = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/g, "");
  return path.join(PUBLIC_DIR, safePath === "/" ? "index.html" : safePath);
}
function serveStatic(req, res, urlPath) {
  let filePath = routePath(urlPath);
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      // SPA-style fallback to index.html for unknown non-asset routes
      filePath = path.join(PUBLIC_DIR, "index.html");
    }
    const ext = path.extname(filePath).toLowerCase();
    fs.readFile(filePath, (readErr, content) => {
      if (readErr) {
        res.writeHead(404, { "content-type": "text/plain" });
        return res.end("Not found");
      }
      res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream" });
      res.end(content);
    });
  });
}

// ---------- main request handler ----------
const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
    } else {
      serveStatic(req, res, url.pathname);
    }
  } catch (err) {
    console.error("Request error:", err);
    sendJson(res, 500, { error: "Internal server error." });
  }
});

server.listen(PORT, () => {
  console.log(`CET Campus Guide running at http://localhost:${PORT}`);
  console.log(`Static frontend served from: ${PUBLIC_DIR}`);
  console.log(`Data file: ${DATA_FILE}`);
});
