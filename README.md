# Calora

A dessert shop for people who are usually handed the fruit plate. Five cookie tins, each clear about nuts, dairy and gluten.

It is a portfolio project. The shop works from start to finish, and unless payment keys are added, orders are practice ones and nobody is charged.

## What's in it

| Page | What it does |
| --- | --- |
| Home | One tin that opens as you scroll. Each flick after that brings the next flavor. |
| Shop | All five tins, open. Add one straight away, press a tin for its cookies, or leave out nuts, dairy or gluten. |
| Plans | One tin a month: a favorite, or a surprise that skips what you can't eat. |
| About | Why Calora exists, and which tins fit which diet. |
| Checkout and Orders | A short form, the tins being sealed, then their progress. |

## Run it

Needs Node 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # rules: prices, allergens, cart, orders
npm run test:e2e   # every page in Chrome and Safari
```

No keys are needed. `.env.example` lists the optional ones for Razorpay payments and an order database.

## Where things are

```
src/app/
  data/tins.ts       the five tins: names, colors, cookies, pictures
  data/products.ts   prices and allergens; the server checks every order against it
  home/tinStage.ts   Home's motion
  shop, plans, about, checkout, orders
  ui/                header, Goodies (the cart), tins, buttons
  lib/               cart, orders, brand mark, motion helpers
api/                 orders and Razorpay, run by Vercel
public/tins/         pictures
```

To change a price, edit `data/products.ts`. To add a tin, add it there and in `data/tins.ts`; `npm test` says what is missing.

## Built with

React, React Router, Vite and plain CSS. The motion is written by hand, with no animation library. Tests use Vitest and Playwright.
