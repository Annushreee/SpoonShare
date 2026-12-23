// The animated plates on the home, login and sign up pages.
// Each plate has a data-place. The CSS decides where every place is, and its
// "transition" makes a plate roll there when the place changes.

const PLACES = ["main", "right", "back", "left"];
const dishes = [...document.querySelectorAll(".dish")];
let turn = 0;

const placeDishes = () => {
    dishes.forEach((dish, index) => {
        dish.dataset.place = PLACES[(index + turn) % PLACES.length];
    });
};

placeDishes();

// Some people turn animations off in their system settings. Respect that.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
    setInterval(() => {
        turn++;
        placeDishes();
    }, 3500);
}
