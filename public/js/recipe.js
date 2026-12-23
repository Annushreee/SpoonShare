// One recipe with its reviews: recipe.html?id=5

const recipeId = Number(params.get("id"));
const user = getToken() ? getUser() : null;
const main = $("#recipe");
const reviewsSection = $("#reviews");

let recipe;
let isFollowing = false;
let myReview;

const renderRecipe = (collections) => {
    const isMine = user?.id === recipe.user_id;
    document.title = `${recipe.title} | SpoonShare`;

    const facts = [
        ["Prep", recipe.prep_time != null && `${recipe.prep_time} min`],
        ["Cook", recipe.cook_time != null && `${recipe.cook_time} min`],
        ["Serves", recipe.servings],
        ["Difficulty", recipe.difficulty],
        ["Category", recipe.category],
        ["Cuisine", recipe.cuisine]
    ].filter(([, value]) => value);

    main.innerHTML = `
        <div class="recipe-top">
            <div class="recipe-photo">${recipeImage(recipe)}</div>
            <div>
                <h1>${esc(recipe.title)}</h1>
                <p id="rating" class="muted"></p>
                <p>${esc(recipe.description)}</p>
                <div class="person">
                    ${avatar(recipe.username, recipe.profile_image)}
                    <span>${profileLink(recipe.username)}<br>
                    <small class="muted">${formatDate(recipe.created_at)}</small></span>
                    ${user && !isMine ? `<button class="button secondary small" data-action="follow">
                        ${isFollowing ? "Unfollow" : "Follow"}</button>` : ""}
                </div>
                <dl class="facts">${facts.map(([name, value]) =>
                    `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join("")}</dl>
                <p>${recipe.dietary_preferences.map((diet) =>
                    `<span class="tag">${esc(diet)}</span>`).join(" ")}</p>
                <div class="actions">
                    ${favoriteButton(recipe.id)}
                    ${isMine ? `
                        <a class="button secondary" href="recipe-form.html?id=${recipe.id}">Edit</a>
                        <button class="button danger" data-action="delete-recipe">Delete</button>` : ""}
                </div>
                ${user ? collectionForm(collections) : ""}
            </div>
        </div>
        <div class="recipe-steps">
            <section>
                <h2>Ingredients</h2>
                <ul class="ingredients">${recipe.ingredients.map((item) =>
                    `<li>${esc(itemToText(item))}</li>`).join("")}</ul>
            </section>
            <section>
                <h2>Instructions</h2>
                <ol>${recipe.instructions.map((step) =>
                    `<li>${esc(itemToText(step))}</li>`).join("")}</ol>
            </section>
        </div>`;

    const form = $("#collection-form");
    if (form) {
        onSubmit(form, async ({ collection_id }) => {
            await api(`/collections/${collection_id}/recipes`, {
                method: "POST",
                body: { recipe_id: recipe.id }
            });
            showMessage("Added to the collection");

            // The backend also makes it a favorite, so fill the heart
            favoriteIds.add(recipe.id);
            main.querySelector(".heart").outerHTML = favoriteButton(recipe.id);
        });
    }
};

const collectionForm = (collections) =>
    collections.length
        ? `<form id="collection-form" class="inline-form">
               <label for="collection_id">Add to collection</label>
               <select id="collection_id" name="collection_id">${collections.map((collection) =>
                   `<option value="${collection.id}">${esc(collection.name)}</option>`).join("")}</select>
               <button type="submit" class="button secondary">Add</button>
           </form>`
        : `<p class="muted"><a href="saved.html">Create a collection</a> to group recipes like this one.</p>`;

const reviewForm = () => {
    if (!user) {
        return `<p><button class="button secondary" data-action="login">Log in to write a review</button></p>`;
    }

    return `<form id="review-form" class="panel">
        <h3>${myReview ? "Your review" : "Write a review"}</h3>
        <fieldset class="star-input">
            <legend>Rating</legend>
            ${[1, 2, 3, 4, 5].map((number) => `
                <label><input type="radio" name="rating" value="${number}" required
                    ${myReview?.rating === number ? "checked" : ""}
                    aria-label="${plural(number, "star")}">★</label>`).join("")}
        </fieldset>
        <label for="comment">Comment (optional)</label>
        <textarea id="comment" name="comment" rows="3">${esc(myReview?.comment)}</textarea>
        <p class="form-error" role="alert"></p>
        <div class="actions">
            <button type="submit" class="button">${myReview ? "Update review" : "Post review"}</button>
            ${myReview ? `<button type="button" class="button danger" data-action="delete-review">Delete</button>` : ""}
        </div>
    </form>`;
};

const loadReviews = async () => {
    const { reviews } = await api(`/recipes/${recipeId}/reviews`);

    // Each user can review a recipe once, so mine is shown in the form
    myReview = user ? reviews.find((review) => review.user_id === user.id) : undefined;

    const total = reviews.reduce((sum, review) => sum + review.rating, 0);
    $("#rating").textContent = reviews.length
        ? `★ ${(total / reviews.length).toFixed(1)} from ${plural(reviews.length, "review")}`
        : "No reviews yet";

    reviewsSection.innerHTML = `
        <h2>Reviews</h2>
        ${reviewForm()}
        ${reviews.map((review) => `
            <article class="review">
                ${avatar(review.username, review.profile_image)}
                <div>
                    <p>${profileLink(review.username)} ${stars(review.rating)}
                        <small class="muted">${formatDate(review.created_at)}</small></p>
                    <p>${esc(review.comment)}</p>
                </div>
            </article>`).join("")}`;

    const form = $("#review-form");
    if (form) {
        onSubmit(form, async ({ rating, comment }) => {
            // FormData values are text, but the API needs the rating as a number
            const body = { rating: Number(rating), comment };

            if (myReview) await api(`/reviews/${myReview.id}`, { method: "PUT", body });
            else await api(`/recipes/${recipeId}/reviews`, { method: "POST", body });

            showMessage("Review saved");
            await loadReviews();
        });
    }
};

onAction(main, {
    follow: async (button) => {
        await api(`/follow/${recipe.user_id}`, { method: isFollowing ? "DELETE" : "POST" });
        isFollowing = !isFollowing;
        button.textContent = isFollowing ? "Unfollow" : "Follow";
    },
    "delete-recipe": async () => {
        if (!confirm("Delete this recipe and its reviews? This cannot be undone.")) return;
        await api(`/recipes/${recipe.id}`, { method: "DELETE" });
        location.href = "profile.html";
    }
});

onAction(reviewsSection, {
    login: goToLogin,
    "delete-review": async () => {
        if (!confirm("Delete your review?")) return;
        await api(`/reviews/${myReview.id}`, { method: "DELETE" });
        showMessage("Review deleted");
        await loadReviews();
    }
});

load(main, async () => {
    ({ recipe } = await api(`/recipes/${recipeId}`));

    let collections = [];
    if (user) {
        const [following, mine] = await Promise.all([
            api("/follow/following"), api("/collections"), loadFavoriteIds()
        ]);
        isFollowing = following.following.some((person) => person.id === recipe.user_id);
        collections = mine.collections;
    }

    renderRecipe(collections);
    await load(reviewsSection, loadReviews);
});
