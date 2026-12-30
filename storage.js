// Separate localStorage keys
const KEYS = { contacts: "cb_contacts", categories: "cb_categories", settings: "cb_settings" };

// Read saved data. If nothing is saved (or it is damaged), use the fallback.
function loadData(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) || fallback;
  } catch (error) {
    return fallback;
  }
}

// localStorage stores only text, so convert to JSON first
function saveData(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

// ---------- Helpers ----------
const lines = text => (text || "").split("\n").map(x => x.trim()).filter(x => x);
const allPhones = c => [c.phone, ...lines(c.morePhones)].filter(x => x);
const allEmails = c => [c.email, ...lines(c.moreEmails)].filter(x => x);

// Duplicate = same phone number (last 10 digits) or same email
function findDuplicate(c, list) {
  const keys = x => [...allPhones(x).map(p => p.replace(/\D/g, "").slice(-10)), ...allEmails(x).map(e => e.toLowerCase())];
  const mine = keys(c);
  return list.find(other => keys(other).some(k => mine.includes(k)));
}

// ---------- Import ----------
const COLUMNS = ["firstName", "lastName", "nickname", "phone", "phoneType", "morePhones", "email", "moreEmails",
  "company", "jobTitle", "address", "birthday", "tags", "notes", "favourite", "photo"];

// Keep only known fields, as clean text
function clean(raw) {
  const c = {};
  COLUMNS.forEach(k => c[k] = String((raw && raw[k]) || "").trim());
  c.favourite = c.favourite === "true";
  if (!c.photo.startsWith("data:image/")) c.photo = "";
  return c;
}

// Split CSV text into rows, allowing commas and new lines inside quotes
function parseCSV(text) {
  const rows = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i], row = rows[rows.length - 1];
    if (quoted && ch === '"' && text[i + 1] === '"') { row[row.length - 1] += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) row.push("");
    else if (ch === "\n" && !quoted) rows.push([""]);
    else if (ch !== "\r") row[row.length - 1] += ch;
  }
  return rows.filter(r => r.join(""));
}

function parseVCard(text) {
  const unfolded = text.replace(/\r/g, "").replace(/\n[ \t]/g, "");
  return unfolded.split("BEGIN:VCARD").slice(1).map(card => {
    const c = {};
    const more = (first, rest, value) => {
      if (!c[first]) c[first] = value;
      else c[rest] = (c[rest] ? c[rest] + "\n" : "") + value;
    };
    let display = "";
    lines(card).forEach(line => {
      const colon = line.indexOf(":");
      const name = line.slice(0, colon).split(";")[0].replace(/^item\d+\./i, "").toUpperCase();
      const value = line.slice(colon + 1).replace(/\\n/gi, "\n").replace(/\\([,;\\])/g, "$1");
      if (name === "N") [c.lastName, c.firstName] = value.split(";");
      if (name === "FN") display = value;
      if (name === "TEL") more("phone", "morePhones", value);
      if (name === "EMAIL") more("email", "moreEmails", value);
      if (name === "ADR") c.address = value.split(";").filter(x => x).join(", ");
      const simple = { ORG: "company", TITLE: "jobTitle", NOTE: "notes", BDAY: "birthday", NICKNAME: "nickname", CATEGORIES: "tags" };
      if (simple[name]) c[simple[name]] = value;
    });
    c.firstName = c.firstName || display;
    return c;
  });
}

function readFile(name, text) {
  text = text.replace(/^\uFEFF/, "");
  const type = name.split(".").pop().toLowerCase();
  if (type === "vcf") return parseVCard(text).map(clean);
  if (type === "json") {
    const data = JSON.parse(text);
    return (data.contacts || data).map(clean);
  }
  const [header, ...rows] = parseCSV(text);
  return rows.map(row => clean(Object.fromEntries(header.map((h, i) => [h.trim(), row[i]]))));
}

// ---------- Export ----------
function toCSV(list) {
  const quote = v => '"' + String(v || "").replace(/"/g, '""') + '"';
  return [COLUMNS.join(","), ...list.map(c => COLUMNS.map(k => quote(c[k])).join(","))].join("\n");
}

function toVCard(list) {
  const e = v => String(v || "").replace(/([\\,;])/g, "\\$1").replace(/\n/g, "\\n");
  return list.map(c => ["BEGIN:VCARD", "VERSION:3.0",
    `N:${e(c.lastName)};${e(c.firstName)};;;`, `FN:${e(c.firstName + " " + (c.lastName || ""))}`,
    ...allPhones(c).map(p => "TEL:" + p), ...allEmails(c).map(m => "EMAIL:" + m),
    "NICKNAME:" + e(c.nickname), "ORG:" + e(c.company), "TITLE:" + e(c.jobTitle),
    "ADR:;;" + e(c.address) + ";;;;", "BDAY:" + (c.birthday || ""),
    "CATEGORIES:" + (c.tags || ""), "NOTE:" + e(c.notes), "END:VCARD"].join("\r\n")).join("\r\n");
}

// Create a file in the browser and download it
function exportData(type) {
  let text, extension = type;
  if (type === "csv") text = toCSV(contacts);
  if (type === "vcf") text = toVCard(contacts);
  if (type === "json") text = JSON.stringify(contacts, null, 2);
  if (type === "backup") { text = JSON.stringify({ contacts, categories, settings }, null, 2); extension = "json"; }
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([text]));
  link.download = (type === "backup" ? "backup" : "contacts") + "." + extension;
  link.click();
}
