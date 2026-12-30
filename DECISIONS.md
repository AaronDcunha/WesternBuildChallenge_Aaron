# Project decisions

## B6 · Static hosting and a private browser workspace

Maya works in one browser-local workspace with her own files. The public host serves the app and the synthetic sample. The browser opens the selected JSON or CSV file, validates the listings, and saves the working catalog in IndexedDB. This replaces the proposed accounts, catalog API, and hosted database. The workspace belongs to the current site origin and browser profile. Maya can download the catalog as JSON for backup or transfer. The production build disallows runtime connection requests and form submissions. Keep private source files outside the repository and deploy only the static build. [File API](https://developer.mozilla.org/en-US/docs/Web/API/File_API/Using_files_from_web_applications) · [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) · [Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy/connect-src)

## B6 · Deliberate replacement and revision checks

Importing requires a review and confirmation. Replacing a catalog starts a new shortlist to keep IDs from unrelated files separate. Adding preserves the catalog and shortlist. Match existing listings by ID because an address can refer to more than one listing. An update keeps current values for fields the file omits, leaves blank, or supplies with invalid data. The browser saves imports and edits transactionally, so a stale preview or draft cannot overwrite a newer change.

## B7 · Local saved searches and alerts

Store saved filters and financial settings for each search in its browser workspace. Editing or re-enabling a search starts from the current catalog, and later catalog changes generate alerts only for newly matching listings. Save those alerts in the same IndexedDB transaction as the catalog change so the inbox needs no background service or catch-up worker. A replacement import starts a new search and alert workspace. Alert history and read status survive reload within the active workspace.

## B8 · Mobile-first listing review

Use a mobile sheet and a centered desktop dialog for listing links inside the app. The underlying results stay mounted and share browser history with the listing. Direct links retain a standalone view. Lead with a compact listing header and a dashboard pairing the chart with the costs, returns, and quick specs Maya uses to screen a deal. Put diligence, full calculations, property facts, and assumptions below the dashboard. The supplied catalog has single estimates, so chart the impact of changing one input and compare Base, Repairs +20%, and Downside with the same calculations. Keep secondary filters available from one dialog and make shortlist state visible from a shared bookmark control. Shared styling derives from `#393D3F`, `#FDFDFF`, `#C6C5B9`, `#62929E`, and `#546A7B`.
