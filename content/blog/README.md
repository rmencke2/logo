# Blog Publishing Guide

Publish new content by adding a `.json` file in this folder.

## Required fields

- `slug` (URL-safe unique id, e.g. `from-cpto-to-ceo`)
- `title`
- `date` (`YYYY-MM-DD`)
- `excerpt` (1-2 sentence summary)
- `contentHtml` (article body as HTML)

## Optional fields

- `tags` (array of strings)
- `category` (string, e.g. `Leadership`, `AI`, `Growth`)
- `featured` (`true` or `false`; featured posts are highlighted first)
- `coverImage` (URL path for image)
- `coverImageAlt`
- `videoEmbedUrl` (YouTube/Vimeo embed URL)

## Go live

Commit the post on its own branch, then run this from your laptop:

```bash
npm run ship
```

It opens the pull request, waits for the checks, merges, copies the content to the server and checks that each new page loads. Nothing restarts. Removing a post works the same way.

If the post is already in `main`, `npm run content:publish` does only the last part. Add `-- --dry-run` to either command to see what would change.

For the cover, use PNG or JPG if the post will be a newsletter: Gmail does not show SVG images.

## Example URL structure

- Blog index: `/insights`
- Post page: `/insights/<slug>`

## Minimal template

```json
{
  "slug": "from-cpto-to-ceo",
  "title": "From CPTO to Defacto CEO",
  "date": "2026-04-10",
  "excerpt": "What changes when scope turns into full company accountability.",
  "category": "Leadership",
  "featured": false,
  "tags": ["Leadership", "CEO"],
  "contentHtml": "<p>Your content here.</p>"
}
```
