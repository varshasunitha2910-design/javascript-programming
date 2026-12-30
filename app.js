// Paste your documentation link between the quotes later
const DOC_URL = "https://drive.google.com/file/d/15np7d5VcTnrsNyDwXwgwEBmTum2gCJiV/view?usp=drivesdk";

// Form fields: [property name, label, input type]
const FIELDS = [
  ["firstName", "First name (required)", "text"], ["lastName", "Last name", "text"],
  ["nickname", "Nickname", "text"], ["phone", "Phone number", "tel"],
  ["phoneType", "Phone type", "select"], ["morePhones", "Additional phones (one per line)", "textarea"],
  ["email", "Email address", "email"], ["moreEmails", "Additional emails (one per line)", "textarea"],
  ["company", "Company", "text"], ["jobTitle", "Job title", "text"],
  ["address", "Address", "text"], ["birthday", "Birthday", "date"],
  ["tags", "Categories/Tags (comma separated)", "text"], ["notes", "Notes", "textarea"]
];

let contacts = loadData(KEYS.contacts, []);
let categories = loadData(KEYS.categories, ["Family", "Friends", "College", "Work"]);
let settings = loadData(KEYS.settings, { sort: "firstName" });
let filter = "All";
let editId = null;
let photo = "";
let preview = []; // imported contacts waiting for approval
const $ = id => document.getElementById(id);

// Turn "Friends, Gym" into ["Friends", "Gym"]
const tagList = c => (c.tags || "").split(",").map(t => t.trim()).filter(t => t);

// Save, then redraw the whole screen
function update() {
  saveData(KEYS.contacts, contacts);
  saveData(KEYS.categories, categories);
  saveData(KEYS.settings, settings);
  render();
}

function render() {
  const week = Date.now() - 7 * 24 * 60 * 60 * 1000;
  const stats = [["Total contacts", contacts.length],
    ["Favourites", contacts.filter(c => c.favourite).length],
    ["Categories", categories.length],
    ["Added in 7 days", contacts.filter(c => c.created > week).length]];
  $("stats").innerHTML = stats.map(s => `<div class="stat">${s[0]}<b>${s[1]}</b></div>`).join("");

  $("filters").innerHTML = ["All", "Favourites", ...categories].map(name =>
    `<button class="${name === filter ? "active" : ""}" data-name="${safe(name)}">${safe(name)}</button>`).join("");

  const word = $("search").value.toLowerCase().trim();
  const shown = contacts.filter(c => {
    const text = [c.firstName, c.lastName, c.phone, c.morePhones, c.email, c.moreEmails, c.company, c.tags, c.notes].join(" ").toLowerCase();
    const inFilter = filter === "All" || (filter === "Favourites" ? c.favourite : tagList(c).includes(filter));
    return inFilter && text.includes(word);
  });
  const key = settings.sort;
  shown.sort((a, b) => (a[key] || "").localeCompare(b[key] || ""));

  $("list").innerHTML = shown.map(cardHTML).join("") || "<p>No contacts to show. Add one or change your search.</p>";
  if (!contacts.length) $("list").innerHTML += `<button id="sampleBtn">Load sample contacts</button>`;

  // A-Z index: a letter is clickable only if a contact starts with it
  const firstLetter = c => (c[key] || c.firstName)[0].toUpperCase();
  $("letters").innerHTML = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map(letter => {
    const match = shown.find(c => firstLetter(c) === letter);
    return `<button ${match ? `data-jump="${match.id}"` : "disabled"}>${letter}</button>`;
  }).join("");
}

function openForm(contact) {
  editId = contact ? contact.id : null;
  $("formTitle").innerText = contact ? "Edit contact" : "Add contact";
  $("error").innerText = "";
  $("fields").innerHTML = FIELDS.map(f => {
    const value = safe(contact ? contact[f[0]] : "");
    let input = `<input id="${f[0]}" type="${f[2]}" value="${value}">`;
    if (f[2] === "textarea") input = `<textarea id="${f[0]}">${value}</textarea>`;
    if (f[2] === "select") input = `<select id="${f[0]}">` + ["Mobile", "Home", "Work"].map(o =>
      `<option ${o === value ? "selected" : ""}>${o}</option>`).join("") + "</select>";
    return `<label>${f[1]}${input}</label>`;
  }).join("");
  photo = contact && contact.photo || "";
  $("fields").innerHTML += `<label>Profile photo<input id="photoInput" type="file" accept="image/*"></label>
    <label class="row"><input id="removePhoto" type="checkbox" style="width:auto">Remove photo</label>`;
  // Shrink the chosen photo so it fits in localStorage
  $("photoInput").onchange = event => {
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 120;
      const side = Math.min(image.width, image.height);
      canvas.getContext("2d").drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, 120, 120);
      photo = canvas.toDataURL("image/jpeg", 0.8);
    };
    image.src = URL.createObjectURL(event.target.files[0]);
  };
  $("formBox").showModal();
}

// Returns an error message, or "" when everything is valid
function validate(c) {
  const today = new Date().toLocaleDateString("en-CA"); // gives YYYY-MM-DD
  if (!c.firstName) return "First name is required.";
  const phones = allPhones(c), emails = allEmails(c);
  if (!phones.length && !emails.length) return "Enter a phone number or an email address.";
  if (phones.some(p => !/^(\+91|0)?[6-9]\d{9}$/.test(p.replace(/[\s-]/g, "")))) return "Enter valid Indian mobile numbers, like +91 98765 43210.";
  if (emails.some(e => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) return "Enter valid email addresses.";
  if (c.birthday > today) return "Birthday cannot be in the future.";
  return "";
}

$("form").addEventListener("submit", event => {
  event.preventDefault(); // stop the page from reloading
  const data = {};
  FIELDS.forEach(f => data[f[0]] = $(f[0]).value.trim());
  const message = validate(data);
  if (message) { $("error").innerText = message; return; }
  const twin = findDuplicate(data, contacts.filter(c => c.id !== editId));
  if (twin && !confirm("Looks like a duplicate of " + fullName(twin) + ". Save anyway?")) return;
  data.photo = $("removePhoto").checked ? "" : photo;
  tagList(data).forEach(t => { if (!categories.includes(t)) categories.push(t); });
  if (editId) {
    Object.assign(contacts.find(c => c.id === editId), data); // copy new values over old
  } else {
    contacts.push({ ...data, id: Date.now(), created: Date.now(), favourite: false }); // ... copies all properties
  }
  $("formBox").close();
  update();
  showToast("Contact saved");
});

// One listener handles all card buttons (event delegation)
$("list").addEventListener("click", async event => {
  if (event.target.id === "sampleBtn") {
    const response = await fetch("data/seed.json");
    const samples = await response.json();
    contacts = samples.map((s, i) => ({ ...s, id: Date.now() + i, created: Date.now() }));
    update();
    return;
  }
  const action = event.target.dataset.action;
  if (!action) return;
  const contact = contacts.find(c => c.id === Number(event.target.closest(".card").dataset.id));
  if (action === "fav") { contact.favourite = !contact.favourite; update(); }
  if (action === "edit") openForm(contact);
  if (action === "view") { $("viewBox").innerHTML = detailsHTML(contact); $("viewBox").showModal(); }
  if (action === "delete" && confirm("Delete " + fullName(contact) + "?")) {
    contacts = contacts.filter(c => c !== contact);
    update();
  }
});

$("viewBox").addEventListener("click", event => {
  if ("close" in event.target.dataset) $("viewBox").close();
  const text = event.target.dataset.copy;
  if (text) navigator.clipboard.writeText(text).then(() => {
    event.target.innerText = "Copied";
  });
});

$("filters").addEventListener("click", e => { if (e.target.dataset.name) { filter = e.target.dataset.name; render(); } });
$("letters").addEventListener("click", e => {
  if (e.target.dataset.jump) document.querySelector(`[data-id="${e.target.dataset.jump}"]`).scrollIntoView({ behavior: "smooth" });
});
$("search").addEventListener("input", render);
$("sort").addEventListener("change", () => { settings.sort = $("sort").value; update(); });
$("addBtn").addEventListener("click", () => openForm());
$("cancelBtn").addEventListener("click", () => $("formBox").close());

// Navigation
function goTo(name, id) {
  filter = name;
  $("search").value = "";
  render();
  $(id).scrollIntoView({ behavior: "smooth" });
}
$("navHome").onclick = () => { filter = "All"; render(); window.scrollTo(0, 0); };
$("navContacts").onclick = () => goTo("All", "list");
$("navFav").onclick = () => goTo("Favourites", "filters");
$("navCat").onclick = () => goTo("All", "filters");
$("navDoc").onclick = () => {
  if (DOC_URL) window.open(DOC_URL, "_blank");
  else alert("Documentation will be available soon.");
};

$("sort").value = settings.sort;
render();

// ---------- Tags ----------
function showTags() {
  $("toolBox").innerHTML = tagsHTML();
  if (!$("toolBox").open) $("toolBox").showModal();
}
$("tagsBtn").onclick = showTags;

// ---------- Import ----------
$("importFile").onchange = async event => {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const text = await file.text();
    const list = readFile(file.name, text);
    if (file.name.toLowerCase().endsWith(".json")) {
      (JSON.parse(text).categories || []).forEach(t => { if (!categories.includes(t)) categories.push(t); });
      update();
    }
    const seen = [...contacts];
    preview = list.map(c => {
      const item = { data: c, error: validate(c), twin: findDuplicate(c, seen) };
      seen.push(c);
      return item;
    });
    $("toolBox").innerHTML = previewHTML(preview);
    $("toolBox").showModal();
  } catch (error) {
    alert("Could not read this file.");
  }
  event.target.value = "";
};

$("toolBox").onclick = event => {
  const action = event.target.dataset.tool;
  const old = event.target.dataset.tag;
  if (action === "close") $("toolBox").close();
  if (action === "add" || action === "rename") {
    const name = (prompt("Tag name", old || "") || "").trim();
    if (!name) return;
    if (name.includes(",") || ["All", "Favourites", ...categories].includes(name)) return alert("Use a new name without commas.");
    if (action === "add") categories.push(name);
    else changeTag(old, name);
    update(); showTags();
  }
  if (action === "delete" && confirm("Delete the tag " + old + "? Contacts are kept.")) {
    changeTag(old, "");
    update(); showTags();
  }
  if (action === "import") {
    const chosen = [...document.querySelectorAll(".pick:checked")].map(box => preview[box.value]);
    const twins = chosen.filter(item => item.twin).length;
    if (twins && !confirm("Import " + twins + " duplicate contact(s) too?")) return;
    chosen.forEach((item, i) => {
      contacts.push({ ...item.data, id: Date.now() + i, created: Date.now() });
      tagList(item.data).forEach(t => { if (!categories.includes(t)) categories.push(t); });
    });
    update();
    $("toolBox").close();
    showToast(chosen.length + " contact(s) imported");
  }
};

// Rename a tag everywhere (an empty new name deletes it)
function changeTag(old, name) {
  categories = categories.map(t => t === old ? name : t).filter(t => t);
  contacts.forEach(c => c.tags = tagList(c).map(t => t === old ? name : t).filter(t => t).join(", "));
  if (filter === old) filter = "All";
}

$("export").onchange = () => {
  if ($("export").value) exportData($("export").value);
  $("export").value = "";
};
