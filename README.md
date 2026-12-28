# Girlz Read

## Publish on GitHub Pages
1. Create a repository called girlz-read.
2. Extract this ZIP and upload the extracted files to the repository root (not the ZIP itself, and not a containing folder).
3. In Settings > Pages, select Deploy from a branch, main, / (root), then Save.
4. Open the Pages URL GitHub supplies. No build step, account registration, club code, or new database setup is required.

## Update the club
Edit the manager configuration near the top of app.js to change the current book, reading dates, Partiful link and shelf. Use a new unique book ID each time so notes stay associated with the book. Add the relevant front and back cover assets.

## Shared discussion
This site uses the existing Girlz Read Supabase project and club-notes Edge Function. Both the original hosted site and GitHub Pages use the same notes database. All visitors can read and add notes; a note can be deleted from the same browser and site origin that originally posted it. Display names are self-reported. Discussion mode reveals marked spoilers in place, without changing to a separate layout.

Keep the Supabase project active and monitor free-tier usage. The public API key is intentionally included; no database secret key or private credentials belong in this repository. Notes are publicly accessible, so avoid sensitive personal information.
