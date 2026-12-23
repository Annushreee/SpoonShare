onSubmit($("#login-form"), async ({ email, password }) => {
    const data = await api("/auth/login", { method: "POST", body: { email, password } });
    saveLogin(data.token, data.user);

    // Go back to the page that asked for a login. Only our own pages are
    // allowed, so a link cannot send people to another website after login.
    const next = params.get("next") || "";
    location.href = /^[a-z-]+\.html(\?|$)/.test(next) ? next : "index.html";
});
