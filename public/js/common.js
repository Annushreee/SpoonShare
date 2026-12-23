// Code that several pages share: the header, recipe cards, messages and forms.

const DIETS = ["vegetarian", "vegan", "gluten-free", "dairy-free", "nut-free"];
const CATEGORIES = [
    "Breakfast", "Lunch", "Dinner", "Desserts", "Snacks", "Soups", "Salads", "Drinks"
];

// The part of the URL after "?", e.g. recipe.html?id=5 → params.get("id") is "5"
const params = new URLSearchParams(location.search);

const $ = (selector) => document.querySelector(selector);

// ---------- Showing data safely ----------

// Users write recipe titles, comments and so on. Without this, someone could
// save <script> as a title and it would run in other people's browsers (XSS).
// Always use it when putting data into HTML.
const esc = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (character) => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[character]));

// Only normal web links may be used as images
const isWebLink = (url) => /^https?:\/\//i.test(url || "");

const formatDate = (date) =>
    new Date(date).toLocaleDateString("en-IN", {
        day: "numeric", month: "short", year: "numeric"
    });

const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Ingredients are usually text, but the API also accepts objects such as
// { name: "rice", quantity: "1 cup" }
const itemToText = (item) =>
    item && typeof item === "object" ? Object.values(item).join(" ") : String(item);

const stars = (rating) =>
    `<span class="stars" role="img" aria-label="${Number(rating)} out of 5 stars">${
        "★".repeat(rating)}<span class="stars-off">${"★".repeat(5 - rating)}</span></span>`;

const profileLink = (username) =>
    `<a href="profile.html?username=${encodeURIComponent(username)}">${esc(username)}</a>`;

// A round profile picture, or the first letter of the username
const avatar = (username, image) =>
    isWebLink(image)
        ? `<img class="avatar" src="${esc(image)}" alt="">`
        : `<span class="avatar" aria-hidden="true">${esc(String(username).charAt(0).toUpperCase())}</span>`;

const recipeImage = (recipe) =>
    isWebLink(recipe.image_url)
        ? `<img src="${esc(recipe.image_url)}" alt="" loading="lazy">`
        : `<span class="no-image"></span>`;

// Image links stop working after 1 hour. Show the placeholder if one fails.
document.addEventListener("error", (event) => {
    if (event.target.tagName !== "IMG") return;

    const placeholder = document.createElement("span");
    placeholder.className = event.target.className || "no-image";
    if (placeholder.className === "avatar") placeholder.textContent = "🍲";
    placeholder.setAttribute("aria-hidden", "true");
    event.target.replaceWith(placeholder);
}, true);

// ---------- Messages ----------

let messageTimer;

// A small message at the bottom of the screen
const showMessage = (text, type = "success") => {
    const box = $("#message");
    box.textContent = text;
    box.className = `message ${type} visible`;
    clearTimeout(messageTimer);
    messageTimer = setTimeout(() => box.classList.remove("visible"), 4000);
};

const emptyState = (text, link = "") => `<div class="empty"><p>${esc(text)}</p>${link}</div>`;

// Loads a page's data. If it fails, shows the reason in the element.
const load = async (element, loadData) => {
    try {
        await loadData();
    } catch (error) {
        element.innerHTML = emptyState(error.message);
    }
};

// ---------- Forms and buttons ----------

// Runs `action` when the form is submitted. The button is disabled until it
// finishes, so that a double click does not send the request twice.
const onSubmit = (form, action) => {
    form.addEventListener("submit", async (event) => {
        event.preventDefault(); // stops the browser from reloading the page

        const button = form.querySelector("button[type=submit]");
        const errorBox = form.querySelector(".form-error");
        if (errorBox) errorBox.textContent = "";
        button.disabled = true;

        try {
            await action(Object.fromEntries(new FormData(form)));
        } catch (error) {
            if (errorBox) errorBox.textContent = error.message;
            else showMessage(error.message, "error");
        } finally {
            button.disabled = false;
        }
    });
};

// Handles clicks on buttons with data-action="...". One listener on the parent
// also covers buttons that are added later (this is called event delegation).
// Example: onAction(list, { remove: async (button) => { ... } })
const onAction = (parent, actions) => {
    parent.addEventListener("click", async (event) => {
        const button = event.target.closest("[data-action]");
        const action = button && actions[button.dataset.action];
        if (!action) return;

        button.disabled = true;
        try {
            await action(button);
        } catch (error) {
            showMessage(error.message, "error");
        } finally {
            button.disabled = false;
        }
    });
};

const optionList = (values, selected) =>
    values.map((value) =>
        `<option ${value === selected ? "selected" : ""}>${esc(value)}</option>`
    ).join("");

// Previous and Next links. They only change "page" in the URL.
const pager = (page, hasNext) => {
    const link = (number, text) => {
        const query = new URLSearchParams(location.search);
        query.set("page", number);
        return `<a class="button secondary" href="?${esc(query)}">${text}</a>`;
    };

    if (page === 1 && !hasNext) return "";

    return `<nav class="pager" aria-label="Pages">
        ${page > 1 ? link(page - 1, "Previous") : ""}
        <span>Page ${page}</span>
        ${hasNext ? link(page + 1, "Next") : ""}
    </nav>`;
};

// ---------- Recipe cards and favorites ----------

// IDs of the recipes I saved, used to fill the hearts
let favoriteIds = new Set();

const loadFavoriteIds = async () => {
    if (!getToken()) return;
    const { favorites } = await api("/favorites");
    favoriteIds = new Set(favorites.map((recipe) => recipe.id));
};

const favoriteButton = (recipeId) => {
    const saved = favoriteIds.has(recipeId);
    return `<button class="heart" data-action="favorite" data-id="${recipeId}"
        aria-pressed="${saved}" aria-label="Save to favorites">${saved ? "♥" : "♡"}</button>`;
};

const recipeCard = (recipe) => `
    <article class="card">
        <a class="card-image" href="recipe.html?id=${recipe.id}" tabindex="-1" aria-hidden="true">
            ${recipeImage(recipe)}
        </a>
        ${favoriteButton(recipe.id)}
        <div class="card-body">
            <h3><a href="recipe.html?id=${recipe.id}">${esc(recipe.title)}</a></h3>
            <p class="muted">${[
                recipe.prep_time != null ? `${recipe.prep_time} min prep` : "",
                esc(recipe.difficulty),
                esc(recipe.category)
            ].filter(Boolean).join(" · ")}</p>
            ${recipe.username ? `<p class="muted">by ${profileLink(recipe.username)}</p>` : ""}
        </div>
    </article>`;

const recipeGrid = (recipes, emptyText) =>
    recipes.length
        ? `<div class="grid">${recipes.map(recipeCard).join("")}</div>`
        : emptyState(emptyText);

const toggleFavorite = async (button) => {
    if (!getToken()) return goToLogin();

    const id = Number(button.dataset.id);

    if (favoriteIds.has(id)) {
        await api(`/favorites/${id}`, { method: "DELETE" });
        favoriteIds.delete(id);
        showMessage("Removed from favorites");
    } else {
        await api("/favorites", { method: "POST", body: { recipe_id: id } });
        favoriteIds.add(id);
        showMessage("Saved to favorites");
    }

    const saved = favoriteIds.has(id);
    button.setAttribute("aria-pressed", saved);
    button.textContent = saved ? "♥" : "♡";
};

// ---------- Header ----------

const renderHeader = () => {
    const user = getToken() ? getUser() : null;
    const currentPage = location.pathname.split("/").pop() || "index.html";

    const link = (page, text) =>
        `<a href="${page}" ${page === currentPage ? 'aria-current="page"' : ""}>${text}</a>`;

    // The Admin link is only hidden for convenience. The backend checks the
    // role on every admin request, so hiding a link is not the protection.
    const links = user
        ? link("index.html", "Recipes") + link("feed.html", "Feed") +
          link("saved.html", "Saved") + link("profile.html", "Profile") +
          (user.role === "admin" ? link("admin.html", "Admin") : "") +
          `<a class="button" href="recipe-form.html">Add recipe</a>
           <button class="link-button" data-action="logout">Log out</button>`
        : link("index.html", "Recipes") + link("login.html", "Log in") +
          `<a class="button" href="register.html">Sign up</a>`;

    document.body.insertAdjacentHTML("afterbegin", `
        <header class="site-header">
            <a class="logo" href="index.html">Spoon<span>Share</span></a>
            <nav aria-label="Main">${links}</nav>
        </header>`);
    document.body.insertAdjacentHTML("beforeend",
        `<div id="message" class="message" role="status"></div>`);
};

renderHeader();

onAction(document.body, {
    favorite: toggleFavorite,
    logout: () => {
        clearLogin();
        location.href = "index.html";
    }
});
