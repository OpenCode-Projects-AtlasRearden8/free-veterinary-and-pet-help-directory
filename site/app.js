(function () {
  const grid = document.getElementById("resource-grid");
  const search = document.getElementById("resource-search");
  const count = document.getElementById("result-count");
  const empty = document.getElementById("empty-state");
  const filters = Array.from(document.querySelectorAll(".filter"));
  const cards = grid ? Array.from(grid.querySelectorAll(".resource-card")) : [];
  const printButton = document.getElementById("print-button");

  if (printButton) {
    printButton.addEventListener("click", function () {
      window.print();
    });
  }

  if (!grid || !search || !count || !empty || !filters.length) {
    return;
  }

  let activeCategory = "all";

  function setActiveFilter(category) {
    activeCategory = category;
    filters.forEach(function (button) {
      const isActive = button.dataset.filter === category;
      button.classList.toggle("active", isActive);
      button.setAttribute("aria-pressed", String(isActive));
    });
  }

  function applyFilters() {
    const terms = search.value
      .toLowerCase()
      .split(/\s+/)
      .map(function (term) {
        return term.trim();
      })
      .filter(Boolean);
    let visible = 0;

    cards.forEach(function (card) {
      const categoryMatch = activeCategory === "all" || card.dataset.category === activeCategory;
      const haystack = card.dataset.search || "";
      const textMatch = terms.every(function (term) {
        return haystack.includes(term);
      });
      const show = categoryMatch && textMatch;
      card.hidden = !show;
      if (show) visible += 1;
    });

    count.textContent = "Showing " + visible + " listing" + (visible === 1 ? "" : "s");
    empty.hidden = visible !== 0;
  }

  filters.forEach(function (button) {
    button.addEventListener("click", function () {
      setActiveFilter(button.dataset.filter || "all");
      applyFilters();
    });
  });

  search.addEventListener("input", applyFilters);

  const hash = window.location.hash.replace("#", "");
  if (hash && filters.some(function (button) { return button.dataset.filter === hash; })) {
    setActiveFilter(hash);
  }

  applyFilters();
})();
