document.addEventListener("click", (event) => {
  const snippet = event.target.closest(".snippet[data-content]");
  if (snippet) {
    const target = document.getElementById(snippet.dataset.target);
    const content = snippet.dataset.content;
    const snippetStart = target.value.indexOf(content);
    if (snippetStart >= 0) {
      const before = target.value.slice(0, snippetStart).trimEnd();
      const after = target.value.slice(snippetStart + content.length).trimStart();
      target.value = `${before}${before && after ? " " : ""}${after}`;
      setSnippetState(snippet, false);
    } else {
      const separator = target.value.trim() ? " " : "";
      target.value = `${target.value.trim()}${separator}${content}`;
      setSnippetState(snippet, true);
    }
    target.dispatchEvent(new Event("input", {bubbles: true}));
    target.focus();
  }
  if (event.target.matches("[data-close-dialog]")) event.target.closest("dialog").close();
});

function setSnippetState(snippet, selected) {
  snippet.classList.toggle("selected", selected);
  snippet.setAttribute("aria-pressed", String(selected));
  const prefix = selected ? "− " : "+ ";
  snippet.textContent = `${prefix}${snippet.dataset.label}`;
}

document.querySelectorAll(".snippet[data-content]").forEach((snippet) => {
  const target = document.getElementById(snippet.dataset.target);
  snippet.dataset.label = snippet.textContent.replace(/^\s*[+−]\s*/, "").trim();
  setSnippetState(snippet, Boolean(target && target.value.includes(snippet.dataset.content)));
  target?.addEventListener("input", () => setSnippetState(snippet, target.value.includes(snippet.dataset.content)));
});

const printButton = document.getElementById("print-note");
if (printButton) {
  printButton.addEventListener("click", () => {
    window.print();
    document.getElementById("print-confirm-dialog").showModal();
  });
}

function connectDiagnosisLookup(lookupId, codeId, descriptionId) {
  const lookup = document.getElementById(lookupId);
  if (lookup) {
    const syncDiagnosis = () => {
      const [code, ...description] = lookup.value.split(" — ");
      document.getElementById(codeId).value = code.trim().toUpperCase();
      document.getElementById(descriptionId).value = description.join(" — ").trim();
    };
    lookup.addEventListener("input", syncDiagnosis);
    lookup.addEventListener("change", syncDiagnosis);
  }
}

connectDiagnosisLookup("id_diagnosis_lookup", "id_diagnosis_code", "id_diagnosis_description");
connectDiagnosisLookup("id_additional_diagnosis_lookup", "id_additional_diagnosis_code", "id_additional_diagnosis_description");

const clientSelect = document.getElementById("id_client");
const clientDiagnosisData = document.getElementById("client-diagnoses");
if (clientSelect && clientDiagnosisData) {
  const diagnoses = JSON.parse(clientDiagnosisData.textContent);
  clientSelect.addEventListener("change", () => {
    const diagnosis = diagnoses[clientSelect.value] || {code: "", description: "", label: ""};
    const lookup = document.getElementById("id_diagnosis_lookup");
    lookup.value = diagnosis.label;
    document.getElementById("id_diagnosis_code").value = diagnosis.code;
    document.getElementById("id_diagnosis_description").value = diagnosis.description;
  });
}

const startTime = document.getElementById("id_start_time");
const duration = document.getElementById("id_duration_minutes");
const endTime = document.getElementById("id_end_time");
const calculatedEnd = document.getElementById("calculated-end-time");
const customMinutes = document.getElementById("id_custom_minutes");
if (startTime && duration && endTime && calculatedEnd) {
  const updateEndTime = () => {
    document.getElementById("custom-duration-field").hidden = duration.value !== "custom";
    const length = duration.value === "custom" ? Number(customMinutes.value) : Number(duration.value);
    if (!startTime.value || !length || length < 1 || length > 1439) {
      endTime.value = "";
      calculatedEnd.textContent = "after selecting a start time and valid duration";
      return;
    }
    const [hours, minutes] = startTime.value.split(":").map(Number);
    const totalMinutes = hours * 60 + minutes + length;
    const endMinutes = totalMinutes % (24 * 60);
    const value = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    endTime.value = value;
    const displayTime = new Date(2000, 0, 1, Math.floor(endMinutes / 60), endMinutes % 60);
    calculatedEnd.textContent = displayTime.toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});
    if (totalMinutes >= 1440) calculatedEnd.textContent += " (next day)";
  };
  startTime.addEventListener("input", updateEndTime);
  duration.addEventListener("change", updateEndTime);
  customMinutes.addEventListener("input", updateEndTime);
  updateEndTime();
}

document.querySelectorAll("[data-double-delete]").forEach((form) => {
  form.querySelector("[data-delete-submit]").disabled = false;
  form.addEventListener("submit", (event) => {
    if (!window.confirm(`Delete ${form.dataset.record}?`) ||
        !window.confirm("Final confirmation: permanently delete this client? This cannot be undone.")) {
      event.preventDefault();
    }
  });
});
document.querySelectorAll("dialog[data-auto-open]").forEach((dialog) => dialog.showModal());
document.querySelector("[data-open-final]")?.addEventListener("click", () => document.getElementById("final-delete-dialog").showModal());

const formatChoice = document.getElementById("id_note_format");
function updateNoteFormat() {
  if (!formatChoice) return;
  const structured = formatChoice.value === "structured";
  for (const [id, visible] of [["structured-editor", structured], ["soap-editor", !structured]]) {
    const panel = document.getElementById(id);
    panel.hidden = !visible;
    panel.querySelectorAll("input, select, textarea, button").forEach((field) => { field.disabled = !visible; });
  }
  ["subjective", "objective", "assessment", "plan"].forEach((name) => {
    document.getElementById(`id_${name}`).required = !structured;
  });
}
formatChoice?.addEventListener("change", updateNoteFormat);
updateNoteFormat();

document.querySelectorAll("[data-add-row]").forEach((button) => {
  button.addEventListener("click", () => {
    const group = button.closest(".repeat-group");
    const total = group.querySelector(`[name="${group.dataset.prefix}-TOTAL_FORMS"]`);
    if (Number(total.value) >= 50) return;
    const html = group.querySelector("template").innerHTML.replaceAll("__prefix__", total.value);
    group.querySelector(".repeat-rows").insertAdjacentHTML("beforeend", html);
    total.value = Number(total.value) + 1;
    group.querySelector(".repeat-row:last-child input, .repeat-row:last-child select")?.focus();
  });
});

document.querySelectorAll(".category-chip").forEach((chip) => {
  const group = chip.closest(".repeat-group");
  const findRow = () => Array.from(group.querySelectorAll(".repeat-row")).find((row) => row.querySelector("select").value === chip.dataset.category);
  const sync = () => {
    const row = findRow();
    const active = Boolean(row && !row.querySelector('[name$="-DELETE"]').checked);
    chip.classList.toggle("selected", active);
    chip.setAttribute("aria-pressed", String(active));
  };
  group.addEventListener("change", sync);
  sync();
  chip.addEventListener("click", () => {
    let row = findRow();
    if (row) {
      const remove = row.querySelector('[name$="-DELETE"]');
      remove.checked = !remove.checked;
      row.hidden = remove.checked;
    } else {
      const total = group.querySelector(`[name="${group.dataset.prefix}-TOTAL_FORMS"]`);
      if (Number(total.value) >= 50) return;
      group.querySelector(".repeat-rows").insertAdjacentHTML("beforeend", group.querySelector("template").innerHTML.replaceAll("__prefix__", total.value));
      total.value = Number(total.value) + 1;
      row = group.querySelector(".repeat-row:last-child");
      row.querySelector("select").value = chip.dataset.category;
    }
    sync();
    if (!row.hidden) row.querySelector("textarea")?.focus();
  });
});

const themeChoice = document.getElementById("theme-choice");
if (themeChoice) {
  const savedTheme = localStorage.getItem("sessionscribe-theme") || "auto";
  themeChoice.value = savedTheme;
  themeChoice.addEventListener("change", () => {
    const choice = themeChoice.value;
    localStorage.setItem("sessionscribe-theme", choice);
    if (choice === "auto") delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = choice;
  });
}

const paletteChoice = document.getElementById("id_profile-palette");
if (paletteChoice) {
  paletteChoice.addEventListener("change", () => {
    document.documentElement.dataset.palette = paletteChoice.value;
  });
}
