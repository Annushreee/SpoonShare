onSubmit($("#register-form"), async (fields) => {
    const data = await api("/auth/register", { method: "POST", body: fields });

    // No token means that an admin has to approve the account first
    if (!data.token) {
        $("#register-form").outerHTML =
            emptyState("Your account was created. You can log in once an admin approves it.");
        return;
    }

    saveLogin(data.token, data.user);
    location.href = "index.html";
});
