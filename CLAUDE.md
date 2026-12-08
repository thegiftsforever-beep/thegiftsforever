# TheGiftsForever

Gift shop for Pakistan. One repo, two Next.js 15 (App Router, JavaScript, Tailwind v4) apps that share one MongoDB database.

| Folder   | App                 | Dev port | Live                        |
| -------- | ------------------- | -------- | --------------------------- |
| `web/`   | Customer storefront | 3000     | https://thegiftsforever.com (www redirects here) |
| `admin/` | Admin panel         | 3001     | separate Vercel project     |

Two GitHub repos hold the same `main`: `origin` = `zoxen-digital/thegirftsforver` and `client` = `thegiftsforever-beep/thegiftsforever` (the client's; zoxen-digital is a collaborator). Push every change to both as the `zoxen-digital` account. Hosting is moving to the client's own Vercel account, which deploys from the `client` repo: one project per app, Root Directory `web` or `admin`.

## Commands

Run inside `web/` or `admin/`:

- `npm run dev`: start the dev server
- `npx next build`: production build. Run it for both apps before pushing.
- `npm run seed` (admin only): seeds demo data, only when there are no products. `-- --fresh` wipes catalog and content first; orders and uploads are kept.

Windows PowerShell 5.1 does not support `&&`; use `;` instead.

## Environment

Both apps read `.env.local`, which git ignores. Never commit it.

- Both: `MONGODB_URI`, `MONGODB_DB=thegifts`, `NEXT_PUBLIC_SITE_URL`
- Web also: `META_ACCESS_TOKEN` (Meta Conversions API, from Events Manager; set on Vercel only). Optional `META_PIXEL_ID`, `META_API_VERSION`, and `META_TEST_EVENT_CODE` (only while testing in Events Manager; remove after, or real events count as test traffic).
- Admin also: `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME`, `ADMIN_SECRET`

Use the same database values in both apps. On Vercel, admin's `NEXT_PUBLIC_SITE_URL` must be the storefront URL, not localhost.

## Code that is copied in both apps

`lib/models.js`, `lib/utils.js` (`salePrice`, `slugify`, `money`), `lib/db.js` and `lib/uploads.js` exist in `web/` and in `admin/`. A schema change must go into both `models.js` files.

## How things work

- **Uploads:** images are stored inside MongoDB (`StoredUpload`) and served from `/api/uploads/<folder>/<file>` by both apps. Both apps shrink images in the browser before upload, because Vercel rejects request bodies over 4.5MB. Storefront `<Image>` tags pass `unoptimized` for `/api/uploads/` URLs.
- **Admin CRUD is config driven:** server settings live in `admin/lib/resources.js` and the screens in `admin/lib/resourceUi.js` (columns, filters, form fields). Field types include `repeater`, `variations`, `richtext`, `gallery`, `multiselect` and `flags`. Most new admin fields only need a config entry.
- **Admin login:** an HMAC-signed cookie (`lib/auth.js`). A password saved from the Change Password page (`AdminCredential`, scrypt hash) replaces `ADMIN_PASSWORD`.
- **Prices:** the customer pays the entered `price`. `discount` (admin "Discount %") is a label only, shown as "10% off"; it never changes the price. `comparePrice` is unused. The order API (`web/app/api/orders/route.js`) recomputes every price, modifier and delivery fee on the server; never trust prices sent by the client.
- **Delivery and payment:** both come from the first active `Website` document, edited in admin under Websites (`deliveryOptions`, `freeDeliveryOver`, `paymentMethods`). `getSite()` in `web/lib/data.js` supplies defaults when these are empty. Checkout shows a Copy button for each `Label: value` line in payment details. The payment screenshot is optional.
- **Caching (Vercel Hobby CPU is 4h/month):** storefront pages are ISR with `revalidate = 300` (set in `web/app/layout.js`); product, blog and content pages use an empty `generateStaticParams` so they cache on first visit. The category page reads `?page`, so it renders per visit, but its data functions in `web/lib/data.js` are wrapped in `unstable_cache` (5 min). Admin edits reach the storefront within 5 minutes. `/api/uploads` sends `s-maxage` so the CDN keeps each resized image. MongoDB pools are capped at 5 connections (free Atlas tier limits connections). Do not reintroduce `force-dynamic` on the storefront.
- **Meta Pixel and Conversions API:** pixel `3060099974357690` in `web/components/MetaPixel.js` (PageView). `trackEvent` in `web/lib/pixel.js` fires ViewContent and AddToCart (BuyBox) and InitiateCheckout and AddPaymentInfo (checkout: first payment method change, screenshot upload or submit) in the browser and copies each to `/api/meta-events` with the same event id. Purchase goes from the browser after the order and from `web/app/api/orders/route.js` (server total, hashed email and phone). Without `META_ACCESS_TOKEN` the server side does nothing.
- **Variations:** shown as required dropdowns ("Select Size"). The heading is the group's admin Title plus the group name ("T-Shirt" gives "T-Shirt Size"); `variationGroups()` in `web/components/BuyBox.js` also treats an old first row labelled like "T-Shirt Size" with no price as the title.
- **Category "Also Show Products From" (`includeFrom`):** a category page and its home row also list every product of the ticked categories. Gifts for Mother/Girlfriend/Wife/Sister include Gift for Her; Boyfriend/Brother/Father/Husband include Gift for Him.
- **Payment details:** each method's name is just the method (e.g. Naya Pay); details go one per line as `Label: value`. Checkout also pairs a label line with the value on the next line, and shows Copy only on values with 6+ digits.
- **Currency:** display only, through `web/components/Currency.js` and `<Price>`. Orders are always stored in PKR.
- **Order alert:** the admin shell polls for orders with status `new` and shows a badge until each one is moved to another status. It rings once per new order, playing `admin/public/order-sound.mp3` if present, otherwise a built-in chime.
- **Cakes:** bakery cakes (Kababjees, Delizia, Rehmat-e-Shereen in Karachi Cakes; Layers in the other city cake categories) were imported at bakery price + Rs. 1,000, tagged with the bakery and given the "Cake Message" form. The first tag shows as a label on product cards.

## Client conventions

- Website theme colour `#D8A2A2` (`wine` token; `wine-ink` #8C4A4A for text, dark ink text on pink). Admin keeps `#740000` (`brand`). Headings use Poppins, hero titles Dancing Script.
- Do not show cash on delivery or order tracking; the client removed both.
- Every product page shows the line: "💝 Please Read: If an item is unavailable, we may include a similar item of the same value."
- The footer credit "Designed & Developed by Zoxen Digital" links to https://zoxendigital.com. Keep it.
- The client asked for a display-only "% off" label. Remind them to use it only where the product really was sold at the higher price.

## Open items

- The admin order page should follow a design the client sent earlier. That screenshot was lost, so ask the client for it before changing the page.
- The cart page (step 1) does not copy the reference site yet; this needs a screenshot from the client.
- Card payment needs a bank payment gateway account and is not built.
