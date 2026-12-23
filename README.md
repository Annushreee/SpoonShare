# SpoonShare

**Live site:** http://13.233.152.14

SpoonShare is a recipe management and sharing platform. This repository contains its REST API, built with Node.js, Express and PostgreSQL, and a frontend in plain HTML, CSS and JavaScript. Users can publish recipes, search and filter them, save favorites, organize them into collections, review recipes, and follow other cooks. Admins can manage users and recipes.

## Contents

- [Tech stack](#tech-stack)
- [Deployment](#deployment)
- [Setup](#setup)
- [Frontend](#frontend)
- [Using the API](#using-the-api)
- [Endpoint summary](#endpoint-summary)
- [Authentication](#authentication)
- [Profiles](#profiles)
- [Image upload](#image-upload)
- [Recipes](#recipes)
- [Favorites](#favorites)
- [Collections](#collections)
- [Reviews](#reviews)
- [Follow](#follow)
- [Activity feed](#activity-feed)
- [Admin](#admin)
- [Utility endpoints](#utility-endpoints)
- [Database](#database)

## Tech stack

| Part | Technology |
| --- | --- |
| Server | Node.js, Express 5 |
| Database | PostgreSQL |
| Authentication | JSON Web Tokens (JWT), bcrypt for password hashing |
| Image storage | AWS S3 (private bucket, signed links) |
| Frontend | HTML, CSS and JavaScript, without a framework or build step |

## Deployment

The live site runs on AWS in the Mumbai region (`ap-south-1`):

- **Server:** an EC2 instance with Amazon Linux runs the Node.js app, which serves both the API and the frontend.
- **Database:** PostgreSQL runs on the same EC2 instance.
- **Process manager:** PM2 keeps the app running in the background.
- **Web server:** Nginx receives requests on port 80 and passes them to the app.
- **Images:** recipe images are stored in a private S3 bucket.

The site uses HTTP, so please don't sign up with a password you use elsewhere.

## Setup

You need Node.js, PostgreSQL, and an AWS S3 bucket for image uploads.

**1. Get the code and install the packages**

```
git clone https://github.com/Annushreee/SpoonShare.git
cd SpoonShare
npm install
```

**2. Create an empty PostgreSQL database**

```sql
CREATE DATABASE spoonshare;
```

**3. Create a `.env` file in the project folder**

```
PORT=5000

DB_HOST=localhost
DB_PORT=5432
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=spoonshare

JWT_SECRET=a_long_random_string

AWS_REGION=your_bucket_region
AWS_S3_BUCKET=your_bucket_name
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key

# Optional. When true, an admin must approve new users before they can log in.
REQUIRE_USER_APPROVAL=false
```

The AWS user needs the `s3:PutObject` and `s3:GetObject` permissions on the bucket. Never commit `.env`.

**4. Create the tables, then start the server**

```
npm run db:setup
npm run dev
```

Then open `http://localhost:5000` in a browser.

**5. Make yourself an admin (optional)**

Register an account first, then run:

```
npm run make-admin your@email.com
```

| Command | What it does |
| --- | --- |
| `npm start` | Starts the server |
| `npm run dev` | Starts the server and restarts it when a file changes |
| `npm run db:setup` | Creates missing tables and columns. Safe to run again; it keeps your data |
| `npm run make-admin <email>` | Makes an existing user an admin |

## Frontend

The frontend is in the `public` folder. Express serves it from the same address as the API, so there is nothing extra to start or deploy.

| Page | What it does | Main endpoints |
| --- | --- | --- |
| `index.html` | Browse, search and filter recipes | `GET /api/recipes` |
| `register.html`, `login.html` | Sign up and log in | `POST /api/auth/register`, `POST /api/auth/login` |
| `recipe.html?id=1` | One recipe, its reviews, follow the author, add to a collection | `GET /api/recipes/:id`, reviews, follow and collections |
| `recipe-form.html` | Add a recipe, or edit one with `?id=1` | `POST /api/upload`, `POST` and `PUT /api/recipes` |
| `profile.html` | My profile, or another user's with `?username=asha` | `/api/users`, `/api/follow` |
| `saved.html` | Favorites and collections | `GET /api/favorites`, `/api/collections` |
| `collection.html?id=1` | One collection | `/api/collections/:id` |
| `feed.html` | Activity of the users I follow | `GET /api/feed` |
| `admin.html` | Manage users and recipes (admins only) | `/api/admin` |

Every page loads three scripts, in this order:

1. `js/api.js` has the `api()` function, which sends every request and adds the login token.
2. `js/common.js` has what pages share: the header, recipe cards, forms and messages.
3. The page's own script, such as `js/recipe.js`.

How it works:

- **Loading a page:** the script calls the API with `fetch`, builds HTML from the JSON answer, and puts it in the page with `innerHTML`.
- **Staying logged in:** login saves the token in `localStorage`. `api()` sends it in the `Authorization` header. When the API answers `401`, the token is deleted and the login page opens.
- **Search and pages:** filters are kept in the URL, such as `index.html?search=rice&page=2`, so Back, refresh and shared links work.
- **Uploading a photo:** the form sends the file to `/api/upload` first, then saves the returned `key` in the recipe as `image_key`.
- **Animated plates:** `js/dishes.js` changes each plate's `data-place` every 3.5 seconds, and a CSS `transition` rolls it to the new place. Animations are off for people who turn them off in their system settings.
- **Security:** text written by users goes through `esc()` before it is put in HTML, so it can't run as code (XSS). Hiding the Admin link or an Edit button is only for convenience, because the API checks permissions on every request.

### Photo credits

The plate photos in `public/images` are cropped from photos on Unsplash, used under the [Unsplash License](https://unsplash.com/license).

| File | Photographer |
| --- | --- |
| `noodles.webp` | [Kirill Tonkikh](https://unsplash.com/photos/NFQi_2HUNRI) |
| `chilli-chicken.webp` | [Zayed Ahmed Zadu](https://unsplash.com/photos/ZK8kPP8I4rY) |
| `fried-rice.webp` | [Zayed Ahmed Zadu](https://unsplash.com/photos/K9OEnvrlGUQ) |
| `pasta.webp` | [Ionut Vlad](https://unsplash.com/photos/3yhkCoP0plE) |

## Using the API

**Base URL:** `http://localhost:5000`

**Request format:** send JSON with the header `Content-Type: application/json`. Only the image upload uses `multipart/form-data`.

**Login token:** endpoints marked "Login" or "Admin" need the token from register or login. It is valid for 1 day.

```
Authorization: Bearer <token>
```

**Responses:** every response is JSON with a `success` field, except for unknown URLs, which return Express's default 404 page. Errors look like this:

```json
{
  "success": false,
  "message": "Recipe not found"
}
```

| Status | Meaning |
| --- | --- |
| 200 | OK |
| 201 | Created |
| 400 | The request is missing something or has an invalid value |
| 401 | No token, an invalid or expired token, or a wrong email or password |
| 403 | Not allowed: banned or unapproved account, or not an admin |
| 404 | Not found, or it belongs to another user |
| 409 | Conflict, such as a duplicate |
| 500 | Server error |

Any "Login" or "Admin" endpoint can return 401, or 403 if the account is banned or waiting for approval. These are not repeated below.

**Pagination:** endpoints that support it accept `page` (default 1) and `limit` (default 10, maximum 50).

## Endpoint summary

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | Public | Create an account |
| POST | `/api/auth/login` | Public | Log in |
| GET | `/api/users/me` | Login | My profile, recipes and favorites |
| PUT | `/api/users/me` | Login | Update my profile |
| GET | `/api/users/:username` | Public | A user's public profile and recipes |
| GET | `/api/users/:username/favorites` | Login | Favorites of a user I follow |
| POST | `/api/upload` | Login | Upload a recipe image |
| GET | `/api/recipes` | Public | Browse, search and filter recipes |
| GET | `/api/recipes/:id` | Public | One recipe |
| POST | `/api/recipes` | Login | Create a recipe |
| PUT | `/api/recipes/:id` | Login (owner) | Update my recipe |
| DELETE | `/api/recipes/:id` | Login (owner) | Delete my recipe |
| POST | `/api/favorites` | Login | Save a favorite |
| GET | `/api/favorites` | Login | My favorites |
| DELETE | `/api/favorites/:recipe_id` | Login | Remove a favorite |
| POST | `/api/collections` | Login | Create a collection |
| GET | `/api/collections` | Login | My collections |
| GET | `/api/collections/:id` | Login (owner) | One collection and its recipes |
| PUT | `/api/collections/:id` | Login (owner) | Update a collection |
| DELETE | `/api/collections/:id` | Login (owner) | Delete a collection |
| POST | `/api/collections/:id/recipes` | Login (owner) | Add a recipe to a collection |
| DELETE | `/api/collections/:id/recipes/:recipe_id` | Login (owner) | Remove a recipe from a collection |
| POST | `/api/recipes/:recipe_id/reviews` | Login | Rate and review a recipe |
| GET | `/api/recipes/:recipe_id/reviews` | Public | Reviews of a recipe |
| PUT | `/api/reviews/:id` | Login (owner) | Update my review |
| DELETE | `/api/reviews/:id` | Login (owner) | Delete my review |
| POST | `/api/follow/:user_id` | Login | Follow a user |
| DELETE | `/api/follow/:user_id` | Login | Unfollow a user |
| GET | `/api/follow/followers` | Login | My followers |
| GET | `/api/follow/following` | Login | Users I follow |
| GET | `/api/feed` | Login | Activity of users I follow |
| GET | `/api/admin/users` | Admin | List users |
| PUT | `/api/admin/users/:id/status` | Admin | Approve or ban a user |
| GET | `/api/admin/recipes` | Admin | List all recipes |
| PUT | `/api/admin/recipes/:id/status` | Admin | Hide or show a recipe |
| DELETE | `/api/admin/recipes/:id` | Admin | Delete any recipe |

## Authentication

### Register

`POST /api/auth/register`

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| username | string | Yes | Unique, up to 50 characters |
| email | string | Yes | Valid email address, unique, up to 100 characters |
| password | string | Yes | At least 8 characters |
| full_name | string | No | Up to 100 characters |

```json
{
  "username": "asha",
  "email": "asha@example.com",
  "password": "your-password",
  "full_name": "Asha Test"
}
```

Response `201`:

```json
{
  "success": true,
  "message": "User registered successfully",
  "token": "<token>",
  "user": {
    "id": 1,
    "username": "asha",
    "email": "asha@example.com",
    "full_name": "Asha Test",
    "role": "user",
    "status": "active",
    "created_at": "2026-12-23T10:59:35.888Z"
  }
}
```

When `REQUIRE_USER_APPROVAL=true`, the user's `status` is `pending` and no `token` is returned. An admin must approve the account before the user can log in.

Errors: `400` missing field, invalid email or short password, `409` email or username already exists.

### Log in

`POST /api/auth/login`

| Field | Type | Required |
| --- | --- | --- |
| email | string | Yes |
| password | string | Yes |

Response `200`:

```json
{
  "success": true,
  "message": "Login successful",
  "token": "<token>",
  "user": {
    "id": 1,
    "username": "asha",
    "email": "asha@example.com",
    "full_name": "Asha Test",
    "role": "user"
  }
}
```

Errors: `400` missing field, `401` wrong email or password, `403` account banned or waiting for approval.

## Profiles

### Get my profile

`GET /api/users/me` (login)

Returns `profile` with `id`, `username`, `email`, `full_name`, `profile_image`, `bio`, `role`, `created_at`, `recipe_count`, `recipes` (recipes I created) and `favorites` (recipes I saved). Hidden recipes are left out.

### Update my profile

`PUT /api/users/me` (login)

Send only the fields to change. All of them are strings. An empty string clears any field except `username`.

| Field | Notes |
| --- | --- |
| username | Unique, 1 to 50 characters |
| full_name | Up to 100 characters |
| bio | Text |
| profile_image | Link to an image |

```json
{
  "bio": "Home cook",
  "profile_image": "https://example.com/asha.jpg"
}
```

Response `200`: the updated `profile`, without recipes and favorites.

Errors: `400` no fields or an invalid value, `409` username already taken.

### Get a user's profile

`GET /api/users/:username` (public)

Returns `profile` with `id`, `username`, `full_name`, `profile_image`, `bio`, `created_at`, `recipe_count` and `recipes`. The email address is not included.

Errors: `404` user not found.

### Get a user's favorites

`GET /api/users/:username/favorites` (login)

Works for your own username and for users you follow. Returns `count` and `favorites`, a list of recipes.

Errors: `403` you don't follow this user, `404` user not found.

## Image upload

### Upload an image

`POST /api/upload` (login)

Send `multipart/form-data` with one file in the field `image`. JPEG, PNG and WebP are allowed, up to 5 MB.

In Postman: Body → form-data → key `image`, type File.

Response `201`:

```json
{
  "success": true,
  "message": "Image uploaded successfully",
  "image": {
    "key": "recipes/00000000-0000-0000-0000-000000000000.jpg",
    "url": "https://<bucket>.s3.<region>.amazonaws.com/recipes/<file>?<signature>"
  }
}
```

To attach the image to a recipe, send `key` as `image_key` when you create or update the recipe. The `url` is only for viewing the image and stops working after 1 hour. Recipes return a new link each time they are loaded.

Errors: `400` no file, wrong file type or file too large, `500` the upload to S3 failed.

## Recipes

### The recipe object

```json
{
  "id": 1,
  "user_id": 1,
  "title": "Veg Fried Rice",
  "description": "Quick weeknight rice",
  "ingredients": ["rice", "carrot", "soy sauce"],
  "instructions": ["Cook the rice", "Fry the vegetables"],
  "category": "Dinner",
  "cuisine": "Chinese",
  "prep_time": 15,
  "cook_time": 20,
  "servings": 2,
  "difficulty": "Easy",
  "image_url": "https://<bucket>.s3.<region>.amazonaws.com/recipes/<file>?<signature>",
  "is_published": true,
  "created_at": "2026-12-23T10:59:36.681Z",
  "updated_at": "2026-12-23T10:59:36.681Z",
  "image_key": "recipes/00000000-0000-0000-0000-000000000000.jpg",
  "dietary_preferences": ["vegan"]
}
```

Browse and single-recipe responses also include the author's `username` and `profile_image`. Lists of favorites, collection recipes and admin recipes include `username`.

### Browse, search and filter

`GET /api/recipes` (public)

All query parameters are optional and can be combined. Newest recipes come first.

| Parameter | Example | Notes |
| --- | --- | --- |
| search | `carrot rice` | Looks in title, description, category, cuisine and ingredients. Every word must match |
| category | `Dinner` | Exact match, ignoring upper and lower case |
| cuisine | `Chinese` | Exact match, ignoring upper and lower case |
| difficulty | `Easy` | `Easy`, `Medium` or `Hard`, ignoring upper and lower case |
| dietary | `vegan,nut-free` | One or more of `vegetarian`, `vegan`, `gluten-free`, `dairy-free`, `nut-free`, separated by commas. Recipes must match all of them. `vegetarian` also finds vegan recipes |
| max_prep_time | `30` | Longest preparation time in minutes. Recipes without a `prep_time` are left out |
| page, limit | `1`, `10` | See [Pagination](#using-the-api) |

```
GET /api/recipes?search=carrot&dietary=vegan&max_prep_time=30
```

Response `200`:

```json
{
  "success": true,
  "page": 1,
  "limit": 10,
  "count": 1,
  "recipes": [
    { "id": 1, "title": "Veg Fried Rice", "username": "asha", "...": "..." }
  ]
}
```

`count` is the number of recipes on this page.

Errors: `400` unknown dietary value, or `max_prep_time` is not a number.

### Get one recipe

`GET /api/recipes/:id` (public)

Returns `recipe`. Errors: `400` invalid id, `404` not found or hidden.

### Create a recipe

`POST /api/recipes` (login)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| title | string | Yes | Up to 150 characters |
| ingredients | array | Yes | List of strings |
| instructions | array | Yes | List of steps |
| description | string | No | |
| category | string | No | Up to 100 characters |
| cuisine | string | No | Up to 100 characters |
| prep_time | integer | No | Minutes, 0 or more |
| cook_time | integer | No | Minutes, 0 or more |
| servings | integer | No | |
| difficulty | string | No | `Easy`, `Medium` or `Hard`, written exactly like this |
| dietary_preferences | array | No | Any of `vegetarian`, `vegan`, `gluten-free`, `dairy-free`, `nut-free` |
| image_key | string | No | The `key` from [Image upload](#image-upload) |
| image_url | string | No | Link to an image hosted elsewhere. Ignored when the recipe has an `image_key` |

```json
{
  "title": "Veg Fried Rice",
  "description": "Quick weeknight rice",
  "ingredients": ["rice", "carrot", "soy sauce"],
  "instructions": ["Cook the rice", "Fry the vegetables"],
  "category": "Dinner",
  "cuisine": "Chinese",
  "prep_time": 15,
  "cook_time": 20,
  "servings": 2,
  "difficulty": "Easy",
  "dietary_preferences": ["vegan"]
}
```

Response `201`: `message` and the new `recipe`.

Errors: `400` missing field or invalid value.

### Update a recipe

`PUT /api/recipes/:id` (login, owner only)

Accepts the same fields as create. Send only the ones to change. Send `"image_key": null` to remove the uploaded image.

```json
{
  "prep_time": 10
}
```

Response `200`: `message` and the updated `recipe`.

Errors: `400` invalid id or value, `404` not found or not your recipe.

### Delete a recipe

`DELETE /api/recipes/:id` (login, owner only)

Also deletes its reviews and removes it from everyone's favorites and collections.

Response `200`: `message`. Errors: `400` invalid id, `404` not found or not your recipe.

## Favorites

### Add a favorite

`POST /api/favorites` (login)

```json
{
  "recipe_id": 1
}
```

Response `201`:

```json
{
  "success": true,
  "message": "Recipe added to favorites",
  "favorite": {
    "id": 1,
    "user_id": 2,
    "recipe_id": 1,
    "created_at": "2026-12-23T10:59:37.344Z"
  }
}
```

Errors: `400` missing or invalid `recipe_id`, `404` recipe not found, `409` already a favorite.

### Get my favorites

`GET /api/favorites` (login)

Returns `count` and `favorites`, a list of recipes, most recently saved first.

### Remove a favorite

`DELETE /api/favorites/:recipe_id` (login)

Also removes the recipe from all of your collections.

Response `200`: `message`. Errors: `400` invalid id, `404` not in your favorites.

## Collections

Collections group favorite recipes, such as "Desserts" or "Weeknight Dinners". They are private: only their owner can see or change them.

### Create a collection

`POST /api/collections` (login)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| name | string | Yes | 1 to 100 characters. Must be unique among your collections, ignoring upper and lower case |
| description | string | No | |

```json
{
  "name": "Desserts",
  "description": "Sweet things"
}
```

Response `201`:

```json
{
  "success": true,
  "message": "Collection created successfully",
  "collection": {
    "id": 1,
    "user_id": 1,
    "name": "Desserts",
    "description": "Sweet things",
    "created_at": "2026-12-23T10:59:37.753Z",
    "updated_at": "2026-12-23T10:59:37.753Z"
  }
}
```

Errors: `400` missing or invalid name, `409` you already have a collection with this name.

### Get my collections

`GET /api/collections` (login)

Returns `count` and `collections`. Each one includes its `recipe_count`.

### Get one collection

`GET /api/collections/:id` (login, owner only)

Returns `collection` with `recipe_count` and `recipes`.

Errors: `400` invalid id, `404` collection not found.

### Update a collection

`PUT /api/collections/:id` (login, owner only)

Send `name`, `description` or both. An empty `description` clears it.

Response `200`: `message` and the updated `collection`.

Errors: `400` nothing to update or an invalid value, `404` collection not found, `409` name already used.

### Delete a collection

`DELETE /api/collections/:id` (login, owner only)

The recipes stay in your favorites.

Response `200`: `message`. Errors: `400` invalid id, `404` collection not found.

### Add a recipe to a collection

`POST /api/collections/:id/recipes` (login, owner only)

```json
{
  "recipe_id": 2
}
```

The recipe is also added to your favorites if it isn't there yet.

Response `201`: `message`.

Errors: `400` invalid id or `recipe_id`, `404` collection or recipe not found, `409` already in this collection.

### Remove a recipe from a collection

`DELETE /api/collections/:id/recipes/:recipe_id` (login, owner only)

The recipe stays in your favorites.

Response `200`: `message`. Errors: `400` invalid id, `404` recipe not in this collection.

## Reviews

Each user can review a recipe once.

### Add a review

`POST /api/recipes/:recipe_id/reviews` (login)

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| rating | integer | Yes | 1 to 5 |
| comment | string | No | |

```json
{
  "rating": 5,
  "comment": "Great recipe"
}
```

Response `201`:

```json
{
  "success": true,
  "message": "Review added successfully",
  "review": {
    "id": 1,
    "user_id": 2,
    "recipe_id": 1,
    "rating": 5,
    "comment": "Great recipe",
    "created_at": "2026-12-23T10:59:37.614Z",
    "updated_at": "2026-12-23T10:59:37.614Z"
  }
}
```

Errors: `400` invalid id or rating, `404` recipe not found, `409` you already reviewed this recipe.

### Get a recipe's reviews

`GET /api/recipes/:recipe_id/reviews` (public)

Returns `count` and `reviews`, newest first. Each review includes the reviewer's `username` and `profile_image`.

Errors: `400` invalid id, `404` recipe not found or hidden.

### Update a review

`PUT /api/reviews/:id` (login, owner only)

`:id` is the review's id, not the recipe's. Send `rating`, `comment` or both.

Response `200`: `message` and the updated `review`.

Errors: `400` invalid id or rating, `404` not found or not your review.

### Delete a review

`DELETE /api/reviews/:id` (login, owner only)

Response `200`: `message`. Errors: `400` invalid id, `404` not found or not your review.

## Follow

### Follow a user

`POST /api/follow/:user_id` (login)

No body is needed.

Response `201`:

```json
{
  "success": true,
  "message": "User followed successfully",
  "follow": {
    "id": 1,
    "follower_id": 1,
    "following_id": 2,
    "created_at": "2026-12-23T10:59:37.503Z"
  }
}
```

Errors: `400` invalid id or following yourself, `404` user not found, `409` already following.

### Unfollow a user

`DELETE /api/follow/:user_id` (login)

Response `200`: `message`. Errors: `400` invalid id, `404` you are not following this user.

### Get my followers

`GET /api/follow/followers` (login)

Returns `count` and `followers`. Each user has `id`, `username`, `full_name` and `profile_image`.

### Get users I follow

`GET /api/follow/following` (login)

Returns `count` and `following`, in the same format.

## Activity feed

`GET /api/feed` (login)

New recipes and reviews from the users you follow, newest first. Supports `page` and `limit`.

Response `200`:

```json
{
  "success": true,
  "page": 1,
  "limit": 10,
  "count": 1,
  "feed": [
    {
      "type": "review",
      "created_at": "2026-12-23T10:59:37.614Z",
      "user_id": 2,
      "username": "ravi",
      "full_name": "Ravi Test",
      "user_profile_image": null,
      "recipe_id": 1,
      "recipe_title": "Veg Fried Rice",
      "recipe_description": "Quick weeknight rice",
      "image_key": null,
      "image_url": null,
      "review_id": 1,
      "rating": 4,
      "comment": "Great recipe"
    }
  ]
}
```

`type` is `new_recipe` or `review`. For `new_recipe`, the fields `review_id`, `rating` and `comment` are `null`.

## Admin

Every endpoint here needs the token of a user whose role is `admin`. Other users get `403 Admin access required`. See [Setup](#setup) for how to create an admin.

### List users

`GET /api/admin/users`

| Parameter | Notes |
| --- | --- |
| search | Looks in username, email and full name |
| status | `active`, `pending` or `banned` |
| page, limit | See [Pagination](#using-the-api) |

Response `200`:

```json
{
  "success": true,
  "page": 1,
  "limit": 10,
  "total": 1,
  "count": 1,
  "users": [
    {
      "id": 2,
      "username": "ravi",
      "email": "ravi@example.com",
      "full_name": "Ravi Test",
      "role": "user",
      "status": "active",
      "created_at": "2026-12-23T10:59:35.963Z",
      "recipe_count": 1
    }
  ]
}
```

`total` is the number of matches on all pages. Errors: `400` unknown status.

### Approve or ban a user

`PUT /api/admin/users/:id/status`

```json
{
  "status": "banned"
}
```

`status` is `banned` or `active`. Use `active` to approve a pending user or lift a ban. A ban takes effect at once, even if the user is logged in. Their recipes stay visible.

Response `200`: `message` and the `user`.

Errors: `400` invalid id or status, `403` the user is an admin, `404` user not found.

### List all recipes

`GET /api/admin/recipes`

Includes hidden recipes.

| Parameter | Notes |
| --- | --- |
| search | Looks in title, description and the author's username |
| status | `published` or `hidden` |
| page, limit | See [Pagination](#using-the-api) |

Returns `page`, `limit`, `total`, `count` and `recipes`. Errors: `400` unknown status.

### Hide or show a recipe

`PUT /api/admin/recipes/:id/status`

```json
{
  "is_published": false
}
```

A hidden recipe disappears from browsing, profiles, favorites, collections and feeds, and its reviews can't be read, but it isn't deleted. Send `true` to show it again.

Response `200`: `message` and the `recipe`.

Errors: `400` invalid id, or `is_published` is not `true` or `false`, `404` recipe not found.

### Delete a recipe

`DELETE /api/admin/recipes/:id`

Permanently deletes any user's recipe, along with its reviews.

Response `200`: `message` and the deleted recipe's `id` and `title`. Errors: `400` invalid id, `404` recipe not found.

## Utility endpoints

These help to check that the server works.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/api` | Public | Welcome message |
| GET | `/api/test-db` | Public | Checks the database connection |
| GET | `/api/protected` | Login | Checks a token and returns the user's id and role |

## Database

`npm run db:setup` creates the tables from [database/schema.sql](database/schema.sql).

| Table | Stores |
| --- | --- |
| users | Accounts, profiles, roles and statuses |
| recipes | Recipes and the S3 key of their image |
| favorites | Which user saved which recipe |
| collections | Named groups of recipes |
| collection_recipes | Which recipes are in which collection |
| reviews | Ratings and comments |
| follows | Who follows whom |
