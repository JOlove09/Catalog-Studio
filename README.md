# Catalog Studio

**Create. Customise. Share.**

A full-stack digital catalogue creation platform for small businesses, independent sellers and handmade-product brands. Design a collection, organise products, preview the layout, download a professional PDF and publish a customer-friendly link with a permanent QR code.

The included Beadaboo bracelet collection uses illustrative sample photographs and sample prices. Replace them with your own products for real business use.

## Features

- Guest mode: create, edit, save device-local drafts, and download PDFs without signing up.
- Account registration, login and logout using email and password. Passwords are salted and hashed with scrypt. Sessions use random tokens stored as hashes and HttpOnly cookies.
- Multiple catalogues, search, filters, duplicate and delete.
- Six visual templates, custom colours, logo, typography styles through templates, currency, column layouts, and visibility settings.
- Product CRUD, compressed photo upload, categories, price, code, descriptions, availability, featured products, drag-and-drop and accessible up/down reorder controls.
- Brand defaults and per-catalogue branding.
- Live preview and a focused preview dialog.
- Multi-page downloadable PDF, generated in the browser with embedded Unicode fonts (including the rupee symbol).
- Account-backed private draft storage, separate published read-only snapshots, permanent links and downloadable PNG QR codes.
- Customer catalogue page: no login, product search, category filter, PDF, QR download, sharing, and product-specific WhatsApp enquiries.
- Owner checks, same-origin write checks, sign-in/upload rate limits, input validation, image type/size validation, optimistic revision checks, and isolated public media.
- Responsive frontend and automated API tests.

## Stack

| Layer | Technology |
| --- | --- |
| UI | React, Next.js App Router, TypeScript, CSS, Lucide icons |
| API | Next.js Route Handlers, Node.js runtime |
| Production database | MongoDB Atlas (official MongoDB Node driver) |
| Guest storage | IndexedDB in the browser |
| Local development | Persistent local JSON database; no MongoDB required |
| Authentication | scrypt password hashing, server-side session tokens, HttpOnly cookies |
| Image handling | Browser compression, individually stored media documents |
| Export | jsPDF, QRCode |
| Deployment | GitHub + Vercel |

## 1. Run on Windows

### Prerequisites
- Node.js 22 LTS or newer – https://nodejs.org/
- Git – https://git-scm.com/
- VS Code – https://code.visualstudio.com/

Extract the ZIP, open the **Catalog-Studio** project folder in VS Code and open the terminal (PowerShell). Ensure the folder contains `package.json`.

```powershell
node -v
npm -v
npm ci
npm run dev
```

Open http://localhost:3000 in the browser. The first run can take a little longer while Next.js compiles. If port 3000 is unavailable, Next.js may choose another port; use the URL printed in the terminal or run `npm run dev -- --port 3001`.

If PowerShell restricts npm.ps1, run `npm.cmd ci` and `npm.cmd run dev` in PowerShell or use the Command Prompt terminal; no global execution-policy change is required.

### Test it without MongoDB

1. Try the Beadaboo sample or create a catalogue.
2. Edit products, choose a template, upload a photo and export PDF as a guest.
3. Sign in / create an account using a test email and a unique test password.
4. Save the draft and click **Publish & share**. Publish the catalogue.
5. Open the generated share URL in another browser/incognito window. This works without signing in.
6. Edit the catalogue and click **Publish updates**. The same link remains valid.
7. Download the QR code. A localhost QR only works on the machine serving the site; use your deployed HTTPS URL for customers.

When there is no MONGODB_URI, the local server creates `.catalog-data/database.json`. It stores local accounts, sessions, catalogues and images between runs. The local file is ignored by Git and is designed for single-process development, not production.

Browser guest drafts are stored in IndexedDB on the current browser/device. Signing into an account allows you to save those drafts to the account. If a guest clears browser site data before saving to an account, their device drafts are lost.

Stop the server with Ctrl+C. Restart with `npm run dev`. To test the production build locally:

```powershell
npm run build
npm run start
```

## 2. Set up MongoDB Atlas for real business use

Use Atlas for permanent storage when deployed to Vercel. A personal/local MongoDB installation can also be used via a MongoDB URI while developing.

1. Sign in to https://cloud.mongodb.com/ and create a project and database cluster.
2. Create a database user with read/write permissions on the `catalog_studio` database. Use a unique strong password.
3. Configure Network Access. For secure production access, allowlist the authorized outbound IP addresses from your hosting environment. Vercel's static egress IP option is available on supported paid plans. See the links below. Do not expose your account credentials or database URI.
4. Choose Connect → Drivers, select the Node.js driver and copy the connection URI. Replace the password placeholder; URI-encode reserved characters in a password.
5. For local MongoDB testing, copy `.env.example` to `.env.local` in the project root:

```powershell
Copy-Item .env.example .env.local
```

Put your own URI in that file (never commit it):

```dotenv
MONGODB_URI=mongodb+srv://YOUR_DB_USER:YOUR_DB_PASSWORD@YOUR_CLUSTER_HOST/?retryWrites=true&w=majority
MONGODB_DB=catalog_studio
```

Restart the development server. Open http://localhost:3000/api/health to check which database mode is configured. Perform a new registration and save/publish to confirm actual database connectivity. Local test accounts/catalogues and deployed MongoDB accounts/catalogues are separate; they are not automatically migrated.

The app creates MongoDB collections and indexes automatically on first use: **users**, **sessions**, **catalogues**, **media**, **rate_limits**. No manual SQL or schema creation is needed.

- A catalogue can contain up to 120 products.
- Photos are compressed in the browser to a maximum 320 KB per uploaded image and stored separately from catalogue documents. Each upload is deliberately kept below serverless request limits.
- Draft data is only served to its owner. Published snapshots are read-only and can be opened by anyone holding a link. Publish only business information you want customers to see.
- Old, unreferenced image records are retained in MongoDB, so periodically review storage usage and back up your data.

MongoDB documentation:
- https://www.mongodb.com/docs/atlas/connect-to-database-deployment/
- https://www.mongodb.com/docs/atlas/driver-connection/

## 3. Upload to GitHub

Create an empty repository on https://github.com/new. Suggested name: **catalog-studio**. Do not add a README on GitHub when creating it because this project already has one.

In your VS Code terminal, inside Catalog-Studio:

```powershell
git init
git add .
git status
git commit -m "Build Catalog Studio full-stack catalogue platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/catalog-studio.git
git push -u origin main
```

Replace YOUR_USERNAME with your GitHub username. Check `git status` before committing: `.env.local`, `.catalog-data`, `node_modules`, and `.next` must not be staged. The .gitignore file excludes them automatically.

## 4. Deploy on Vercel

1. Visit https://vercel.com/ and sign in using GitHub.
2. Add New → Project, then import the **catalog-studio** repository.
3. Keep framework preset **Next.js** and project root at the folder containing package.json. The supplied `vercel.json` uses `npm ci` and `npm run build`. Select a supported Node.js runtime (22 or newer).
4. Under Environment Variables, add:
   - `MONGODB_URI` = the actual MongoDB Atlas connection string
   - `MONGODB_DB` = `catalog_studio`
   Add them to the relevant deployment environments. Never use a `NEXT_PUBLIC_` prefix for secrets.
5. Configure Atlas network access for the hosting environment, then deploy.
6. Open the deployment URL, create your actual business account, make a catalogue and test a public link using an incognito window. Verify PDF content, QR scanning from a separate device, and the WhatsApp link using your business number.

Vercel's filesystem is not used for production persistence. If Vercel lacks MONGODB_URI, the app will show a setup error for accounts; guest catalogue creation and PDF export will still work.

Choose your Vercel plan according to your use: Vercel restricts Hobby to personal/non-commercial projects. For live business/commercial use select a plan that permits it; check current pricing and terms. The project is designed for portable Next.js hosting, so you may also choose another Node.js host that allows commercial use.

Official deployment and network documentation:
- https://vercel.com/docs/git
- https://vercel.com/docs/frameworks/nextjs
- https://vercel.com/docs/networking/static-ips
- https://vercel.com/legal/terms

## 5. Update the website after making changes

```powershell
git add .
git commit -m "Update Catalog Studio"
git push
```

Vercel can build and deploy new commits automatically after connecting the repo. Verify production after each update.

## Project structure

```
Catalog-Studio/
├── app/
│   ├── api/[...path]/route.ts    # HTTP API entrypoint
│   ├── c/[id]/page.tsx           # Customer catalogue page
│   ├── page.tsx                  # Seller workspace
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── Studio.tsx               # Dashboard, auth, sharing, orchestration
│   ├── Editor.tsx               # Product, design, details panels
│   ├── CataloguePreview.tsx     # Shared catalogue rendering
│   ├── PublicCatalogue.tsx
│   └── UI.tsx
├── lib/
│   ├── model.ts                 # Shared data types and templates
│   ├── client.ts                # API, image compression, browser storage
│   ├── export-pdf.ts             # PDF export
│   └── server/
│       ├── api.ts                # API routing and validation
│       ├── auth.ts               # Authentication/session protection
│       ├── validation.ts
│       └── store.ts              # MongoDB/local persistence
├── public/
│   ├── images/                  # Illustrative product sample assets
│   └── fonts/                   # Licensed DejaVu PDF fonts
├── tests/api.test.ts
├── .env.example
├── package.json
├── package-lock.json
└── vercel.json
```

## API overview

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /api/health | Configured storage mode |
| POST | /api/auth/register | Create account |
| POST | /api/auth/login | Sign in |
| GET | /api/auth/me | Current user |
| POST | /api/auth/logout | Revoke session |
| PUT | /api/brand | Save account brand defaults |
| GET | /api/catalogues | List owned catalogues |
| GET, PUT, DELETE | /api/catalogues/:id | Read/save/delete owned draft |
| POST | /api/catalogues/:id/publish | Publish snapshot of saved draft |
| POST | /api/catalogues/:id/unpublish | Disable public link |
| GET | /api/public/:id | Read published snapshot |
| POST | /api/media | Authenticated compressed image upload |
| GET | /api/media/:id | Owner or public-published image |

## Architecture

```mermaid
flowchart TB
 A[Seller workspace / React] --> B[IndexedDB device drafts]
 A --> C[Next.js API]
 C --> D[Session and ownership checks]
 D --> E[(MongoDB Atlas)]
 E --> F[Private draft + published snapshot]
 F --> C
 G[Customer browser] --> H[Public catalogue read API]
 H --> E
 A --> I[PDF + QR generation]
 G --> J[PDF export / WhatsApp inquiry]
```

## Testing

```powershell
npm run typecheck
npm test
npm run build
```

API tests use an isolated temporary local database and verify account creation, login, duplicate emails, cookie properties, cross-origin mutation rejection, private image upload, ownership checks, version conflicts, publish/update/unpublish behavior, public visibility, deletion and logout.

The local development and production build are tested with the local storage adapter. Supply your own Atlas URI and run an end-to-end test against MongoDB before accepting real customers. The app does not yet include email verification, password reset, multi-factor authentication, order checkout/payment, automated backups, a moderation system, or production monitoring. For a public multi-business service, add these and a suitable privacy policy/terms, and arrange a security review before onboarding real users. Do not reuse your personal or email password. For Beadaboo, start with your own seller account and share published catalogue links.

## Portfolio summary

**Catalog Studio — Full-Stack Digital Catalogue Builder**

A multi-user web app for small businesses to create editable digital product catalogues with custom branding, product management and responsive public views. Built with Next.js, React, TypeScript and MongoDB, with secure cookie-based sessions, guest offline/device drafts, revision-aware private catalogue storage, separate published snapshots, PDF export and persistent shareable QR links.

Suggested GitHub repository description:
> A full-stack product catalogue studio with a live editor, six templates, PDF export, permanent QR links, MongoDB persistence, and an account-free customer experience.

## Asset attribution

Sample bracelet photographs are generated illustrations for the demo and should be replaced with genuine product photos. DejaVu fonts are redistributed with their license in `public/fonts/LICENSE-DejaVu.txt`. App icons use Lucide React (ISC license). npm dependencies retain their original licenses.
