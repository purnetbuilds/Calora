const PAGE = "#FFD5DC"; // Same as --paper in styles/index.css.

/** Colors the phone browser's address bar to match the top of the page. No color means the usual page pink. */
export const setBarColor = (color = PAGE) => document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color);

/** The middle of a flavor's background, which runs from light to dark across the top of the screen. */
export const between = ([a, b]: [string, string]) =>
  "#" + [1, 3, 5].map((i) => Math.round((parseInt(a.slice(i, i + 2), 16) + parseInt(b.slice(i, i + 2), 16)) / 2).toString(16).padStart(2, "0")).join("").toUpperCase();
