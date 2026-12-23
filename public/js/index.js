// Home page: browse, search and filter recipes.
// The filter form uses GET, so the browser puts the filters in the URL and
// reloads the page. That way Back, refresh and sharing a link all work.

const form = $("#filters");
const results = $("#results");
const page = Number(params.get("page")) || 1;
const LIMIT = 12;

form.category.insertAdjacentHTML("beforeend", optionList(CATEGORIES));
$("#diets").innerHTML = DIETS.map((diet) => `
    <label class="chip"><input type="checkbox" name="dietary" value="${diet}">${diet}</label>
`).join("");

// The big picture is only for the start page, not for search results
$("#hero").hidden = location.search !== "";

// Show the filters from the URL in the form
for (const name of ["search", "category", "cuisine", "difficulty", "max_prep_time"]) {
    form.elements[name].value = params.get(name) || "";
}
for (const box of document.querySelectorAll("[name=dietary]")) {
    box.checked = params.getAll("dietary").includes(box.value);
}

load(results, async () => {
    const query = new URLSearchParams({ page, limit: LIMIT });

    // Leave out filters that are empty
    for (const name of ["search", "category", "cuisine", "difficulty", "max_prep_time"]) {
        if (params.get(name)) query.set(name, params.get(name));
    }

    // ?dietary=vegan&dietary=nut-free becomes "vegan,nut-free" for the API
    const diets = params.getAll("dietary").join(",");
    if (diets) query.set("dietary", diets);

    const [{ recipes }] = await Promise.all([api(`/recipes?${query}`), loadFavoriteIds()]);

    results.innerHTML =
        recipeGrid(recipes, page > 1 ? "No more recipes." : "No recipes match. Try fewer filters.") +
        // A full page means that there may be another one
        pager(page, recipes.length === LIMIT);
});
