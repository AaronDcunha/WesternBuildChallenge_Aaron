# Project decisions

## B6 · Static hosting and a private browser workspace

Maya works in one browser-local workspace with her own files. The public host serves the app and the synthetic sample. The browser opens the selected JSON or CSV file, validates the listings, and saves the working catalog in IndexedDB. This replaces the proposed accounts, catalog API, and hosted database. The workspace belongs to the current site origin and browser profile. Maya can download the catalog as JSON for backup or transfer. The production build disallows runtime connection requests and form submissions. Keep private source files outside the repository and deploy only the static build. [File API](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications) · [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) · [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src)

## B6 · Deliberate replacement and revision checks

Importing requires a review and confirmation. Replacing a catalog starts a new shortlist to keep IDs from unrelated files separate. Adding preserves the catalog and shortlist. Match existing listings by ID because an address can refer to more than one listing. An update keeps current values for fields the file omits, leaves blank, or supplies with invalid data. The browser saves imports and edits transactionally, so a stale preview or draft cannot overwrite a newer change.

## B7 · Local saved searches and alerts

Associate searches, alert preferences, and the in-app inbox with the active browser workspace. Evaluate local catalog changes and retain alert state across reloads. An imported replacement begins its own workspace. Alert checks run when the app is open or on the next visit. External notifications and monitoring while the app is closed are outside this release.
