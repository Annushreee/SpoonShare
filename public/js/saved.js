// My favorites and my collections

if (!getToken()) goToLogin();

const collectionList = $("#collections");
const favoriteList = $("#favorites");

const loadCollections = async () => {
    const { collections } = await api("/collections");

    collectionList.innerHTML = collections.length
        ? `<ul class="collections">${collections.map((collection) => `
              <li><a class="panel" href="collection.html?id=${collection.id}">
                  <strong>${esc(collection.name)}</strong>
                  <span class="muted">${plural(collection.recipe_count, "recipe")}</span>
              </a></li>`).join("")}</ul>`
        : emptyState("No collections yet. Create one, such as “Weeknight Dinners”.");
};

onSubmit($("#collection-form"), async (fields) => {
    await api("/collections", { method: "POST", body: fields });
    $("#collection-form").reset();
    showMessage("Collection created");
    await loadCollections();
});

load(collectionList, loadCollections);

load(favoriteList, async () => {
    const { favorites } = await api("/favorites");
    favoriteIds = new Set(favorites.map((recipe) => recipe.id));
    favoriteList.innerHTML = recipeGrid(favorites, "Tap the heart on a recipe to save it here.");
});
