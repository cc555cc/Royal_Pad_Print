# Royal Pad Print

A library for the pad printing department's logos (pictures and texts). It keeps every customer's logos, and the plates they are on, in one online place so the team can find them quickly.

## Purpose

The pad printing department reuses the same logos and plates across repeat orders. This project stores those logos, together with the plates and details needed to print it again, so staff can find what they need by customer (company) name.

## How it will be used

| Where | Who / when | What it is used for |
|-------|------------|---------------------|
| **Web interface on a PC** | First-time entry | Entering the existing logos customer by customer: start a new customer, then add each of their logos (picture or text) with plate numbers. The picture files are on this PC, unorganized and with random file names, and are uploaded one at a time. See [docs/upload-page-plan.md](docs/upload-page-plan.md). |
| **Android mobile app** (Kotlin) | Day-to-day use | Searching by company name and looking up logos and plates, plus adding and editing entries, including photographing new logos. See [docs/mobile-app-plan.md](docs/mobile-app-plan.md). |

The logo images are stored in an **online database / file storage**, not on a company PC. Company PCs can't be used to store the images or share them with other devices.

## Features

### Current priority: search by company name
- Search by customer (company) name. This is the most important feature.
- See every logo that customer uses, with a preview for picture logos.
- See which plate(s) each logo is on.

### Add new logo
- Add a logo as a picture (upload the image file) or a text (type it in, e.g. `Edmonton`).
- Link it to the customer(s) who use it.
- Link it to the plate(s) it is on.

### Update entries
- Change an entry's details, customers or plates.
- Replace a stored image with a newer version, for example when a customer changes their logo.

### Future work
- **Search by plate number:** type in a plate number and see every logo on that plate.

## What is stored

There are three kinds of records: **customers**, **logos** and **plates**. A **logo** is anything that gets printed: either a **picture** or a **text** (e.g. `Edmonton`). They are linked together as described below. The detailed table design is in [docs/database-design.md](docs/database-design.md).

### Customers

| Field | Description |
|-------|-------------|
| Customer name | The company name (searchable) |

Keeping customers as their own list means each company name is entered once and spelled the same way everywhere, which keeps search reliable.

### Logos

Each logo is **either** a picture **or** a text, never both.

| Field | Description |
|-------|-------------|
| Type | `picture` or `text` |
| Image | The picture file (picture logos only). Images are grayscale and low resolution. |
| Name | Optional short label, e.g. "ABC main logo" |
| Text | The text to be printed, e.g. `Edmonton` (text logos only) |
| Description | Optional notes, such as ink colour |
| Date added | When the logo was added |
| Last updated | When the logo was last changed |

### Plates

| Field | Description |
|-------|-------------|
| Plate number | Unique number of the physical plate |

### How they link together

**Customers ↔ logos**
- A customer can use many logos.
- **Text logos can be shared by any number of customers.** Every customer who needs `Edmonton` uses the same text logo.
- **Picture logos are not shared.** Each one belongs to one customer, even if two customers end up using the same picture.

**Logos ↔ plates**
- A plate can carry several logos.
- A logo can be on several plates, for example the same text in different sizes, or a replacement plate.
- Size is not stored yet. If it's needed, it belongs on each logo–plate link, because the same logo can appear on different plates in different sizes.

**Plates ↔ customers**
- A plate is **not tied to a customer**. It is tied to the logos on it and used for whatever job needs those logos. For example, a plate with `Edmonton` serves every customer who needs that text.

## Storage and database

**Recommended: Supabase** (free tier), which provides:

- **PostgreSQL database** for customers, logos, plates and the links between them.
- **File storage** for the picture files. The database holds a reference to each image file.
- **Staff login**, so customer artwork is not publicly visible.
- **Client libraries** for both the web interface and the Android app.

**Why PostgreSQL:** the data is structured and highly linked (customers, logos and plates in many-to-many relationships). A relational database handles this well, and it can enforce rules such as unique plate numbers and "a logo is a picture or a text, never both". MongoDB was considered but suits loosely structured data, which this project doesn't have. SQLite was considered but can't be used, because the data must be online and reachable from Android phones.

**Expected size:** about 200 grayscale, low-resolution logo images, roughly 2–40 MB in total. Text entries take almost no space. This is well within free-tier limits.

**Things to keep in mind:**
- Free Supabase projects pause after about a week without use and must then be resumed.
- The free tier has no automatic backups, so the data and images should be exported regularly.
- Check that company policy allows customer artwork to be stored with an outside cloud service.

## No backend server

The web interface (and later the Android app) talks **directly to Supabase**. There is no separate backend server such as FastAPI.

**Why:** Supabase already does the backend's jobs:
- the **Data API** reads and stores data
- **Auth** handles logins
- **RLS policies** decide who can read or change what, enforced inside the database
- **constraints** reject bad data
- **Storage** holds the picture files

So a backend would add a second program to write and host without adding anything this project needs. The web interface is a **React** app, built with **Vite**, using **React Router** for screens and **Tailwind CSS** for styling. It is built into static files and can be hosted free on static hosting (e.g. Netlify, Vercel or Cloudflare Pages).

**If a server-side piece is needed later:**
- Something that needs a secret key, heavy processing, or a link to another company system → a **Supabase Edge Function**, not a full backend.
- Steps that must succeed or fail together (e.g. saving a logo with its customer and plate links) → a **database function** in Supabase.

## Open questions

- **Size:** should size be stored? If so, as a measurement (e.g. mm), a named size (small / medium / large), or something else?
- **Logins:** should every staff member have their own login, or is one shared department login enough?

## Status

- Supabase project, storage bucket and the five tables are set up.
- Next: database rules and security policies, then the web interface (React) login page and routing.
