// One collection: collection.html?id=3

if (!getToken()) goToLogin();

const collectionId = Number(params.get("id"));
const content = $("#collection");

const loadCollection = async () => {
    const [{ collection }, { favorites }] = await Promise.all([
        api(`/collections/${collectionId}`), api("/favorites")
    ]);
    favoriteIds = new Set(favorites.map((recipe) => recipe.id));
    document.title = `${collection.name} | SpoonShare`;

    // Favorites that can still be added
    const added = new Set(collection.recipes.map((recipe) => recipe.id));
    const choices = favorites.filter((recipe) => !added.has(recipe.id));

    content.innerHTML = `
        <p><a href="saved.html">Saved</a></p>
        <h1>${esc(collection.name)}</h1>
        <p>${esc(collection.description)}</p>
        <details class="panel">
            <summary>Edit collection</summary>
            <form id="edit-form">
                <label for="name">Name</label>
                <input id="name" name="name" value="${esc(collection.name)}" maxlength="100" required>
                <label for="description">Description</label>
                <input id="description" name="description" value="${esc(collection.description)}">
                <p class="form-error" role="alert"></p>
                <div class="actions">
                    <button type="submit" class="button">Save</button>
                    <button type="button" class="button danger" data-action="delete">Delete collection</button>
                </div>
            </form>
        </details>
        ${choices.length ? `
            <form id="add-form" class="inline-form">
                <label for="recipe_id">Add a favorite</label>
                <select id="recipe_id" name="recipe_id">${choices.map((recipe) =>
                    `<option value="${recipe.id}">${esc(recipe.title)}</option>`).join("")}</select>
                <button type="submit" class="button secondary">Add</button>
            </form>` : ""}
        ${collection.recipes.length
            ? `<div class="grid">${collection.recipes.map((recipe) => `
                  <div>${recipeCard(recipe)}
                      <button class="link-button" data-action="remove" data-id="${recipe.id}">
                          Remove from collection</button>
                  </div>`).join("")}</div>`
            : emptyState("This collection is empty.")}`;

    onSubmit($("#edit-form"), async (fields) => {
        await api(`/collections/${collectionId}`, { method: "PUT", body: fields });
        showMessage("Collection saved");
        await loadCollection();
    });

    if (choices.length) {
        onSubmit($("#add-form"), async ({ recipe_id }) => {
            await api(`/collections/${collectionId}/recipes`, {
                method: "POST",
                body: { recipe_id: Number(recipe_id) }
            });
            await loadCollection();
        });
    }
};

onAction(content, {
    remove: async (button) => {
        await api(`/collections/${collectionId}/recipes/${button.dataset.id}`, { method: "DELETE" });
        await loadCollection();
    },
    delete: async () => {
        if (!confirm("Delete this collection? The recipes stay in your favorites.")) return;
        await api(`/collections/${collectionId}`, { method: "DELETE" });
        location.href = "saved.html";
    }
});

load(content, loadCollection);
