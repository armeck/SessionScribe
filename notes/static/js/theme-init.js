(function () {
  const choice = localStorage.getItem("sessionscribe-theme") || "auto";
  if (choice === "light" || choice === "dark") {
    document.documentElement.dataset.theme = choice;
  }
})();
