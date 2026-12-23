// My profile (profile.html) or someone else's (profile.html?username=asha)

const me = getToken() ? getUser() : null;
const username = params.get("username");
const isMine = !username || username === me?.username;
const tab = params.get("tab") || "recipes";
const content = $("#profile");

if (isMine && !me) goToLogin();

const peopleList = (people, emptyText) =>
    people.length
        ? `<ul class="people">${people.map((person) => `
              <li class="person">${avatar(person.username, person.profile_image)}
                  <span>${profileLink(person.username)}<br>
                  <small class="muted">${esc(person.full_name)}</small></span></li>`).join("")}</ul>`
        : emptyState(emptyText);

const tabLink = (name, text) => {
    const query = new URLSearchParams({ ...(isMine ? {} : { username }), tab: name });
    return `<a href="?${esc(query)}" ${name === tab ? 'aria-current="page"' : ""}>${text}</a>`;
};

// Returns the HTML for the tab that is open
const loadTab = async (profile, isFollowing) => {
    if (tab === "favorites") {
        if (isMine) return recipeGrid(profile.favorites, "You have not saved any recipes yet.");
        if (!isFollowing) return emptyState(`Follow ${profile.username} to see their favorite recipes.`);

        const { favorites } = await api(`/users/${encodeURIComponent(username)}/favorites`);
        return recipeGrid(favorites, "No favorites yet.");
    }

    if (isMine && tab === "followers") {
        const { followers } = await api("/follow/followers");
        return peopleList(followers, "Nobody follows you yet.");
    }

    if (isMine && tab === "following") {
        const { following } = await api("/follow/following");
        return peopleList(following, "You are not following anyone yet.");
    }

    return recipeGrid(profile.recipes, isMine ? "You have not added a recipe yet." : "No recipes yet.");
};

const editForm = (profile) => `
    <details class="panel">
        <summary>Edit profile</summary>
        <form id="profile-form">
            <label for="username">Username</label>
            <input id="username" name="username" value="${esc(profile.username)}" maxlength="50" required>
            <label for="full_name">Full name</label>
            <input id="full_name" name="full_name" value="${esc(profile.full_name)}" maxlength="100">
            <label for="bio">Bio</label>
            <textarea id="bio" name="bio" rows="3">${esc(profile.bio)}</textarea>
            <label for="profile_image">Profile picture link</label>
            <input id="profile_image" name="profile_image" type="url" value="${esc(profile.profile_image)}"
                placeholder="https://…">
            <p class="form-error" role="alert"></p>
            <button type="submit" class="button">Save profile</button>
        </form>
    </details>`;

const loadProfile = async () => {
    const { profile } = await api(isMine ? "/users/me" : `/users/${encodeURIComponent(username)}`);
    document.title = `${profile.username} | SpoonShare`;

    let isFollowing = false;
    if (me) {
        const [{ following }] = await Promise.all([api("/follow/following"), loadFavoriteIds()]);
        isFollowing = following.some((person) => person.id === profile.id);
    }

    const tabContent = await loadTab(profile, isFollowing);

    content.innerHTML = `
        <div class="profile-top">
            ${avatar(profile.username, profile.profile_image)}
            <div>
                <h1>${esc(profile.full_name || profile.username)}</h1>
                <p class="muted">@${esc(profile.username)} · ${plural(profile.recipe_count, "recipe")}
                    · joined ${formatDate(profile.created_at)}</p>
                <p>${esc(profile.bio)}</p>
            </div>
            ${isMine ? "" : `<button class="button" data-action="follow" data-id="${profile.id}"
                data-following="${isFollowing}">${isFollowing ? "Unfollow" : "Follow"}</button>`}
        </div>
        ${isMine ? editForm(profile) : ""}
        <nav class="tabs" aria-label="Profile">
            ${tabLink("recipes", "Recipes")}
            ${tabLink("favorites", "Favorites")}
            ${isMine ? tabLink("followers", "Followers") + tabLink("following", "Following") : ""}
        </nav>
        ${tabContent}`;

    if (isMine) {
        onSubmit($("#profile-form"), async (fields) => {
            const data = await api("/users/me", { method: "PUT", body: fields });
            // Keep the saved user up to date, because the username may have changed
            saveLogin(getToken(), { ...getUser(), username: data.profile.username });
            location.href = "profile.html";
        });
    }
};

onAction(content, {
    follow: async (button) => {
        if (!me) return goToLogin();
        const isFollowing = button.dataset.following === "true";
        await api(`/follow/${button.dataset.id}`, { method: isFollowing ? "DELETE" : "POST" });
        await loadProfile();
    }
});

load(content, loadProfile);
