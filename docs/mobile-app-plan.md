# Mobile App Plan (Android)

The Android app is for **day-to-day use** in the pad printing department. Staff search by company name to find a customer's logos and plates. They can also add and change entries from the phone, including **photographing a new logo** with the phone camera.

It uses the same Supabase database, image storage and staff logins as the web interface (see [database-design.md](database-design.md)). Like the web interface, it talks **directly to Supabase**, with no backend server.

## Decisions so far

| Topic | Decision |
|-------|----------|
| Platform | Android only |
| Language / tool | **Kotlin** with **Jetpack Compose**, built in **Android Studio** |
| What it can do | Everything: search and view, add and edit customers, logos and plates, take photos, replace images |
| Data | The same Supabase project as the web interface. Nothing is stored only on the phone. |

## Proposed technology

| Part | Choice | Why |
|------|--------|-----|
| Screens | **Jetpack Compose** | Google's current way to build Android screens. Screens are written in Kotlin, with no XML layouts. |
| Moving between screens | **Navigation Compose** | The standard choice with Compose |
| Screen logic | **ViewModel** holding Compose state (MVVM) | Keeps data and loading/error states when the phone rotates, and keeps Supabase calls out of the screen code |
| Talking to Supabase | **supabase-kt** (the community Kotlin client listed in Supabase's docs): its Auth, Postgrest and Storage modules, with the Ktor network client | Does the same jobs as `supabase-js` in the web interface: login, reading and writing tables, uploading files |
| Showing images | **Coil** | Loads and caches logo images. Images are in a private bucket, so the app loads them through signed URLs (links that expire) or supabase-kt's Coil integration. |
| Taking photos | The system camera, through `ActivityResultContracts.TakePicture` | No camera code to write. CameraX is only needed if a custom camera screen is wanted later. |
| Picking existing images | The Android **photo picker** (`PickVisualMedia`) | Needs no storage permission |
| Cropping photos | A cropping library (to choose, see open questions) | A phone photo shows the whole part or sheet. Staff need to crop it down to just the logo. |

**Android versions:** the app runs on Android 7.0 (API 24) and newer, which covers almost every phone still in use. It is compiled against API 37.1, which the current Compose and AndroidX libraries require.

**Project location:** a new `mobile_app/` folder next to `web_interface/`.

**Supabase keys:** the project URL and the public (anon) key go in `local.properties`, which is not committed, and reach the code through `BuildConfig`. The secret service key is **never** put in the app. RLS policies protect the data, just as they do for the web interface.

## Screens

### 1. Log in
- Email and password, using the same staff logins as the web interface.
- The app **stays logged in** until staff log out, so they don't have to type the password every day.
- A **Log out** option in the menu.

### 2. Search (home screen)
This is the most important screen.
- A search box at the top, ready for typing as soon as the app opens.
- Results update while typing (after a short pause). Matching ignores upper/lower case and finds the term anywhere in the name, so `abc` finds "ABC Ltd" and "The ABC Company".
- Each result shows the customer name and how many logos they have.
- Tapping a customer opens their page (screen 3).
- A **+** button for a new customer (screen 5).

### 3. Customer page
- The customer name. In edit mode it can be changed, with its own **Save** button. A name another customer already has is refused.
- A list of the customer's logos. Each one shows:
  - a thumbnail (picture logos) or the text itself in large type (text logos)
  - the logo name, if it has one
  - its plate number(s), easy to read at a glance
- Tapping a logo opens its detail screen (screen 4).
- An **Add logo** button (screen 6) and a **Link existing logo** option (screen 7).

### 4. Logo detail
- The picture full screen, with pinch to zoom, or the text in large type.
- Name, notes (e.g. ink colour), and when it was added and last changed.
- **Plates:** every plate the logo is on. Tapping a plate shows what else is on it.
- **Also used by:** the other customers who use this logo. This matters most for shared text logos.
- **Edit** button (screen 8).

### 5. New customer
- **Customer name** (required).
- While typing, existing customers with similar names are shown, as on the web interface, so the same customer isn't entered twice. Tapping one opens that customer instead.
- **Save** opens the new customer's page.

### 6. Add logo
Staff first choose **Picture** or **Text**.

**Picture**
- **Take photo** (opens the camera) or **Choose from phone** (opens the photo picker).
- **Crop** the image down to the logo.
- The app then prepares the image before uploading it (see "Preparing photos" below) and shows the result for staff to check.

**Text**
- Type the text, e.g. `Edmonton`.
- While typing, matching text logos already in the system are shown. Picking one links the existing logo, and its plates, to this customer instead of creating a duplicate. (The database refuses a second copy of the same text anyway.)

**Both**
- **Plate number(s):** at least one, with **Add another plate**. When a plate number already exists, the app shows what's on it, as on the web interface.
- **Name** and **Notes** (optional).
- **Save** or **Save and add another**.

### 7. Link an existing logo
- **Text logos only.** Picture logos are not shared. The search in screen 6 already does this for texts.
- Search existing logos by their text, or by the name of a customer who already uses them.
- Tapping one links it to this customer. Its plates come with it.

### 8. Edit a logo
- Change name, notes and plate numbers (add or remove plates).
- Picture logos: **Replace image**, using the same camera or photo picker and crop steps as screen 6. The new picture is saved as a new logo and this customer is switched to it. The old logo and its file are kept as a backup.
- **Remove from this customer:** removes only the link. A shared logo stays for the other customers who use it.
- If a change to a shared text (its name, spelling or plates) affects other customers, the app lists them and asks before saving.
- Leaving with unsaved edits asks **Discard changes?** first.

### 9. Search by plate (future work, cheap to add)
- Type a plate number and see every logo on that plate, and the customers who use those logos.
- Screen 4 already shows what's on a plate, so adding this later is mostly a new search box.

## Preparing photos

Phone photos are large (often 3–8 MB in colour). The stored logos are **small, grayscale and low resolution**, and the storage bucket accepts files up to about 1 MB. So before uploading, the app:

1. **Crops** the photo to the area staff selected.
2. **Shrinks** it so the longest side is at most about 1000 pixels (exact number to decide).
3. **Turns it grayscale**, to match the existing logos (to confirm, see open questions).
4. **Saves it** as PNG or JPEG, well under 1 MB.

Then it uploads the file under a random unique name, exactly as the web interface does.

## Saving data (keep it consistent with the web interface)

The web interface saves a logo in several steps: upload the image, create the logo row, find or create each plate, then create the customer and plate links. The app must follow **the same rules**:

- A text that already exists is linked, not duplicated.
- A picture always gets its own entry, even if the same picture was used before.
- An existing plate number is reused; a new one is created.
- Links that already exist are skipped, not duplicated.
- If saving the logo row fails after the image was uploaded, the uploaded file is deleted again.

**Recommendation:** move this multi-step save into a **database function** in Supabase (as the README suggests for steps that must succeed or fail together). Both the web interface and the app would then call the same function. The rules would live in one place, and a lost phone connection halfway through couldn't leave half-saved data. This is optional. The app can also repeat the steps itself, as the web interface does now.

## Things that matter on a phone

- **Patchy Wi-Fi in the shop:** every screen shows a clear loading state, and a clear message with **Try again** when something fails. No half-saved data on failure (see above).
- **Paused Supabase project:** free projects pause after about a week without use. The app should show a clear message ("The database is paused, ask an administrator to resume it") instead of a generic error.
- **Readable in the shop:** large text for plate numbers and text logos, large tap targets, and high contrast.
- **Offline:** not in the first version. The app needs a connection. Images already viewed stay cached by Coil.

## Installing the app

The app is for staff only, so it doesn't need to be on the Play Store. Two options:

- **APK file:** build a signed APK in Android Studio and install it on each phone (staff allow "install from unknown sources" once). Each update is installed again by hand.
- **Play Store internal testing:** upload to a Google Play developer account (one-time US$25) and invite staff. Updates arrive automatically.

Either way, keep the **signing key** safe and backed up. Updates can't be installed over the old app without it.

## Build order

Each step ends with something usable.

1. **Setup:** Android Studio project in `mobile_app/`, Supabase connection, **login** and log out. *(Done: package `com.royalpadprint.mobile`. The home screen is a placeholder that shows who is logged in and how many customers the database has.)*
2. **Search and customer page** (screens 2 and 3), read-only. This alone covers the current priority.
3. **Logo detail** (screen 4) with images from the private bucket, plates and "also used by".
4. **Add customer and text logos** with plate numbers (screens 5 and 6, text only).
5. **Picture logos:** camera, photo picker, crop, preparing the photo, upload (screen 6, picture).
6. **Edit, replace image, remove from customer, link existing logo** (screens 7 and 8).
7. **Search by plate** (screen 9).
8. **Signed release build** and installation on staff phones.

## Open questions

- **Phones:** which phones and Android versions does the department use? Are they company phones or staff's own?
- **Grayscale:** should photos taken on the phone always be turned grayscale, or kept in colour?
- **Crop library:** use a ready-made cropping library, or a simple crop screen built into the app? (Choose one that is still maintained.)
- **Database function:** move the save steps into a Supabase database function shared with the web interface (recommended), or repeat them in the app?
- **Delete rights:** should every logged-in staff member be able to delete customers and logos from the phone, or only edit and add?
- **Installing:** APK by hand, or Play Store internal testing?
- **Size format:** still open (see README). The app shows and edits size once it is decided.
