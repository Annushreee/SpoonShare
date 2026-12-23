// Admin dashboard. The backend refuses these requests for anyone who is not an admin.

if (!getToken()) goToLogin();

const table = $("#table");
const filters = $("#filters");
const tab = params.get("tab") === "recipes" ? "recipes" : "users";
const page = Number(params.get("page")) || 1;
const LIMIT = 20;
const STATUSES = { users: ["active", "pending", "banned"], recipes: ["published", "hidden"] };

$(`#tab-${tab}`).setAttribute("aria-current", "page");
filters.tab.value = tab;
filters.search.value = params.get("search") || "";
filters.status.insertAdjacentHTML("beforeend", optionList(STATUSES[tab], params.get("status")));

const button = (action, id, text, style = "secondary") =>
    `<button class="button small ${style}" data-action="${action}" data-id="${id}">${text}</button>`;

const badge = (status) => `<span class="badge ${status}">${status}</span>`;

const userRow = (user) => `
    <tr>
        <td>${profileLink(user.username)}<br><small class="muted">${esc(user.email)}</small></td>
        <td>${esc(user.role)}</td>
        <td>${user.recipe_count}</td>
        <td>${formatDate(user.created_at)}</td>
        <td>${badge(user.status)}</td>
        <td class="row-actions">${user.role === "admin" ? "" :
            (user.status === "active" ? "" :
                button("activate", user.id, user.status === "pending" ? "Approve" : "Unban")) +
            (user.status === "banned" ? "" : button("ban", user.id, "Ban", "danger"))}</td>
    </tr>`;

// A hidden recipe has no public page, so its title is not a link
const recipeRow = (recipe) => `
    <tr>
        <td>${recipe.is_published
            ? `<a href="recipe.html?id=${recipe.id}">${esc(recipe.title)}</a>`
            : esc(recipe.title)}</td>
        <td>${profileLink(recipe.username)}</td>
        <td>${formatDate(recipe.created_at)}</td>
        <td>${badge(recipe.is_published ? "published" : "hidden")}</td>
        <td class="row-actions">
            ${recipe.is_published ? button("hide", recipe.id, "Hide") : button("show", recipe.id, "Show")}
            ${button("delete", recipe.id, "Delete", "danger")}</td>
    </tr>`;

const loadTable = async () => {
    const query = new URLSearchParams({ page, limit: LIMIT });
    if (params.get("search")) query.set("search", params.get("search"));
    if (params.get("status")) query.set("status", params.get("status"));

    const data = await api(`/admin/${tab}?${query}`);
    const headings = tab === "users"
        ? ["User", "Role", "Recipes", "Joined", "Status", "Actions"]
        : ["Recipe", "Author", "Added", "Status", "Actions"];
    const rows = tab === "users" ? data.users.map(userRow) : data.recipes.map(recipeRow);

    table.innerHTML = `
        <p class="muted">${data.total} found</p>
        ${rows.length ? `<div class="table-scroll"><table>
            <thead><tr>${headings.map((text) => `<th scope="col">${text}</th>`).join("")}</tr></thead>
            <tbody>${rows.join("")}</tbody>
        </table></div>` : emptyState("Nothing matches.")}
        ${pager(page, page * LIMIT < data.total)}`;
};

const setUserStatus = async (id, status) => {
    const { message } = await api(`/admin/users/${id}/status`, { method: "PUT", body: { status } });
    showMessage(message);
    await loadTable();
};

const setRecipeVisible = async (id, is_published) => {
    const { message } = await api(`/admin/recipes/${id}/status`, {
        method: "PUT",
        body: { is_published }
    });
    showMessage(message);
    await loadTable();
};

onAction(table, {
    activate: (button) => setUserStatus(button.dataset.id, "active"),
    ban: async (button) => {
        if (confirm("Ban this user? They will be locked out at once.")) {
            await setUserStatus(button.dataset.id, "banned");
        }
    },
    hide: (button) => setRecipeVisible(button.dataset.id, false),
    show: (button) => setRecipeVisible(button.dataset.id, true),
    delete: async (button) => {
        if (!confirm("Delete this recipe and its reviews? This cannot be undone.")) return;
        await api(`/admin/recipes/${button.dataset.id}`, { method: "DELETE" });
        showMessage("Recipe deleted");
        await loadTable();
    }
});

load(table, loadTable);
