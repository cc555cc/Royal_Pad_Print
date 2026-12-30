# Database Design

Plain-language description of the Supabase (PostgreSQL) database and image storage. The tables below match the live database as built.

## Terms

- **Logo:** anything that gets printed. A logo is **either a picture or a text** (e.g. `Edmonton`).
- **Text logos** can be shared by any number of customers. **Picture logos** are not shared: each one belongs to one customer, and the same picture used by two customers is stored twice. The web page and the app follow this rule; the database itself doesn't enforce it.
- **Plate:** a physical pad printing plate. A plate is **not tied to a customer**. It carries one or more logos, and any customer who needs one of those logos uses that plate.

## Overview

There are three main tables, **customers**, **print_content** (the logos) and **plates**, plus two link tables that connect them:

```
customers ──< customer_logos >── print_content ──< logos_plate >── plates
```

- A customer can use many logos. A text logo can be used by many customers; a picture logo by one.
- A logo can be on many plates (e.g. the same text in different sizes, or a replacement plate), and a plate can carry many logos.
- Customers and plates are **not linked directly**. A customer's plates are found through their logos.

## Tables

### customers

| Column | Type | Rules |
|--------|------|-------|
| id | number | Created automatically |
| name | text | Required. Must be unique, ignoring upper/lower case. |
| created_at | date & time | Set automatically |
| updated_at | date & time | Updated automatically on change |

### print_content (logos)

One row per logo, whether it is a picture or a text.

| Column | Type | Rules |
|--------|------|-------|
| id | number | Created automatically |
| type | `picture` or `text` | Required |
| name | text | Optional short label for the logo, e.g. "ABC main logo" (the "Imprint Name" field) |
| image_path | text | Location of the picture file in storage. Required for pictures, empty for texts. |
| text | text | The text to print. Required for texts, empty for pictures. |
| description | text | No longer used. Descriptions are now kept per customer in **customer_logos**; this column is only a backup of the old ones. |
| created_at | date & time | Set automatically |
| updated_at | date & time | Updated automatically on change |

Rule: a picture logo has an image and no text; a text logo has text and no image. The text must not be blank.

Rule: the same text can't be entered twice (ignoring upper/lower case), so a shared text like `Edmonton` exists only once and is linked to every customer who uses it.

### plates

| Column | Type | Rules |
|--------|------|-------|
| id | number | Created automatically |
| plate_number | text | Required and unique. Stored as text in case plate numbers contain letters or leading zeros. |
| created_at | date & time | Set automatically |

### customer_logos (link table)

Records which customers use which logos. This is how one text logo is shared by many customers. For example, if three customers use the text logo `Edmonton` (logo 7):

| customer_id | logo_id |
|-------------|---------|
| 1 (ABC Ltd) | 7 (`Edmonton`) |
| 2 (XYZ Inc) | 7 (`Edmonton`) |
| 5 (Royal Co) | 7 (`Edmonton`) |

| Column | Type | Rules |
|--------|------|-------|
| customer_id | links to customers | Required |
| logo_id | links to print_content | Required |
| description | text | Optional notes from this customer's point of view, such as ink colour (the "Description" field). Each customer has their own, even for a shared text. |

Rule: the **same** customer can't be linked to the **same** logo twice, so `1, 7` can't appear a second time. This only blocks duplicate rows. A text logo can still be linked to any number of customers.

### logos_plate (link table)

Records which plates each logo is on.

| Column | Type | Rules |
|--------|------|-------|
| logo_id | links to print_content | Required |
| plate_id | links to plates | Required |

Rule: the **same** logo can't be linked to the **same** plate twice. A logo can still be on any number of plates, and a plate can still carry any number of logos.

## Image storage

- Picture files go in the private Supabase Storage bucket **`logos`**.
- Each file is saved under a random unique name the system generates (e.g. `3f9c…e1.png`, keeping the original extension), not its original random file name. The file is uploaded before its `print_content` row is created, because a picture logo can't be saved without its `image_path`.
- The `image_path` column in **print_content** records where the file is.
- Allowed: image files only, up to about 1 MB each.

## Who can do what (security rules)

Row Level Security (RLS) is turned on for every table.

| Who | Can do |
|-----|--------|
| Logged-in staff | Read, add, change and remove customers, logos, plates and links; upload and view picture files |
| Anyone not logged in | Nothing |

New sign-ups are turned off in Supabase, so only staff added by an administrator can log in.

## What happens when things are removed

- **Removing a logo from a customer** deletes only the link (and that customer's description). The logo, its plates and its image file always stay, even if no other customer uses them.
- **Replacing a picture** saves the new one as a new logo and moves the customer's link to it. The old logo and its image file stay as a backup.
- **To restore** a removed or replaced logo, add its link back in `customer_logos`.
- **Deleting a customer** deletes that customer's links. Logos used only by that customer are left in place for staff to clean up; nothing is deleted silently.
- **Image files are never deleted** by the web page or the app, apart from cleaning up a failed upload.
- **A plate can't be deleted while logos are still on it.**

## Open questions

- **Size:** not stored yet. If needed, add a `size` column (text) to `logos_plate`, since the same logo can be on different plates in different sizes. Format to decide: a measurement or a fixed list of sizes?
- **Plate number format:** are plate numbers always digits, or can they contain letters? Stored as text either way.
- **Jobs:** plates are used for jobs. Recording jobs (which customer, which logos and plates, when) is not part of this design. It could be added later if needed.
