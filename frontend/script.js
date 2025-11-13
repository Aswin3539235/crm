(() => {
  const STORAGE_KEY = "crmContacts";
  const SYNC_KEY = "crmLastSynced";

  const elements = {
    form: document.querySelector("#contactForm"),
    id: document.querySelector("#contactId"),
    name: document.querySelector("#name"),
    email: document.querySelector("#email"),
    phone: document.querySelector("#phone"),
    company: document.querySelector("#company"),
    tags: document.querySelector("#tags"),
    reset: document.querySelector("#resetForm"),
    totalContacts: document.querySelector("#totalContacts"),
    recentContact: document.querySelector("#recentContact"),
    lastSynced: document.querySelector("#lastSynced"),
    search: document.querySelector("#searchInput"),
    tableBody: document.querySelector("#contactTableBody"),
    rowTemplate: document.querySelector("#contactRowTemplate"),
    exportButton: document.querySelector("#exportContacts"),
    importInput: document.querySelector("#importFile"),
    toast: document.querySelector("#toast"),
  };

  let contacts = loadPersistedContacts();

  renderContacts();
  updateStats();
  preloadLastSynced();

  elements.form.addEventListener("submit", (event) => {
    event.preventDefault();

    const payload = collectFormData();
    if (!payload) {
      return;
    }

    const existingIndex = contacts.findIndex((c) => c.id === payload.id);

    if (existingIndex >= 0) {
      contacts[existingIndex] = payload;
      showToast(`Updated contact for ${payload.name}`);
    } else {
      contacts.push(payload);
      showToast(`Added contact for ${payload.name}`);
    }

    persistContacts();
    renderContacts();
    updateStats(payload);
    elements.form.reset();
    elements.id.value = "";
  });

  elements.reset.addEventListener("click", () => {
    elements.id.value = "";
  });

  elements.search.addEventListener("input", () => {
    renderContacts(elements.search.value.trim().toLowerCase());
  });

  elements.exportButton.addEventListener("click", handleExport);
  elements.importInput.addEventListener("change", handleImport);

  elements.tableBody.addEventListener("click", (event) => {
    const action = event.target?.dataset?.action;
    if (!action) return;

    const row = event.target.closest("tr");
    const contactId = row?.dataset?.id;
    if (!contactId) return;

    const contact = contacts.find((c) => c.id === contactId);
    if (!contact) return;

    if (action === "edit") {
      populateForm(contact);
    }

    if (action === "delete") {
      if (confirm(`Delete contact for ${contact.name}?`)) {
        contacts = contacts.filter((c) => c.id !== contactId);
        persistContacts();
        renderContacts();
        updateStats();
        showToast(`Deleted contact for ${contact.name}`);
      }
    }
  });

  function collectFormData() {
    const id = elements.id.value || crypto.randomUUID();
    const name = elements.name.value.trim();
    const email = elements.email.value.trim();

    if (!name || !email) {
      showToast("Name and email are required.", true);
      return null;
    }

    return {
      id,
      name,
      email,
      phone: elements.phone.value.trim(),
      company: elements.company.value.trim(),
      tags: elements.tags.value
        .split(",")
        .map((tag) => tag.trim())
        .filter(Boolean),
      updatedAt: new Date().toISOString(),
    };
  }

  function populateForm(contact) {
    elements.id.value = contact.id;
    elements.name.value = contact.name;
    elements.email.value = contact.email;
    elements.phone.value = contact.phone ?? "";
    elements.company.value = contact.company ?? "";
    elements.tags.value = contact.tags?.join(", ") ?? "";
    elements.name.focus();
  }

  function renderContacts(searchTerm = "") {
    const tbody = elements.tableBody;
    tbody.innerHTML = "";

    const filtered = contacts.filter((contact) => {
      if (!searchTerm) return true;
      return Object.values(contact)
        .flat()
        .join(" ")
        .toLowerCase()
        .includes(searchTerm);
    });

    if (!filtered.length) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="empty">No contacts to display</td></tr>';
      return;
    }

    const fragment = document.createDocumentFragment();
    filtered
      .slice()
      .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
      .forEach((contact) => {
        const row = elements.rowTemplate.content.firstElementChild.cloneNode(
          true
        );
        row.dataset.id = contact.id;
        row.querySelector('[data-field="name"]').textContent = contact.name;
        row.querySelector('[data-field="email"]').textContent = contact.email;
        row.querySelector('[data-field="phone"]').textContent =
          contact.phone || "—";
        row.querySelector('[data-field="company"]').textContent =
          contact.company || "—";
        row.querySelector('[data-field="tags"]').textContent = contact.tags?.join(", ") || "—";
        fragment.appendChild(row);
      });

    tbody.appendChild(fragment);
  }

  function updateStats(recentContact = null) {
    elements.totalContacts.textContent = contacts.length.toString();
    const latest =
      recentContact ||
      contacts
        .slice()
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0];
    elements.recentContact.textContent = latest?.name ?? "—";
  }

  function persistContacts() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  }

  function loadPersistedContacts() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed;
    } catch {
      return [];
    }
  }

  function handleExport() {
    if (!contacts.length) {
      showToast("No contacts to export.", true);
      return;
    }

    const header = ["id", "name", "email", "phone", "company", "tags", "updatedAt"];
    const rows = contacts.map((contact) =>
      header
        .map((key) => serializeValue(contact[key]))
        .join(",")
    );
    const csv = [header.join(","), ...rows].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `crm-contacts-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    setLastSynced();
    showToast("Contacts exported to CSV.");
  }

  function handleImport(event) {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = reader.result;
      if (typeof text !== "string") {
        showToast("Unable to read file.", true);
        return;
      }
      const imported = parseCsv(text);
      if (!imported.length) {
        showToast("No contacts found in file.", true);
        return;
      }

      const merged = mergeContacts(imported);
      contacts = merged;
      persistContacts();
      renderContacts();
      updateStats();
      setLastSynced(file.lastModified ? new Date(file.lastModified) : new Date());
      elements.importInput.value = "";
      showToast(`Imported ${imported.length} contact(s).`);
    };

    reader.onerror = () => {
      showToast("Failed to read file.", true);
    };

    reader.readAsText(file);
  }

  function mergeContacts(importedContacts) {
    const map = new Map(contacts.map((contact) => [contact.id, contact]));
    importedContacts.forEach((incoming) => {
      if (!incoming.id) {
        incoming.id = crypto.randomUUID();
      }
      const existing = map.get(incoming.id);
      if (!existing) {
        map.set(incoming.id, incoming);
        return;
      }
      const existingUpdated = new Date(existing.updatedAt || 0).getTime();
      const incomingUpdated = new Date(incoming.updatedAt || 0).getTime();
      if (incomingUpdated >= existingUpdated) {
        map.set(incoming.id, { ...existing, ...incoming });
      }
    });
    return Array.from(map.values());
  }

  function serializeValue(value) {
    if (Array.isArray(value)) {
      value = value.join("|");
    }
    if (value === undefined || value === null) return "";
    const escaped = String(value).replace(/"/g, '""');
    if (/[",\n]/.test(escaped)) {
      return `"${escaped}"`;
    }
    return escaped;
  }

  function parseCsv(csvText) {
    const lines = csvText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (!lines.length) return [];

    const [headerLine, ...rows] = lines;
    const headers = splitCsvLine(headerLine);

    return rows
      .map((line) => splitCsvLine(line))
      .map((cells) =>
        headers.reduce((acc, key, index) => {
          let value = cells[index] ?? "";
          if (key === "tags") {
            value = value ? value.split("|").map((tag) => tag.trim()).filter(Boolean) : [];
          }
          acc[key] = value;
          return acc;
        }, {})
      )
      .map((contact) => ({
        id: contact.id || crypto.randomUUID(),
        name: contact.name || "",
        email: contact.email || "",
        phone: contact.phone || "",
        company: contact.company || "",
        tags: Array.isArray(contact.tags) ? contact.tags : [],
        updatedAt: contact.updatedAt || new Date().toISOString(),
      }))
      .filter((contact) => contact.name && contact.email);
  }

  function splitCsvLine(line) {
    const cells = [];
    let current = "";
    let insideQuotes = false;

    for (let i = 0; i < line.length; i += 1) {
      const char = line[i];
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        insideQuotes = !insideQuotes;
      } else if (char === "," && !insideQuotes) {
        cells.push(current);
        current = "";
      } else {
        current += char;
      }
    }

    cells.push(current);
    return cells;
  }

  function showToast(message, isError = false) {
    const toast = elements.toast;
    toast.textContent = message;
    toast.classList.toggle("error", isError);
    toast.classList.add("visible");
    clearTimeout(toast.dataset.timeout);
    const timeout = window.setTimeout(() => {
      toast.classList.remove("visible");
      delete toast.dataset.timeout;
    }, 3000);
    toast.dataset.timeout = timeout;
  }

  function preloadLastSynced() {
    const cached = localStorage.getItem(SYNC_KEY);
    if (!cached) return;
    elements.lastSynced.textContent = formatTimestamp(cached);
  }

  function setLastSynced(date = new Date()) {
    const timestamp = date.toISOString();
    localStorage.setItem(SYNC_KEY, timestamp);
    elements.lastSynced.textContent = formatTimestamp(timestamp);
  }

  function formatTimestamp(timestamp) {
    try {
      return new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(timestamp));
    } catch {
      return timestamp;
    }
  }
})();

