document.addEventListener("click", (event) => {
  const snippet = event.target.closest(".snippet");
  if (snippet) {
    const target = document.getElementById(snippet.dataset.target);
    const separator = target.value.trim() ? " " : "";
    target.value = `${target.value.trim()}${separator}${snippet.dataset.content}`;
    target.focus();
  }
  if (event.target.matches("[data-close-dialog]")) event.target.closest("dialog").close();
});

const printButton = document.getElementById("print-note");
if (printButton) {
  printButton.addEventListener("click", () => {
    window.print();
    document.getElementById("print-confirm-dialog").showModal();
  });
}

const diagnosisPicker = document.getElementById("id_diagnosis_picker");
if (diagnosisPicker) {
  diagnosisPicker.addEventListener("change", () => {
    if (diagnosisPicker.value && diagnosisPicker.value !== "OTHER") {
      document.getElementById("id_diagnosis_code").value = diagnosisPicker.value;
      document.getElementById("id_diagnosis_description").value = diagnosisPicker.options[diagnosisPicker.selectedIndex].text.split(" — ").slice(1).join(" — ");
    }
  });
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
