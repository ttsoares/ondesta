# Requirements — OndEsta v1

## Introduction

OndEsta catalogs the contents of **houses** (houses full of objects owned by the owner) so the items can be shown
on a public website and, from v2, sold. It is inspired by WhereIsIt (`~/WHEREISIT/rw_WhereIsIt`).

The houses have **no Internet**. The owner (the single "source" user) walks through a house with an Android phone
(LG K51s), takes 1–3 photos of each item and describes it by voice, including the price. The phone sends each item to a
notebook in the same house over the notebook's own Wi-Fi access point. On the notebook the owner reviews and edits the
items. Later, with Internet, one publish command syncs everything to Cloudflare R2, from which a public website
(Vercel) shows the items.

v1 is a **showcase**: capture → review → publish → browse. All user-facing text is Brazilian Portuguese.

### Glossary

- **Owner / source** — the only person who creates or changes data.
- **Phone app** — Expo (React Native) Android app used to capture items.
- **Notebook app** — Next.js app with a local MongoDB; the master copy of all data.
- **Website** — public, read-only Next.js app on Vercel; reads the published catalog from R2.
- **Catalog** — JSON files on R2 that describe the published houses and items.
- **Pending change** — an item that is new, edited since its last publish, or deleted, and not yet synced.

---

## Requirement 1 — Houses

**User story:** As the owner, I want to register houses on the notebook, so that every captured item belongs to a house.

### Acceptance criteria

1. WHEN the owner creates a house with a name and a description THE notebook app SHALL store it.
2. IF a house with the same name (case-insensitive) already exists THEN THE notebook app SHALL refuse it and say so.
3. THE house SHALL have no address field; any location hint is free text in the description.
4. WHEN the owner edits a house description THE notebook app SHALL save it and mark the house's catalog as pending.
5. WHEN the phone app asks for houses THE notebook app SHALL return all houses, sorted by name.

## Requirement 2 — Capture on the phone

**User story:** As the owner, I want to photograph an item and describe it by voice, so that I can catalog a house
quickly without typing.

### Acceptance criteria

1. WHILE the phone cannot reach the notebook THE phone app SHALL block capture and show "Notebook não encontrado".
2. WHEN the owner starts a capture THE phone app SHALL require a house to be selected and SHALL remember the last house used.
3. THE phone app SHALL let the owner take 1 to 3 photos per item, and retake or discard any of them before saving.
4. WHEN the owner holds the description microphone button THE phone app SHALL transcribe the speech to pt-BR text
   **on the device, without Internet**, and replace the description field's content with it. IF nothing is heard
   THEN THE field SHALL keep its content.
5. WHEN the owner holds the price microphone button THE phone app SHALL convert the speech to a whole number of reais
   and fill the price field.
6. IF the spoken price cannot be read as a whole number THEN THE phone app SHALL leave the price empty and open a
   number keypad.
7. THE owner SHALL be able to edit the description and the price by keyboard before saving.
8. THE phone app SHALL enable Save only when there is at least 1 photo, a non-empty description and a price that is an
   integer greater than 0.
9. WHEN the owner taps Save THE phone app SHALL send the item to the notebook at once.
10. WHEN the notebook confirms the item THE phone app SHALL clear the form (keeping the house) for the next item.
11. IF sending fails THEN THE phone app SHALL keep the form intact and show the error, so the owner can retry.
12. THE phone app SHALL NOT keep an offline queue; nothing is stored on the phone after a confirmed save.

## Requirement 3 — Receiving items on the notebook

**User story:** As the owner, I want the notebook to accept items only from my phone, so that nobody else on the
network can add data.

### Acceptance criteria

1. WHEN the notebook receives an item with a valid token THE notebook app SHALL store the photos on disk and the item
   in MongoDB with status `draft`.
2. IF the token is missing or wrong THEN THE notebook app SHALL reject the request with HTTP 401.
3. IF the item has 0 or more than 3 photos, an empty description, a price that is not an integer > 0, or an unknown
   house THEN THE notebook app SHALL reject it with HTTP 400 and a message in Portuguese.
4. IF storing fails after some photos were written THEN THE notebook app SHALL delete those photos (no orphan files).

## Requirement 4 — Review on the notebook

**User story:** As the owner, I want to review and correct items before and after publishing, so that the website
shows accurate descriptions and prices.

### Acceptance criteria

1. THE notebook app SHALL list the items of a house with photo thumbnail, description, price and status, newest first.
2. THE notebook app SHALL show how many pending changes exist in total.
3. WHEN the owner edits the description or price of an item THE notebook app SHALL validate it as in 3.3 and save it.
4. WHEN a published item is edited THE notebook app SHALL mark it as pending.
5. THE notebook app SHALL NOT allow changing photos of a saved item (delete and capture again instead).
6. WHEN the owner deletes an item that was never published THE notebook app SHALL remove the item and its photos at once.
7. WHEN the owner deletes a published item THE notebook app SHALL set its status to `removed`, hide it from the
   review list and purge it after the next successful publish.
8. THE notebook app SHALL ask for confirmation before any delete.

## Requirement 5 — Item status

### Acceptance criteria

1. THE item status SHALL be one of `draft`, `published`, `removed` in v1. `sold` and `reserved` are reserved for v2.
2. `draft` → `published` only by a successful publish.
3. `draft` or `published` → `removed` only by a delete on the notebook.
4. Only the owner, through the notebook app, SHALL change any data.

## Requirement 6 — Publish

**User story:** As the owner, I want one command that syncs everything to the website, so that publishing is simple and safe.

### Acceptance criteria

1. WHEN the owner runs the publish command THE notebook app SHALL sync every pending change at once: new items,
   edited items, edited houses and removed items.
2. THE publish command SHALL print the number of items added, updated and removed, and photos uploaded and deleted.
3. WHEN there are no pending changes THE publish command SHALL do nothing and print "Nada a publicar".
4. THE publish command SHALL upload new photos before writing the catalog, and delete removed photos only after the
   catalog is written, so the website never references a missing photo.
5. IF any step fails THEN THE publish command SHALL stop, print the error with credentials masked, and leave the
   unfinished changes pending so a re-run completes them.
6. Running the publish command twice in a row SHALL report 0 changes on the second run.
7. Only houses with at least one published item SHALL appear in the catalog.

## Requirement 7 — Website

**User story:** As a visitor, I want to browse and search the items without creating an account.

### Acceptance criteria

1. THE website SHALL require no login.
2. THE home page SHALL list the houses (name, description, item count, one photo).
3. THE house page SHALL show its items as a photo grid with price.
4. THE item page SHALL show all its photos, the description, the price as `R$ 1.200` and the house name.
5. WHEN a visitor searches THE website SHALL return items whose description contains every word typed, ignoring case
   and accents (`cadeira` matches `Cadeira`, `sofa` matches `sofá`).
6. THE search SHALL keep the query in the URL (`?q=`), so Back restores the results (as in WhereIsIt).
7. THE website SHALL be entirely in Portuguese and usable on a phone screen.
8. THE website SHALL NOT show any buy, offer or contact button in v1.
9. WHEN a new catalog is published THE website SHALL show it within 5 minutes.

## Requirement 8 — Backup

### Acceptance criteria

1. THE notebook SHALL run a daily `mongodump` and copy the photos folder to a dated backup folder.
2. THE restore procedure SHALL be documented in the notebook README.

## Requirement 9 — Non-functional

1. Scale: fewer than 10 houses, 100–1,000 items each, at most 3 photos per item.
2. Photos SHALL be resized on the phone to at most 1600 px on the long side, JPEG quality ~0.8 (~300 KB), keeping
   total R2 storage well under the 10 GB free tier.
3. Cost: zero in v1 (Vercel Hobby, R2 free tier, no Atlas).
4. All machines run Linux; the phone runs Android.

# v1.1 — Website redesign, filters, fuzzy search (approved 2026-11-30)

The v1 website works but looks bare, and it lists items only by house. The catalog will grow to hundreds of items,
so visitors need to browse photos comfortably, narrow the list down, and find things even with typos or other words.

## Requirement 10 — Gallery and slideshow

**User story:** As a visitor, I want to browse the items as a photo gallery and look at them one by one in a
large view, so that I can see what is for sale without reading a list.

### Acceptance criteria

1. THE item list SHALL be a masonry grid: each photo keeps its own shape, with the description over the bottom
   of the photo and the price on a yellow price sticker.
2. THE grid SHALL show 2 columns on a phone and up to 4 on a wide screen.
3. WHEN a visitor opens an item THE website SHALL show it in a slideshow view: large photo, the other photos as
   thumbnails, the full description, the price, the house name, and previous/next buttons that walk through the
   same filtered list the visitor came from.
4. THE slideshow view SHALL work with the keyboard (←/→ for previous/next) and by swiping on a phone.
5. WHEN the visitor starts the slideshow from the gallery THE website SHALL open the first item of the current list.
6. THE item view SHALL keep its own URL (`/item/<id>`), so an item can be shared as a link.

## Requirement 11 — Filters and categories

**User story:** As a visitor, I want to narrow the items by house, category and price, and sort them, so that I
can find what interests me among hundreds of items.

### Acceptance criteria

1. THE gallery SHALL filter by house, by category and by a price range (from/to), and sort by newest, lowest price
   or highest price.
2. THE active filters SHALL be in the URL, so Back and shared links restore them.
3. THE gallery SHALL show how many items match, and a way to clear the filters.
4. WHEN no item matches THE website SHALL say so and offer to clear the filters.
5. WHEN an item is published for the first time THE notebook SHALL give it one category from a fixed list,
   chosen by an AI model from its description.
6. THE owner SHALL be able to change an item's category on the notebook. A category set by the owner SHALL never be
   replaced by the AI.
7. IF the AI model is unavailable THEN THE publish SHALL still complete, with category "Outros" for the items it could
   not classify, and SHALL try them again on the next publish.

## Requirement 12 — Fuzzy search

**User story:** As a visitor, I want the search to forgive typos and understand related words, so that I find
items even when I do not type the owner's exact words.

### Acceptance criteria

1. THE search SHALL keep Req 7.5 and also match words with small typos (`cadera` finds `cadeira`,
   `geladera` finds `geladeira`).
2. THE search SHALL show results while the visitor types, without reloading the page, and keep the query in the
   URL (Req 7.6).
3. WHEN the typo-tolerant search finds nothing THE website SHALL ask an AI model for related words
   (`algo pra sentar` → cadeira, sofá, banco, poltrona) and show the items that match them, under a heading that
   says they are related items, not exact matches.
4. THE website SHALL send the AI model only the visitor's query. No personal data is sent.
5. IF the AI model is slow (more than 8 s) or unavailable THEN THE website SHALL show "Nenhum item encontrado"
   instead of an error.
6. THE website SHALL remember the AI answer for the same query for at least a day, so that repeated searches do not
   use the free daily quota.

## Requirement 13 — Look and feel

1. THE website SHALL follow the approved visual design in `design.md` ("Website v1.1 visual design").
2. THE website SHALL meet WCAG 2.2 AA for contrast, keyboard focus and text alternatives, and respect
   "reduced motion".
3. THE website SHALL stay usable on a phone first: the filters fold into a "Filtros" button on narrow screens.

# v1.2 — Publish button (approved 2026-11-30)

## Requirement 14 — Publish from the notebook page

**User story:** As the owner, I want to publish with a button on the notebook page, so that I don't have to type a
command, and I never send test data to the public website by mistake.

### Acceptance criteria

1. THE notebook page SHALL show a "Publicar" button next to the pending-changes counter.
2. WHEN the owner clicks it and Cloudflare is reachable THE notebook SHALL run the same publish as
   `npm run publish` and show its result line.
3. IF Cloudflare cannot be reached THEN THE notebook SHALL say so ("Sem Internet") without starting the publish.
4. IF a publish fails THEN THE notebook SHALL show the error, and the changes SHALL stay pending (Req 6).
5. WHILE a publish is running THE notebook SHALL NOT start another one.
6. THE publish (button and command) SHALL send to the public bucket `ondesta` only from the real database
   `ondesta`. Any other database (the samples) SHALL go to the test bucket.

## Out of scope for v1

Buyer accounts, login, offers, orders, purchases, payment, email notifications (Gmail), Atlas,
a commerce-allowed host, multiple phones, editing photos, house deletion.
