# 0028 — Voice input in the search box

31 Dec 2026. Status: in review.

## Decision

- The shared search box (`views/partials/home-b-search.ejs`, on homepage B and `/search`) gets a microphone button. `public/js/voice-search.js` adds it, and only where the browser has the Web Speech API. Elsewhere the box is as it was.
- Another form can use it with `data-voice-search` and the script. The styles are in `public/css/home-b.css`.
- Speech ends in the same Search button that a person clicks. Escape brings the old text back. Typing keeps what was typed. After either, late results are ignored.
- A second click stops listening and searches for what was heard. After three quiet seconds the script stops by itself, because Safari does not always notice the end.

## What is counted

`voice_started`, `voice_submitted` and `voice_error` with one of six fixed error words, never what was said. They go to the counter of the homepage test (0027), which counts only while that test is on and only visitors who have its cookie. They are not part of its main number. On the homepage they also go to Google Analytics. `/search` does not load that tag.

## Known limits

- The browser may send the sound to its maker (Google, Apple) to turn it into text. The Privacy Policy does not say this yet, and its list of what the homepage test counts does not name voice. Owner to decide.
- The microphone changes homepage B, so it has to be live before the test starts, or wait until it is over.
- Search handles whole sentences worse than keywords. Ranking was not changed here.

## Rollback

Revert the commit. There is no new table or setting.
