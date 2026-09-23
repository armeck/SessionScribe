document.addEventListener("click", (event) => {
  const snippet = event.target.closest(".snippet");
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

document.querySelectorAll(".snippet").forEach((snippet) => {
  const target = document.getElementById(snippet.dataset.target);
  snippet.dataset.label = snippet.textContent.replace(/^\s*[+−]\s*/, "").trim();
  setSnippetState(snippet, Boolean(target && target.value.includes(snippet.dataset.content)));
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
if (startTime && duration && endTime && calculatedEnd) {
  const updateEndTime = () => {
    if (!startTime.value || !duration.value) return;
    const [hours, minutes] = startTime.value.split(":").map(Number);
    const endMinutes = (hours * 60 + minutes + Number(duration.value)) % (24 * 60);
    const value = `${String(Math.floor(endMinutes / 60)).padStart(2, "0")}:${String(endMinutes % 60).padStart(2, "0")}`;
    endTime.value = value;
    const displayTime = new Date(2000, 0, 1, Math.floor(endMinutes / 60), endMinutes % 60);
    calculatedEnd.textContent = displayTime.toLocaleTimeString([], {hour: "numeric", minute: "2-digit"});
  };
  startTime.addEventListener("input", updateEndTime);
  duration.addEventListener("change", updateEndTime);
  updateEndTime();
}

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
