// Stops typed text from being treated as HTML
function safe(text) {
  return String(text || "").replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
}

function fullName(c) {
  return (c.firstName + " " + (c.lastName || "")).trim();
}

function showToast(message) {
  const toast = document.getElementById("toast");
  toast.innerText = message;
  toast.style.display = "block";
  setTimeout(() => toast.style.display = "none", 2500);
}

// Build one contact card
function cardHTML(c) {
  const initials = (c.firstName[0] + (c.lastName || "").charAt(0)).toUpperCase();
  return `<article class="card" data-id="${c.id}">
    <div class="top">${c.photo ? `<img class="avatar" src="${safe(c.photo)}" alt="">` : `<span class="avatar">${safe(initials)}</span>`}
      <button class="star" data-action="fav" aria-label="Favourite">${c.favourite ? "★" : "☆"}</button></div>
    <h3>${safe(fullName(c))}</h3>
    <p>📞 ${safe(c.phone) || "No phone"}<br>✉️ ${safe(c.email) || "No email"}<br>🏷️ ${safe(c.tags) || "No tags"}</p>
    <div class="actions">
      <button data-action="view">View</button>
      <button data-action="edit">Edit</button>
      <button data-action="delete">Delete</button>
    </div></article>`;
}

// Full details popup with call, email, WhatsApp and copy
function detailsHTML(c) {
  let rows = "";
  FIELDS.forEach(f => {
    if (c[f[0]]) rows += `<p><b>${f[1]}:</b> ${safe(c[f[0]])}</p>`;
  });
  let links = "";
  if (c.phone) {
    let number = c.phone.replace(/\D/g, "").slice(-10);
    links += `<a class="btn" href="tel:${safe(c.phone.replace(/[^\d+]/g, ""))}">Call</a>
      <a class="btn" href="https://wa.me/91${number}" target="_blank">WhatsApp</a>
      <button data-copy="${safe(c.phone)}">Copy phone</button>`;
  }
  lines(c.morePhones).forEach(p => {
    links += `<a class="btn" href="tel:${safe(p.replace(/[^\d+]/g, ""))}">Call ${safe(p)}</a><button data-copy="${safe(p)}">Copy ${safe(p)}</button>`;
  });
  lines(c.moreEmails).forEach(e => {
    links += `<a class="btn" href="mailto:${safe(e)}">Email ${safe(e)}</a><button data-copy="${safe(e)}">Copy ${safe(e)}</button>`;
  });
  if (c.email) {
    links += `<a class="btn" href="mailto:${safe(c.email)}">Email</a>
      <button data-copy="${safe(c.email)}">Copy email</button>`;
  }
  return `<h2>${safe(fullName(c))}</h2>${rows}<div class="actions">${links}<button data-close>Close</button></div>`;
}

function tagsHTML() {
  return "<h2>Manage tags</h2>" + categories.map(t => `<div class="row"><b>${safe(t)}</b>
    <button data-tool="rename" data-tag="${safe(t)}">Rename</button>
    <button data-tool="delete" data-tag="${safe(t)}">Delete</button></div>`).join("") +
    `<button data-tool="add" class="primary">Add tag</button> <button data-tool="close">Close</button>`;
}

// Valid rows are ticked; duplicates start unticked; invalid rows are blocked
function previewHTML(items) {
  return "<h2>Import preview</h2>" + items.map((item, i) => `<label class="row">
    <input type="checkbox" class="pick" value="${i}" ${item.error ? "disabled" : item.twin ? "" : "checked"}>
    ${safe(fullName(item.data))} ${safe(item.data.phone || item.data.email)}
    <span class="error">${safe(item.error || (item.twin ? "Duplicate" : ""))}</span></label>`).join("") +
    `<button data-tool="import" class="primary">Import selected</button> <button data-tool="close">Cancel</button>`;
}
