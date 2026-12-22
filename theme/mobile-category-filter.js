
/* ============================================================
   Mobile research category filter
   Muhammad Rehan

   Reuses Quarto's existing category data and filtering logic.
   ============================================================ */

document.addEventListener("DOMContentLoaded", function () {

  const listing = document.querySelector(
    "#listing-publications, #listing-presentations"
  );

  const categoryList = document.querySelector(
    "#quarto-margin-sidebar .quarto-listing-category"
  );

  if (!listing || !categoryList) return;

  const categories = Array.from(
    categoryList.querySelectorAll(".category[data-category]")
  );

  if (!categories.length) return;

  if (document.querySelector(".mobile-category-filter")) return;

  // Create the mobile filter container.

  const wrapper = document.createElement("div");
  wrapper.className = "mobile-category-filter";

  // Create an accessible label.

  const label = document.createElement("label");
  label.htmlFor = "mobile-research-category";
  label.textContent = "Filter by research area";

  // Create a native dropdown.

  const select = document.createElement("select");
  select.id = "mobile-research-category";
  select.className = "mobile-category-select";

  // Generate options from Quarto's existing categories.

  categories.forEach(function (category) {

    const option = document.createElement("option");

    option.value = category.dataset.category;
    option.textContent = category.textContent.trim();

    if (option.value === "") {
      const archiveName = listing.id === "listing-publications"
        ? "publications"
        : "presentations";

      option.textContent = option.textContent.replace(
        /^All\b/,
        "All " + archiveName
      );
    }

    select.appendChild(option);

  });

  // Connect the dropdown to Quarto's filtering function.

  select.addEventListener("change", function () {

    if (typeof window.quartoListingCategory === "function") {
      window.quartoListingCategory(select.value);
    }

  });

  // Synchronize the dropdown with the desktop category selection.

  function syncSelection() {

    const activeCategory = categoryList.querySelector(
      ".category.active"
    );

    select.value = activeCategory
      ? activeCategory.dataset.category
      : "";

  }

  const observer = new MutationObserver(syncSelection);

  observer.observe(categoryList, {
    attributes: true,
    attributeFilter: ["class"],
    subtree: true
  });

  window.addEventListener("hashchange", syncSelection);

  // Insert the filter immediately before the academic archive.

  wrapper.appendChild(label);
  wrapper.appendChild(select);

  listing.before(wrapper);

  syncSelection();

});
