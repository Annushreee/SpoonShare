// Create a recipe, or edit one with recipe-form.html?id=5

if (!getToken()) goToLogin();

const form = $("#recipe-form");
const editId = params.get("id");
let removeImage = false;

form.difficulty.innerHTML = optionList(["Easy", "Medium", "Hard"]);
$("#category-list").innerHTML = CATEGORIES.map((name) => `<option value="${name}">`).join("");
$("#diets").innerHTML = DIETS.map((diet) => `
    <label class="chip"><input type="checkbox" name="dietary_preferences" value="${diet}">${diet}</label>
`).join("");

// One line in the text box is one ingredient or step
const toLines = (text) => text.split("\n").map((line) => line.trim()).filter(Boolean);

const showPreview = (url) => {
    $("#preview").innerHTML = url ? `<img src="${esc(url)}" alt="Recipe photo">` : "";
    $("#remove-image").hidden = !url;
};

form.image.addEventListener("change", () => {
    const file = form.image.files[0];
    $("#preview").innerHTML = "";
    $("#remove-image").hidden = !file;
    if (!file) return;

    const image = document.createElement("img");
    image.src = URL.createObjectURL(file); // shows the file before it is uploaded
    image.alt = "Recipe photo";
    $("#preview").append(image);
});

$("#remove-image").addEventListener("click", () => {
    form.image.value = "";
    removeImage = true;
    showPreview(null);
});

const uploadImage = async (file) => {
    const body = new FormData();
    body.append("image", file);
    const { image } = await api("/upload", { method: "POST", body });
    return image.key;
};

onSubmit(form, async (fields) => {
    const recipe = {
        title: fields.title.trim(),
        description: fields.description.trim(),
        ingredients: toLines(fields.ingredients),
        instructions: toLines(fields.instructions),
        category: fields.category.trim(),
        cuisine: fields.cuisine.trim(),
        prep_time: fields.prep_time,
        cook_time: fields.cook_time,
        servings: fields.servings,
        difficulty: fields.difficulty,
        dietary_preferences: new FormData(form).getAll("dietary_preferences")
    };

    if (!recipe.ingredients.length || !recipe.instructions.length) {
        throw new Error("Add at least one ingredient and one step");
    }

    // The image goes to S3 first. The recipe then stores the key it returns.
    // Never send image_url back: that link expires after 1 hour.
    const file = form.image.files[0];
    if (file) {
        recipe.image_key = await uploadImage(file);
    } else if (removeImage) {
        recipe.image_key = null;
        recipe.image_url = "";
    }

    const data = editId
        ? await api(`/recipes/${editId}`, { method: "PUT", body: recipe })
        : await api("/recipes", { method: "POST", body: recipe });

    location.href = `recipe.html?id=${data.recipe.id}`;
});

// When editing, fill the form with the current values
if (editId) {
    $("h1").textContent = "Edit recipe";
    document.title = "Edit recipe | SpoonShare";

    load($("#form-area"), async () => {
        const { recipe } = await api(`/recipes/${editId}`);

        if (recipe.user_id !== getUser()?.id) {
            throw new Error("You can only edit your own recipes");
        }

        for (const name of ["title", "description", "category", "cuisine",
            "prep_time", "cook_time", "servings", "difficulty"]) {
            form.elements[name].value = recipe[name] ?? "";
        }
        form.ingredients.value = recipe.ingredients.map(itemToText).join("\n");
        form.instructions.value = recipe.instructions.map(itemToText).join("\n");

        for (const box of document.querySelectorAll("[name=dietary_preferences]")) {
            box.checked = recipe.dietary_preferences.includes(box.value);
        }
        showPreview(isWebLink(recipe.image_url) ? recipe.image_url : null);
    });
}
