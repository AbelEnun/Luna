# Luna

Online stores for small businesses in Ethiopia. Each business gets a public store, a portal for products, orders and customer messages, and an AI helper. Customers reserve online and pay the shop in person. The interface is in English, Amharic, Tigrinya and Afaan Oromo.

Built with React, Vite and Firebase (Authentication, Firestore, Storage). AI requests go to a separate Cloudflare Worker, whose code is not in this repository.

## Run locally

1. Copy `.env.example` to `.env` and fill in the Firebase web app values.
2. `npm install`
3. `npm run dev`

`VITE_*` values are shipped to every visitor's browser. Never put service-account keys or other secrets in them.

## Checks

| Command | What it covers |
| --- | --- |
| `npm run build` | Production build |
| `npm run test:unit` | Sales figures, storefront helpers, translations present in all languages |
| `npm run test:rules` | Firestore and Storage permissions, on local emulators (needs Java 17 or newer) |

[CI](.github/workflows/ci.yml) runs the same checks.

## Routes

- `/` and `/platform`: Luna home and shop directory
- `/register-business`: apply for a store
- `/login`: sign in
- `/store/:slug`: public store
- `/portal/:slug`: owner's portal
- `/super-admin`: platform administration

## Data

| Path | Who can read it |
| --- | --- |
| `businesses/{id}` and `products` | Everyone, so keep private fields out |
| `businesses/{id}/product_costs` | The shop's members and platform admins |
| `businesses/{id}/reservations`, `chats` | The customer concerned, the shop and platform admins |

A reservation is only accepted when its price and title match the product. Rules are in [firestore.rules](firestore.rules) and [storage.rules](storage.rules).

Products saved before `product_costs` existed still hold a public cost price. It is moved the first time a member of that shop opens the portal.

To make someone a platform admin, create `super_admins/{their auth uid}` in the Firebase console.

## Release

Release the site and the rules together: the older site cannot save products under the current rules.

1. Run the checks above.
2. Export a Firestore backup.
3. Deploy the site, then straight away `npx firebase deploy --only firestore:rules,storage`.
4. As a test owner, add a product with a photo. As a test customer, reserve it. Confirm the order appears in the portal.

[vercel.json](vercel.json) and [firebase.json](firebase.json) both send every path to the app, so either host works.

## Not built yet

- Order alerts outside the portal (Telegram, SMS or email)
- Product previews when a store link is shared
- Reserving without an account
- Staff accounts, although plans mention staff limits
- Plan limits enforced by the server; they are checked only in the browser
- Online payment; plan payments are approved by hand from an uploaded receipt
- Error monitoring and scheduled backups
