# Deployment checklist

- [ ] Install Node.js 22 or newer and Git.
- [ ] Extract project and run `npm ci`, `npm run dev`.
- [ ] Try guest mode, create a test product, download PDF.
- [ ] Register/login locally and publish a test catalogue.
- [ ] Create Atlas cluster and scoped database user; configure appropriate IP access.
- [ ] Copy URI into local .env.local and verify sign-in, upload, publish and QR.
- [ ] Create GitHub repository; verify .env.local and .catalog-data are not in git status.
- [ ] Import repository on Vercel; set MONGODB_URI and MONGODB_DB as private environment variables.
- [ ] Choose hosting plan suitable for your business/commercial use.
- [ ] Deploy; open public link in incognito and scan QR from another device.
- [ ] Create your own business catalogue and replace sample photos and prices.
- [ ] Add email verification and account recovery, privacy/terms, storage backups and monitoring before operating a public multi-business service.
