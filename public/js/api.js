// Talks to the backend. Every page loads this file first.

// The login token and user are kept in localStorage, so that you stay
// logged in when you open another page.
const getToken = () => localStorage.getItem("token");

const getUser = () => {
    try {
        return JSON.parse(localStorage.getItem("user"));
    } catch (error) {
        return null;
    }
};

const saveLogin = (token, user) => {
    localStorage.setItem("token", token);
    localStorage.setItem("user", JSON.stringify(user));
};

const clearLogin = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
};

// Opens the login page and remembers which page to come back to
const goToLogin = () => {
    const page = location.pathname.split("/").pop() || "index.html";
    location.href = `login.html?next=${encodeURIComponent(page + location.search)}`;
};

// Sends one request and returns the JSON answer.
// Examples:
//   await api("/recipes")
//   await api("/favorites", { method: "POST", body: { recipe_id: 1 } })
// If the backend answers with an error, this throws it, so callers use try/catch.
const api = async (path, { method = "GET", body } = {}) => {
    const token = getToken();
    const headers = {};

    if (token) headers.Authorization = `Bearer ${token}`;

    // FormData is used for image uploads. The browser sets its Content-Type.
    const isFormData = body instanceof FormData;
    if (body && !isFormData) headers["Content-Type"] = "application/json";

    let response;
    try {
        response = await fetch(`/api${path}`, {
            method,
            headers,
            body: body && !isFormData ? JSON.stringify(body) : body
        });
    } catch (error) {
        throw new Error("Cannot reach the server. Check that it is running.");
    }

    const data = await response.json().catch(() => ({}));

    // The token is valid for 1 day. After that, log in again.
    if (response.status === 401 && token) {
        clearLogin();
        goToLogin();
    }

    if (!response.ok) {
        const error = new Error(data.message || "Something went wrong");
        error.status = response.status;
        throw error;
    }

    return data;
};
