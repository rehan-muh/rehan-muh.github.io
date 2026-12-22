/* ============================================================
   CV mobile section index
   Muhammad Rehan

   Reuses Quarto's existing table of contents.
   ============================================================ */

function initCVNavigation() {

  const main = document.querySelector("#quarto-document-content");
  const toc = document.querySelector("#TOC");
  const firstSection = document.querySelector("#general-information");

  if (!main || !toc || !firstSection) {
    console.warn("CV navigation: required elements not found.");
    return;
  }

  if (document.querySelector(".cv-mobile-index")) return;

  const links = Array.from(
    toc.querySelectorAll("ul > li > a")
  ).filter(function (link) {
    return link.hash && document.getElementById(link.hash.slice(1));
  });

  if (!links.length) {
    console.warn("CV navigation: no section links found.");
    return;
  }

  // Create the collapsible section index.

  const index = document.createElement("details");
  index.className = "cv-mobile-index";

  const summary = document.createElement("summary");

  const label = document.createElement("span");
  label.className = "cv-index-label";
  label.textContent = "Section index";

  const count = document.createElement("span");
  count.className = "cv-index-count";
  count.textContent =
    "01–" + String(links.length).padStart(2, "0");

  summary.append(label, count);

  // Build navigation from the existing table of contents.

  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "CV section index");

  const list = document.createElement("ol");

  links.forEach(function (source, i) {

    const item = document.createElement("li");
    const link = document.createElement("a");

    link.href = source.hash;

    const number = document.createElement("span");
    number.className = "cv-index-number";
    number.textContent = String(i + 1).padStart(2, "0");
    number.setAttribute("aria-hidden", "true");

    const title = document.createElement("span");
    title.textContent = source.textContent.trim();

    link.append(number, title);
    item.appendChild(link);
    list.appendChild(item);

    // Navigate within the current page.

    link.addEventListener("click", function (event) {

      if (event.ctrlKey || event.metaKey ||
          event.shiftKey || event.altKey) return;

      const hash = source.hash;
      const target = document.getElementById(hash.slice(1));

      if (!target) return;

      event.preventDefault();
      event.stopPropagation();

      index.open = false;

      const heading = target.querySelector("h2") || target;

      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });

      if (window.location.hash !== hash) {
        history.pushState(null, "", hash);
      }

      target.scrollIntoView({
        behavior: "instant",
        block: "start"
      });

    });

  });

  nav.appendChild(list);
  index.append(summary, nav);

  // Insert before the first CV section.

  firstSection.before(index);

  console.info(
    "CV navigation initialized:",
    links.length,
    "sections."
  );

}

// Initialize regardless of document loading state.

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initCVNavigation);
} else {
  initCVNavigation();
}