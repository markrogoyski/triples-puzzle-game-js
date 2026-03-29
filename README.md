# Triples! Puzzle Game

A web-based pattern-matching card game inspired by the classic [Set card game](https://en.wikipedia.org/wiki/Set_(card_game)). Find all the valid triples among 12 cards, each with four properties — number, shape, shading, and color — where every property across three cards must be either all the same or all different.

![Triples! screenshot](docs/triples_game.png)

## How to Play

1. **The board** shows 12 cards. Each card has four features:
   - **Number**: 1, 2, or 3 shapes
   - **Shape**: diamond, oval, or squiggle
   - **Shading**: solid, striped, or open
   - **Color**: red, green, or purple

2. **Find a Triple** by clicking three cards. A valid Triple requires that, for *each* of the four features, the three cards are either all the same or all different.

3. **Valid Triples** appear in the panel on the right. Find all the Triples to win, or click **Give Up** to reveal the ones you missed.

## Examples

- **Valid Triple**: one red solid diamond, two green striped diamonds, three purple open diamonds — number is all different, shape is all same, shading is all different, color is all different.
- **Not a Triple**: one red solid oval, two red solid diamond, three red solid oval — number is all different, shape has two ovals and one diamond (not all same, not all different), so it fails.

## Running Locally

No build step required. Open `public/index.html` in a browser to play.

### Prerequisites

```
npm install
```

### Commands

| Command | Description |
|---|---|
| `npm test` | Run unit tests (vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run lint` | Lint with ESLint |
| `npm run check` | Lint + test |

## Tech Stack

- Vanilla HTML, CSS, and JavaScript — no frameworks or bundler
- Card shapes rendered as inline SVG
- Responsive layout: desktop (side-by-side), tablet (stacked, 3x4 grid), and mobile
- [Vitest](https://vitest.dev/) + jsdom for unit tests
- [ESLint](https://eslint.org/) for linting

## License

[MIT](LICENSE)

## Disclaimer

Triples! is an independent project inspired by the Set card game. "Set" is a registered trademark of Set Enterprises, Inc. This project is not affiliated with or endorsed by Set Enterprises.
