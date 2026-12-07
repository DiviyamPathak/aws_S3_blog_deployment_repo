# Diviyam's Learning Blog

A lightweight static technical blog hosted on Amazon S3 and distributed through CloudFront.

## Adding a New Post

1. Add the Markdown file to the `posts/` directory (for example, `post10.md`).
2. Add an object to `posts/posts.json` with the filename, display title, and a short description:

   ```json
   {
     "file": "post10.md",
     "title": "A clear article title",
     "description": "One sentence describing what the reader will learn."
   }
   ```

3. Keep the metadata list in the order you want articles to appear on the home page.
4. Commit and push the change to `main`.

The archive reads this small metadata file only. Markdown content is downloaded when a reader opens an article, rather than downloading every post on the initial page load.

## Performance Notes

- The page uses system fonts and does not request Google Fonts.
- The Markdown renderer is loaded from a pinned CDN version only when an article is opened.
- Post files are fetched on demand and cached for the current page session.
- The site is static; no build step or server-side runtime is required.

## Deployment

This blog is hosted in an AWS S3 bucket.

1. Changes are made in this Git repository.
2. Pushing to `main` triggers the GitHub Actions workflow at `.github/workflows/deploy.yml`.
3. The workflow syncs the static site files to the configured S3 bucket.

The site is served through Amazon CloudFront:

https://d2q19wqrjjfgl.cloudfront.net/
