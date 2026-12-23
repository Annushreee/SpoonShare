// New recipes and reviews from the people I follow

if (!getToken()) goToLogin();

const feedList = $("#feed");
const page = Number(params.get("page")) || 1;
const LIMIT = 10;

const feedItem = (item) => `
    <article class="feed-item">
        ${avatar(item.username, item.user_profile_image)}
        <div>
            <p>${profileLink(item.username)}
                ${item.type === "review" ? "reviewed" : "added a new recipe"}
                <small class="muted">${formatDate(item.created_at)}</small></p>
            <h2><a href="recipe.html?id=${item.recipe_id}">${esc(item.recipe_title)}</a></h2>
            ${item.type === "review"
                ? `<p>${stars(item.rating)} ${esc(item.comment)}</p>`
                : `<p>${esc(item.recipe_description)}</p>`}
        </div>
        <div class="feed-photo">${recipeImage(item)}</div>
    </article>`;

load(feedList, async () => {
    const { feed } = await api(`/feed?page=${page}&limit=${LIMIT}`);

    feedList.innerHTML = feed.length
        ? feed.map(feedItem).join("") + pager(page, feed.length === LIMIT)
        : page > 1
            ? emptyState("Nothing more to show.") + pager(page, false)
            : emptyState("Follow other cooks to see their recipes and reviews here.",
                `<a class="button" href="index.html">Find recipes</a>`);
});
