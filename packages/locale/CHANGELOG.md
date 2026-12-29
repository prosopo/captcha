# @prosopo/locale

## 3.14.9
### Patch Changes

- Updated dependencies [355efd3]
  - @prosopo/util@3.8.3

## 3.14.8
### Patch Changes

- Updated dependencies [256d73d]
- Updated dependencies [d313dc4]
  - @prosopo/util@3.8.2

## 3.14.7
### Patch Changes

- Updated dependencies [4f0039f]
  - @prosopo/util@3.8.1

## 3.14.6
### Patch Changes

- Updated dependencies [91be3de]
  - @prosopo/util@3.8.0

## 3.14.5
### Patch Changes

- Updated dependencies [05c784b]
  - @prosopo/util@3.7.2

## 3.14.4
### Patch Changes

- Updated dependencies [206235c]
  - @prosopo/util@3.7.1

## 3.14.3
### Patch Changes

- Updated dependencies [2732f63]
  - @prosopo/util@3.7.0

## 3.14.2
### Patch Changes

- Updated dependencies [a191c21]
  - @prosopo/util@3.6.1

## 3.14.1
### Patch Changes

- Updated dependencies [1ba238e]
  - @prosopo/util@3.6.0

## 3.14.0
### Minor Changes

- ec4ed10: A site's error-callback now gets an Error that also has `code` and `errorId`, so sites can branch on the code and log the id. `message` still works as before.

### Patch Changes

- 7c58be4: Finish the puzzle refresh and switch-to-image work.
  
  - A user who switched their puzzle to an image now keeps the image when they refresh it. Before, a plain refresh handed the puzzle straight back.
  - That image now has a puzzle-piece button to go back to the puzzle. It is only offered on an image the user chose themselves, and only while going back would not run into the three-refresh limit. Going back only drops the user's choice: if routing would serve an image anyway, they still get the image.
  - A refresh only extends a chain started by the same user, IP and site, so nobody can borrow someone else's refresh count or switch.
  - Sites pinned to puzzle now record refreshes too. The three-refresh switch to image applies to them only when the superadmin puzzle-to-image switch is on, since they chose puzzle on purpose.
  - Routing machines now receive `input.refresh` (`count` and `afterMs`) on a refresh, so rules can act on how often and how fast a user refreshes.
  - New widget string `WIDGET.SWITCH_TO_PUZZLE`, translated into every locale. The puzzle's switch button is now a shared `mountChallengeSwitchButton` with an image or puzzle icon.
- Updated dependencies [cdea91f]
  - @prosopo/util@3.5.0

## 3.13.2
### Patch Changes

- 1966fc1: Bump the npm-minor-and-patch group across 1 directory with 15 updates
- Updated dependencies [1966fc1]
- Updated dependencies [f13677e]
  - @prosopo/util@3.4.0

## 3.13.1
### Patch Changes

- 2086040: Each kind of build now writes to its own folder under dist: dist/esm (vite ESM), dist/cjs (vite CommonJS), dist/types (declarations), dist/tsc (plain tsc), dist/bundle and dist/bundle-webpack (bundles) and dist/native (the Rust addons). Turbo caches each folder separately, so building one variant no longer overwrites or invalidates another. Package exports point at the new folders; anything importing a file from dist by path has to add the variant folder.
  
  The Rust addons are no longer committed. They are built into dist/native, in debug for development and tests and fully optimised when NODE_ENV=production, so building them now needs a Rust toolchain.
  
  Code that found the repo root or its certificates by climbing a fixed number of folders up from its own file now starts from its package's folder instead (new `packageDir` in @prosopo/util/node). The fixed count stopped working once the build output moved one folder deeper.
- Updated dependencies [2086040]
  - @prosopo/util@3.3.17

## 3.13.0
### Minor Changes

- b460b0b: Add a British English (`en-GB`) catalogue. Browsers and sites asking for `en-GB` now get British spelling and words (unauthorised, data centre, number plate, petrol pump, airship) instead of falling back to US English.

## 3.12.1
### Patch Changes

- 49892fc: Hold express at 4 in `@prosopo/locale`, because the i18next middleware it uses
  has no express 5 typings.
  
  `i18next-http-middleware@3.9.9` types the handler returned by `handle()` against
  express 4. On express 5 that handler no longer matches the `app.use` it is passed
  to, so locale stops compiling with "Argument of type 'Handler' is not assignable
  to parameter of type 'PathParams'".
  
  This repo's own CI never saw it. The middleware's type definitions import
  `express-serve-static-core` by bare name while declaring it only as a
  devDependency, so pnpm gives the middleware no copy of its own and the import
  resolves to whichever version reached the hoisted directory. Here that is
  express 5 and everything passes. In a workspace that embeds this one alongside
  express 4 consumers, the express 4 types win the hoist instead, the handler comes
  back typed for express 4, and the build fails. That is how v3.8.36 shipped green
  and broke its consumer.
  
  Dependabot is set to ignore express 5 for now. Lift the pin and the ignore
  together once the middleware ships express 5 typings.

## 3.12.0
### Minor Changes

- d2148c8: Errors now carry a fixed code and a site instead of a translation key.
  
  Every error is a `ProsopoError` with a `code` from one list in
  `@prosopo/common` (`ERROR_CODES`) and an `errorSite` such as `PROV-12`, which
  names the one place it was thrown. Together they make the `errorId`, e.g.
  `SITE_KEY_INVALID:PROV-31`, which the widget shows after the message so a
  screenshot is enough to find the throw.
  
  What a client sees:
  
  - A public error (bad site key, blocked network, and so on) sends its code,
    English message, data and errorId.
  - Anything else sends only `BACKEND_ERROR:<site>` (or `FRONTEND_ERROR:<site>`
    from the widget) and a status. Internal details never leave the server.
  
  The provider no longer translates errors. The widget looks up
  `ERRORS.<CODE>` in its catalogue and falls back to the English message. The
  old error classes (`ProsopoApiError`, `ProsopoEnvError` and the rest), the
  `key`/`messageEn` fields and `localiseErrorMessage` are gone.
  
  Other changes in behaviour:
  
  - An error with no specific code is a hidden 500.
  - Errors no longer log themselves when they are created. The server logs each
    unhandled one once: 5xx as errors, 4xx at debug.
  - An invalid PoW signature is a 401 instead of a 500.
  - `stringifyBigInts` returns a copy instead of changing its input, so frozen
    error context can be logged.
  - The provider's last hand-written error replies now use the same error body.
    These were the missing-header 401s, the access-policy block, autoBan, the
    metrics 401/403 and the rate limiter. The rate limiter answers with a new
    public `RATE_LIMITED` (429) code.

### Patch Changes

- 46b97b7: Roll up the open Dependabot updates: express 5 (with `@types/express` 5), dotenv 18, undici 8, geolib 4, vitest 5, vite 8.1.6 everywhere, 17 minor and patch bumps (Babel, mongoose, i18next, ip-address, turbo and others), `@angular/router` in the Angular demo, and a GitHub Actions bump.
  
  The whole vitest family moves to 5.0.4, including `@vitest/coverage-v8`, because `@vitest/browser-playwright` 5 only works with vitest 5. The `@types/express-serve-static-core` override moves to 5.1.3 to match `@types/express` 5.
  
  `@prosopo/dotenv` now loads env files with `quiet: true`. Since dotenv 17, every load prints an "injected env" line to stderr unless told not to.
- Updated dependencies [46b97b7]
- Updated dependencies [d2148c8]
  - @prosopo/util@3.3.16

## 3.11.1
### Patch Changes

- b6e9459: The colon after the "Select all …" prompt is added by the widget again, rather than being part of each translation. Every language's `WIDGET.SELECT_ALL` no longer ends with a colon, and the widget renders it as `<prompt>: <target>`. A locale test now fails if a translation brings its own colon back.
  - @prosopo/util@3.3.15

## 3.11.0
### Minor Changes

- 03df637: `@prosopo/locale` now exports `createUntranslatedI18n()`: a complete i18n instance with no catalogues, where `t` gives back the default value or the key. The tests use it in place of hand-made fakes that were cast to the i18n type. Those casts let a fake miss a method the code calls (as happened with `exists`) and still compile; now a missing method is a type error.
  
  `handleErrors` now only asks for the request and response fields it actually uses, so its tests can pass plain objects. It is still an Express error handler.
  
  The `i18n` prop on the image, audio, PoW and puzzle widgets is now typed as optional. The widgets already started their own i18n when none was passed; the type said it was required, so the tests had to cast `undefined` to pass nothing. The frictionless widget still requires it, because it reads from it straight away.

### Patch Changes

- 49e9385: The audio captcha's text (play button, instructions, error messages and so on) is now translated into all 92 languages. Before this it showed in English everywhere. The catalogue test had a special exemption for these strings, so nothing flagged it. That exemption is gone: any string left in English now fails the test, unless it is on the short list of words that really are the same in that language (brand names, loanwords, "OK").
  
  Some Filipino animal and object names and two Filipino/Scots error messages were on that list without being real loanwords. They are now translated too.
  
  Every translation still needs checking by a native speaker.

## 3.10.1
### Patch Changes

- e841741: Browser apps that bundle `@prosopo/locale` (such as the portal) build again. The server catalogue lookup imported `existsSync` by name from `fs`, which browser bundlers replace with an empty module, so the build failed. It now reaches `fs` only when the server starts i18next.

## 3.10.0
### Minor Changes

- eb99b3d: Fill in the missing and wrong translations across all 32 widget languages and add a generic Chinese (`zh`) catalogue.
  
  - Image labels that had been machine-translated wrongly (for example Hungarian "camel" as "cow", Thai "rhinoceros" as "gibbon") or left as hyphenated keys ("hot-air-balloon") now read as proper words.
  - Turkish, Ukrainian, Malay, Indonesian, Javanese, Azerbaijani, Finnish, Romanian, Thai and Malayalam were largely rewritten. Corrupted Serbian characters were fixed.
  - The "Select all …" prompt now ends with its own colon in each language (" :" in French, "：" in Chinese and Japanese), so the widget no longer appends an English colon.
  - `Languages.chinese` is now `zh`. The existing `zh-CN` catalogue is still available as `Languages.chineseChina`.
  - A new `locales` CI check fails a PR whose catalogues have missing or extra keys, empty or untranslated values (audio captcha strings excepted), the wrong script, or broken characters.
- f3f7243: Add translations for 58 more languages, so the widget, image labels and error messages are translated for nearly every language Chrome and Firefox ship: Afrikaans, Albanian, Amharic, Aragonese, Armenian, Assamese, Asturian, Basque, Belarusian, Bengali, Bosnian, Bulgarian, Burmese, Catalan, Croatian, Danish, Esperanto, Estonian, Filipino, Frisian, Galician, Georgian, Gujarati, Hebrew, Icelandic, Interlingua, Irish, Kannada, Kazakh, Khmer, Kyrgyz, Lao, Latvian, Lithuanian, Macedonian, Marathi, Mongolian, Nepali, Norwegian Nynorsk, Occitan, Odia, Persian, Punjabi, Romansh, Scots, Scottish Gaelic, Sinhala, Slovak, Slovenian, Swahili, Tajik, Tamil, Telugu, Urdu, Uzbek, Welsh, Xhosa and Zulu. They were drafted without a native speaker and need review. Nynorsk (`nn`) now gets its own catalogue instead of Bokmål's, and the old codes `iw` (Hebrew) and `tl` (Filipino, as Firefox sends it) are matched.
- f8eddf7: Image challenges now send each label's key (`targetKey`) and English text (`targetEn`) beside the translated `target`, and say which `language` they were translated into. Error responses add `messageEn` when the widget has no text of its own for the error's key. All new fields are additive. New `englishText(key)` in `@prosopo/locale`.
- aec7857: Type-check translation keys on the server and every language file.
  
  - `req.t` and `req.i18n.t` only accept keys from the English catalogue, so a typo fails to compile.
  - New `TargetKey`, `targetKeys` and `isTargetKey` for image labels. An image label with no translation now shows the English label (and logs a warning) instead of the raw `TARGET.<label>` key.
  - Every language file must have the English file's keys, checked by `typecheck`.
  - `@prosopo/server` returns the key instead of `undefined` for its status text when i18next is not initialised.
  - Removed the last `@ts-ignore` in `@prosopo/locale`.
- 6b11b15: The widget now tells the provider which language to use, so the challenge text comes back in the user's language.
  
  - The widget sends its language in a `Prosopo-Lang` header on every provider request. It uses the site's `data-language` if set, otherwise the browser's languages. The browser's own `Accept-Language` is left untouched, so bot detection still sees the real value.
  - `data-language` may list several codes (`"xx, tr"`). The first one we support wins. If none are supported, the widget uses the browser's language instead of English.
  - The provider picks `?lng=`, then `Prosopo-Lang`, then `Accept-Language`, then English.
  - A variant uses its parent's catalogue (`zh-SG` → `zh`, `pt-PT` → `pt`). Traditional Chinese (`zh-TW`, `zh-HK`, `zh-Hant`) skips the Simplified `zh` catalogue and moves on to the reader's next language. `nb`/`nn` map to `no`, `in` to `id` and `jw` to `jv`.
  - The widget no longer reads or writes an `i18next` cookie or local storage key on the host site.
  - `ApiClient`/`ProviderApi` take optional default headers as a 4th constructor argument.
- f8eddf7: Split each language's catalogue into `widget.json`, `target.json` and `translation.json`. The widget bundles English and downloads only the active language's `widget.json`. The provider loads all three. Server i18n now finishes loading every file before it reports ready. Removed two broken, unused scripts (`findUnused`, `testImport`) and the dependencies only they used.

### Patch Changes

- cbb6a10: Add `BROWSER_UI_LANGUAGES`, the list of every language Chrome and Firefox ship their interface in, with each one's layout direction. A test checks each direction against `getLanguageDirection`, so a browser language the right-to-left lists miss fails CI.
- 4961a7e: Fix server translations when `@prosopo/locale` is loaded with `require`. The CommonJS build looked for its catalogues in `dist/cjs/locales`, which does not exist, so every string came back as its key. It now finds them in `dist/locales`.
- b351896: Document why the widget keeps its own small translation look-up instead of i18next: measured again, i18next core is 14.1 KB gzipped against 1.8 KB, on a render path of about 21 KB, for plural and context features the widget does not use.
- 0bd0230: The widget bundle no longer contains the English image labels and server error strings. `ProsopoError` used to check message keys against every English catalogue, which pulled all of them into the widget. It now asks the i18n instance it was given (`exists`). The server-only key helpers (`isTranslationKey`, `isTargetKey`, `englishText`) moved to their own module.
- 1634139: `getLanguageDirection` now knows every right-to-left language and script in CLDR 48, not just ten languages, including ones we have no translation for yet (Hebrew, Persian, Urdu, Pashto, Kurdish and so on). It also reads script subtags (`pa-Arab` is right to left, `az-Latn` left to right), regions whose usual script is Arabic (`pa-PK`, `uz-AF`), and old codes such as `iw` for Hebrew. Where the browser has `Intl.Locale` text info, a language it says is right to left is laid out that way too, so languages added to CLDR later work without a code change. The language e2e test now also checks that an Arabic widget, chosen by the browser or by `data-language`, is laid out right to left.

## 3.9.1
### Patch Changes

- Updated dependencies [1f36456]
  - @prosopo/util@3.3.15

## 3.9.0
### Minor Changes

- 4570692: Let a user swap the puzzle captcha for an image challenge, on sites where Prosopo has switched it on.
  
  Sites get a new staff-only setting, `widgetFeatureFlags.puzzleImageSwitch`. It is off by default and has no stored default. When it is on and the site allows image challenges, the puzzle response says `imageSwitchAvailable: true`. The puzzle then shows a small grid icon next to its title, with a "Switch to an image challenge" tooltip on hover or keyboard focus. After two wrong answers or refreshes in a row, the icon fills with the primary colour and its tooltip shows without a hover, because a touch screen has no hover. The tooltip goes away once the user starts moving the piece.
  
  Pressing it re-mints the session the same way refresh does, with `switchToImage: true`. The provider only honours that when the request is a refresh of a puzzle session on the same site and the switch is on. The new session is then an image challenge with reason `PUZZLE_USER_SWITCH`. Like the refresh limit, it only ever moves from puzzle to image, so a client that fakes the request can only make its own challenge harder.
  
  Also fixes a wrong puzzle answer restarting the whole widget. The user was sent back to the checkbox instead of getting a new puzzle with "Not quite — try again", and a wasted `/frictionless` request went out. The puzzle now retries in place.

## 3.8.0
### Minor Changes

- b299a91: An audio challenge, offered only as an accessibility alternative, like reCAPTCHA's audio option. The user hears a short sequence of spoken digits and types them in.
  
  It is off by default and needs two switches. Prosopo has to turn on the `captchaTypeFeatureFlags.audio` feature flag for the site, which the site owner cannot do, and the site owner has to set `audioAccessibilityEnabled`. When both are on, image, puzzle and icon-order challenges show a "Use audio instead" button. Pressing it swaps the visual challenge for the audio one. After a wrong answer the user stays on audio and gets a fresh clip.
  
  Audio is never a captcha type that can be selected or routed to. A site's `captchaType`, traffic-filter categories, Restrict rules and the site-key CLI all reject it, and routing, PoW escalation and the severity tiers leave it out. The provider only serves audio against the visual session the user was already given, and only on a site with both switches on; any other audio request is refused before the session is used up, and a request without a session is always refused.
  
  The spoken digits are synthesised by `@prosopo/audio-assets`, so there is no recorded set of clips to collect. The answer never leaves the provider, and a challenge can be submitted and verified only once, even under concurrent requests. `@prosopo/procaptcha-audio` is the widget. It and the "Use audio instead" button are built on the shared widget code in `@prosopo/procaptcha-common`, and the provider side is built on the shared interactive-captcha code that puzzle and icon-order use.
  
  The demo playground has audio pages, and there is an end-to-end test for it.

### Patch Changes

- e13d7a8: New captcha type: `iconOrder`. The user is shown a frame of icons and a legend, and clicks the legend's icons in the order given.
  
  Icon-order is off by default. Only Prosopo can switch it on for a site, with the `captchaTypeFeatureFlags.iconOrder` feature flag; the site owner cannot. A site without the flag is never served icon-order by any route, and the challenge endpoint refuses it. Once the flag is on, the owner can still keep icon-order out of the frictionless flow with `frictionlessTypes.iconOrder`, the same way as image and puzzle.
  
  The answer never leaves the provider. Icon positions are stored on the challenge record, and the widget receives only the rendered frame and legend. Grading checks order as well as position, and each icon's hit radius scales with its size. Verifying a token is single-use under concurrent requests.
  
  `@prosopo/icon-order-assets` draws the imagery, and `@prosopo/procaptcha-icon-order` is the widget. Its text is translated into every supported language.
  
  Puzzle and icon-order now share their server code: challenge and solution handlers, the verify route, the submit and verify pipeline, and the database record methods. The widget code they have in common moves into `@prosopo/procaptcha-common`: the lazy mount wrapper, manager expiry and dispose, spent-session handling, behavioural data encryption and trusted click coordinates. Puzzle's behaviour is unchanged.
  
  The demo playground has icon-order pages, and there is an end-to-end test for it.

## 3.7.0
### Minor Changes

- dcb691b: Add a refresh control to the puzzle captcha.
  
  A user who can't solve the puzzle they were given can now ask for a different one, from a button in the puzzle's header. The replacement comes through a new frictionless session, like a wrong answer already does.
  
  The widget tells the provider which session was refreshed (`refreshOf`). The provider then records `refreshOf`, `refreshCount` and `refreshedAfterMs` on the new session, so refresh behaviour can be scored later. After three refreshes in a row it serves an image challenge instead, with reason `PUZZLE_REFRESH_LIMIT`. It only does this if the site has image enabled. The switch only goes from puzzle to image, so a client that lies about its refreshes can only make its own challenge harder. A client that leaves the field out gets a normal session, the same as reloading the page.
  
  The image widget's reload button now reports itself as a refresh too. That way a user who was moved onto image isn't sent back to the puzzle by their next reload.

### Patch Changes

- Updated dependencies [a17e8eb]
  - @prosopo/util@3.3.14

## 3.6.2
### Patch Changes

- 8ed0eb8: Every error key the code throws now has a translation. Twelve keys were missing from the catalogue, so users and logs saw the raw key: ten thrown keys plus the `CAPTCHA.INVALID_TIMESTAMP` and `CAPTCHA.DECISION_MACHINE_DENIED` result reasons. They are added to all 32 locales. The database import error threw `DATABASE.DATABASE_IMPORT_ERROR`, a typo for the existing `DATABASE.DATABASE_IMPORT_FAILED`. A new test fails if an error is thrown with a key that is not in the catalogue.
- 06784d0: Translation keys are now a typed union built from the English catalogue, so calling the translator with a key that does not exist fails to compile. Error classes only pass a message to the translator when it is a real catalogue key, and free-text messages are shown as they are.
- 4461043: Widget accessibility fixes.
  
  - Screen readers now announce the checkbox's error message, through a polite live region that exists from the moment the widget mounts.
  - The authenticated ("Verified agent" / "Trusted request") badge now follows `theme: "dark"` and the widget's language.
  - The badge no longer carries a fixed `aria-label`, which hid its visible text and said "Verified agent" even for a trusted request.
- 92edebd: The widget's loading spinner and the reload icon no longer announce hard-coded English. The spinner is a progress indicator labelled from the new `WIDGET.LOADING` string (in all 32 languages) once translations are loaded, and the reload icon's tooltip uses the same translated label as the button.
- 54a07f3: Provider errors shown in the widget now use the widget's configured language. The provider translates errors into the browser's language, so a German widget in an English browser showed English errors. The widget now translates the error key itself and keeps the provider's text only for errors its catalogue does not know.
- b75e9b7: Fix the error FAQ link and translate two widget strings.
  
  - The error FAQ link no longer ends in `//` when `PROSOPO_DOCS_URL` is set, and a trailing slash on that variable no longer breaks it.
  - The "Cannot load CAPTCHA" fallback message now shows in the widget's language.
  - The image challenge's reload button now has a translated accessible name instead of always being "Reload".
  - Adds `WIDGET.CANNOT_LOAD` and `WIDGET.RELOAD` to every locale.
- 6d5b7f5: The widget now lays itself out right to left when its language is written right to left (Arabic today). The bundle sets `dir` on the widget from its language, and the checkbox, spinner and logo use start/end spacing so they mirror. The widget still ignores the page's own direction, so an English widget on an Arabic page stays left to right. `@prosopo/locale` gains `getLanguageDirection` for this.
- Updated dependencies [de6bb08]
- Updated dependencies [8d7ba8c]
- Updated dependencies [995e954]
  - @prosopo/util@3.3.13

## 3.6.1
### Patch Changes

- 294b480: Hindi text is readable again. A bulk edit in July 2025 had stripped every vowel sign from 410 of the 444 Hindi strings, so the widget said "म मनषय ह" instead of "मैं मनुष्य हूँ". The originals are restored, and the 14 strings added since then are translated properly. The Finnish, Hindi and Dutch "can't find keyring pair" messages had also translated their `{{address}}` placeholder, so the address was never filled in; that is fixed too. New tests check that every locale keeps all of the English placeholders, and that Hindi strings keep their vowel signs.
- Updated dependencies [0d29dde]
  - @prosopo/util@3.3.12

## 3.6.0
### Minor Changes

- a9141c3: Stop shipping i18next to the browser. Saves about 22KB gzipped off the widget.
  
  The widget was pulling in i18next and four of its plugins — a language detector, an HTTP backend, a chained backend and a resources-to-backend adapter, which between them also dragged in the `cross-fetch` polyfill — to look up 444 short strings with no plurals, no nesting and two interpolated values. That machinery is about 23KB gzipped; the replacement is 1.25KB.
  
  `i18nFrontend.ts` now does the job directly: pick a language, fetch the matching `locales/<lang>/translation.json` next to the bundle, and look keys up in it. Behaviour is unchanged in the ways a visitor can see:
  
  - language is chosen from the widget's own setting first, then a cookie, then localStorage, then the browser — the same order as before, and the choice is still remembered in both cookie and localStorage
  - a regional tag like `de-AT` still resolves to `de`
  - English is still fetched alongside the chosen language, so a key a translation is missing still renders English rather than its key
  - `{{name}}` placeholders are still filled in, including in a caller's `defaultValue`
  - if the catalogue cannot be fetched the widget still renders, in English, rather than waiting
  
  i18next stays for the server, where `i18next-http-middleware` needs the real instance to read the `Accept-Language` header. `Ti18n` is now a small interface describing the handful of methods this repository actually calls, which both implementations satisfy, so `@prosopo/common` no longer needs i18next for a type either.
  
  Covered by 189 tests in `@prosopo/locale`, and the built bundle was checked in a real browser: French picked up from the browser, a switch to German, interpolation, and both fallbacks.
- a9141c3: Stop loading zod before the widget can draw itself. Takes another 13KB gzipped off the critical path.
  
  zod is 14KB gzipped and it was being downloaded and parsed before the checkbox appeared, because six small things on the startup path happened to use it:
  
  - two lists of strings in `@prosopo/logger` (log levels, output format)
  - two lists of strings in `@prosopo/locale` (language codes, translation keys)
  - two lists of two strings in `@prosopo/types` (start mode, challenge placement)
  - one four-field object in `@prosopo/load-balancer` (a provider entry)
  - an `instanceof ZodError` check in `@prosopo/common`
  - `INPUT_LIMITS`, a plain table of numbers, that happened to live in the same file as zod-based string builders
  
  None of these need a validation library. They are now plain TypeScript: a list, a type, and where input is untrusted, a one-line guard. `INPUT_LIMITS` moved to its own file so reading it no longer drags the builders along.
  
  zod has not gone anywhere — the real request and response schemas in `@prosopo/types` still use it, and still validate exactly as before. It now arrives with the code that needs it, after the widget is on screen, rather than in front of it.
  
  Two API changes for anyone importing these directly:
  
  - `LanguageSchema`, `TranslationKeysSchema`, `StartModeSchema` and `Placement` are no longer exported as zod schemas. Use `isLanguage()`, `isStartMode()`, `isPlacement()` to check a value, and `LanguageCodes`, `translationKeys`, `StartModes`, `Placements` for the lists.
  - `isZodError()` now recognises a zod error by its name rather than `instanceof`. That is strictly more tolerant: the name still matches when an error crosses a realm boundary or comes from a second copy of zod, which `instanceof` misses — it was already the fallback arm of the same check.
  
  Two behaviour notes: a malformed entry in the fetched provider list now throws a plain `Error` naming the entry, where it used to throw an untranslated zod error; and the language codes accepted are unchanged.
  
  Covered by the existing suites for every package touched (types, types-database, locale, logger, common, load-balancer, all five procaptcha packages, api, cli, api-express-router, server, and the provider's 1322 unit tests), all passing. The built bundle was also loaded in a real browser: the widget renders from the first eight chunks, zod arrives in the second wave, and the provider's error came back translated into German.

### Patch Changes

- Updated dependencies [a9141c3]
  - @prosopo/util@3.3.11

## 3.5.0
### Minor Changes

- 59c02da: Replace React with vanilla TS/DOM in the widget.
  
  The widget packages no longer depend on react, react-dom, @emotion or
  react-i18next: every component is now a `mount*` function returning a handle
  with `update`/`destroy`. `useTranslation` is replaced by `createTranslator`,
  which exposes i18next's `t` plus the events that used to trigger a re-render.
  The rendered markup, styling and behaviour are unchanged — only the
  implementation is.
  
  Everything the widget has gained since this rewrite started is carried over,
  so nothing is lost by dropping React: the shared challenge surface (popup and
  float placement, escape/outside-click dismissal and the dialog focus trap),
  the image-tile and puzzle-piece keyboard paths, the checkbox's focus handover
  across the loading swap, the server-rendered puzzle imagery, `startMode:
  "manual"` with `window.procaptcha.start()`, `data-bind` / targeted
  `execute(widgetId)`, the Web Bot Auth "authenticated" badge, the client
  session id, and the bounded session re-mint and reload handling in the
  frictionless wrapper.

## 3.4.4
### Patch Changes

- a22069d: Let a Block access rule name the reason it fired, so the 403 says why instead of "Forbidden"

## 3.4.3
### Patch Changes

- f4e4a83: chore(deps): roll up the open dependabot bumps (react 19.3, mongoose 9.10, @polkadot/util 14, redis 6, cron-parser 5, react-i18next 17 with i18next 26, @scure/base 2, cypress 16, rollup/babel plugin majors, vitest 4.1.11, angular 20.3.28, js-yaml)
- d710b7f: Give the `useTranslation` hook a proper return type instead of `any`. Nothing changes at runtime.

## 3.4.2
### Patch Changes

- 864ddde: Make the challenges usable with a keyboard and a screen reader.
  
  The puzzle could only be solved by dragging with a mouse or a finger. The piece
  was a plain `div`, so it could not be tabbed to, had no name or role, and a
  screen reader announced nothing at all — a user on assistive tech could tick "I
  am human", get a silent overlay, and have no way forward. The image captcha had
  the same problem in its tiles.
  
  What changed:
  
  - The puzzle piece can now be focused and moved with the arrow keys (hold shift
    for smaller steps, Home to start over, Enter or Space to submit). It has a
    name, a role, and a visible focus ring.
  - The puzzle announces its state as you go: where the piece is, as a percentage
    across and down the board; that an answer is being checked; and that a failed
    go has been replaced by a fresh puzzle.
  - The image captcha tiles are now buttons rather than clickable `div`s, so they
    can be tabbed to and activated with Enter or Space, and they report whether
    they are selected instead of only looking selected.
  - Both challenges now open as a proper dialog: it takes focus when it opens,
    keeps Tab inside itself, and gives focus back to the checkbox on close.
  - The spinner that replaces the checkbox while a check runs used to drop focus
    to the top of the page without saying why. It now takes focus in the
    checkbox's place, names itself, and hands focus back when the check finishes.
    This affects the pow, image and puzzle flows.
  - The puzzle's on-screen text was hardcoded English. It now goes through the
    locale package, and the new strings are translated into all 32 locales.
  
  A visual puzzle still cannot be solved by someone who cannot see it — the widget
  is never told where the target is, so there is nothing it could describe. Sites
  that need a challenge a blind user can complete should use the pow captcha type,
  which needs no interaction beyond the checkbox.

## 3.4.1
### Patch Changes

- 89dd38a: chore(deps): batch the outstanding dependabot bumps into one upgrade
  
  Rolls up dependabot PRs #3112, #3127-#3134 and #3159. Majors: `mongoose`
  8 -> 9, `bson` 6 -> 7, `@noble/curves` 1 -> 2, `@polkadot/util-crypto`
  13 -> 14, `@typegoose/auto-increment` 4 -> 5, `@babel/preset-env` 7 -> 8,
  `@types/jsdom` 21 -> 30, `@types/bcrypt` 5 -> 6, `@actions/github` 6 -> 9,
  `testcontainers` 11 -> 12. The rest are minor/patch.
  
  Code changes the majors forced:
  - `@noble/curves` v2 requires `.js` specifiers and renamed the point API,
    so `secp256k1.ProjectivePoint.fromHex(...).toRawBytes()` becomes
    `secp256k1.Point.fromBytes(...).toBytes()`, `RistrettoPoint` becomes
    `ristretto255.Point`, and `abstract/utils` moves to `utils.js`.
  - mongoose 9 drops `RootFilterQuery` (now `QueryFilter`), no longer sets
    `background: true` on schema indexes by default, and no longer declares
    `id` on `Document`, which un-hid a mismatch between
    `updateDappUserCommitment`'s `Hash` parameter and the `string` `id` it
    filters on.
  - mongoose 9 rejects an aggregation-pipeline update (an array) unless the
    call passes `updatePipeline: true`, so the six pipeline writes in
    `ProviderDatabase` now opt in explicitly.
  - mongoose 9's `castUpdate` throws on a `$setOnInsert` key inside `$set`.
    `storeUserImageCaptchaSolution` passed its record straight in as the
    update, and mongoose's `moveImmutableProperties` mutates that object on
    an upsert -- adding the very `$setOnInsert` key the record then carried
    into `CentralDbStreamer.streamImageRecord`. Image records stopped
    reaching the central DB (the streamer is fire-and-forget, so it only
    logged) and signup verification returned 500. The update is now an
    explicit `$set` over a shallow copy.
  - `@prosopo/database` moves from mongodb 6.20 to 7.5 to match the driver
    mongoose 9 pulls, so bson 7 is the only copy resolvable in the package.
  - `vitest`/`@vitest/coverage-v8` go to 4.1.11 alongside dependabot's
    `@vitest/spy` bump; leaving them at 4.1.10 installed a second copy of
    `@vitest/spy` and broke type inference in the provider test utils.

## 3.4.0
### Minor Changes

- 4b1cb19: Correlate a site-supplied session id across render and verify.
  
  A site can now hand the widget its own session identifier — Protect's JTI, or any per-user session id it already holds — and have the provider confirm at verify time that the token was earned in that same session. Render it with `data-sessionid="..."` or `renderOptions.sessionId`, resolved the same way `mode` and `language` already are, so implicit, explicit and invisible-button renders all pick it up. Pass the same value as the new trailing `clientSessionId` argument to `ProsopoServer.isVerified`.
  
  The widget attaches it to the solution as `clientMetaData.clientSessionId`. It is persisted on the captcha record (PoW, puzzle and image alike) and mirrored to a new top-level `clientMetaData` key on the session record — an object rather than a flat field, because more render-time metadata is expected to land there. It survives the PoW→image/puzzle escalation handoff, since the escalated widget is mounted with the same config.
  
  At verify, when the value is supplied and the solve does not carry exactly that value — including carrying none at all, which is what a token minted outside the site's session looks like — the token is disapproved with the new `ResultReason.CLIENT_SESSION_MISMATCH` (`API.CLIENT_SESSION_MISMATCH`, translated in all 31 locales), recorded on both the captcha record and the session.
  
  Omitting the id preserves existing behaviour, so this is opt-in and backward compatible. The verify request field is `clientSessionId` rather than `sessionId` because `VerificationResponse.sessionId` already means the provider's own frictionless session; same-named request and response fields meaning different things would be a trap for integrators.

## 3.3.1
### Patch Changes

- 68a9b41: chore(deps): bump the npm-minor-and-patch group across 1 directory with 36 updates

## 3.3.0
### Minor Changes

- 9091a78: test(locale): unit + type tests, fix empty translation-key schema and i18n load hangs
  
  - `getLeafFieldPath` never emitted a path, because a string leaf returned `[]`
    and the parent mapped over that empty list. `TranslationKeysSchema` was
    therefore an empty `z.enum`, and mongoose registers its enum validator even
    for an empty list — so every non-null `result.reason` failed validation on the
    three solution schemas in `@prosopo/types-database`.
  - `loadI18next` wrapped its dynamic imports in a synchronous `try/catch`, which
    cannot see a rejected import or a rejected `changeLanguage`. Those paths left
    the returned promise pending forever instead of rejecting.
  - `initializeI18n` only registered its `loaded` listener on the initialisation
    path, so a caller arriving after i18next was already up (or on the client, for
    the backend module) waited on an event that would never fire.
  - `loadI18next` now bounds itself with `I18N_LOAD_TIMEOUT_MS` (10s). Resolution
    is event-driven, so a backend that never answers left the promise pending for
    the lifetime of the process. On timeout it resolves with the degraded instance
    — i18next renders the key itself for a missing resource, and neither caller
    handles a rejection — or rejects if no instance was ever created.
  - The `process.env` read in `i18SharedOptions` goes through a `getProcess()`
    seam so the browser-runtime path is testable.

## 3.2.9
### Patch Changes

- bcef918: Adds a per-email submission-count rate limit on the verify pipeline. Site operators can now cap how many server-checked captcha submissions any one normalised email (Gmail dot / `+tag` tricks collapsed across providers) may back before further submissions from that address are rejected with `API.SPAM_EMAIL_COUNT_EXCEEDED`.
  
  - New `spamFilter.emailRules.maxEmailSubmissionCount` (int, min 1, optional) on `ClientSettingsSchema`.
  - New `metadata.emailNormalised` field on all three captcha records (image / PoW / puzzle) — written alongside `metadata.email` whenever `storeMetadata` is on. Backed by a partial index (`spamEmailCount_partial`) on each collection.
  - New DB method `countCommitmentsByNormalisedEmail(dappAccount, emailNormalised)` sums the three per-collection counts so limits span captcha types.
  - Puzzle verify gains a `spamFilter` parameter to bring it to parity with img/pow for the count check.
  - English + all 31 non-English locales gain the `API.SPAM_EMAIL_COUNT_EXCEEDED` translation.
  - Fixes silent-drift bug: `UserSettingsSchema.spamFilter.emailRules` was missing `maxEmailSubmissionCount` on the mongoose side, which strict mode would have dropped on `$set`.

## 3.2.8
### Patch Changes

- 0e1171c: chore(deps): combined dependabot bumps (lodash, webpack-dev-server, sharp, i18next-http-middleware, actions/setup-node and transitive security updates)
- e14fce6: chore(deps): bump vite to 6.4.3 and mongoose to 8.24.1, and adjust types for the mongoose 8.24 Document/ObjectId changes

## 3.2.7
### Patch Changes

- b500d56: fix(widget): enforce single language across widget, kill browser/config race
  
  `WidgetFactory.getCaptchaRenderer()` booted the i18n singleton with the
  browser-detected language before the site-owner `renderOptions.language` /
  `data-language` had been resolved, and each widget then called
  `i18n.changeLanguage(config.language)` from a post-mount effect. Any child
  component that read `useTranslation()` between first render and the async
  `changeLanguage` resolution rendered in the browser language, then re-rendered
  in the site-owner language — the multi-language flash customers reported.
  
  Resolve the site-owner language in `WidgetFactory.createWidget()` before the
  lazy renderer load and thread it into `loadI18next(false, lng)`, so the
  singleton boots (or reconciles via `changeLanguage` + await) with the correct
  language before React mounts. Site-owner language wins; falls back to browser
  detection only when no `language` / `data-language` is set.

## 3.2.6
### Patch Changes

- f9e8c94: chore(deps): bump i18next-fs-backend from 2.6.0 to 2.6.6

## 3.2.5
### Patch Changes

- edcd450: Validate salt-encoded coords in PoW and puzzle verification and add a `CAPTCHA_INVALID_SALT` result reason. Invalid input now produces a disapproval rather than a partial write.

## 3.2.4
### Patch Changes

- 5786629: fix(provider): persist DISALLOWED_WEBVIEW outcome and broaden detection in image captcha verify
  
  The webview check in `verifyImageCaptchaSolution` did an early return that
  left the commitment stuck at `Approved` in the database and never marked
  the session as `serverChecked` / `disapproved`, even though the API
  correctly returned `verified: false`. This made the DB state misleading
  and broke any downstream consumer reading commitment status directly.
  
  The check also only fired when `scoreComponents.webView > 0`, which is
  only set when the frictionless flow took the webview branch. Webview
  users who reached the image captcha via another branch (UA mismatch,
  context-aware failure, timestamp, bot score) had `session.webView: true`
  but no `scoreComponents.webView`, so the verify-time block missed them.
  
  - Convert the early return to the same `failStatus` /
    `commitmentUpdates.result` pattern used by every other check in the
    function, so the commitment and session are properly persisted as
    disapproved with reason `DISALLOWED_WEBVIEW`.
  - Trigger on `session.webView === true` OR `scoreComponents.webView > 0`.
  - Add `ResultReason.DISALLOWED_WEBVIEW` and the English locale entry.
  - Add unit tests for score-based detection, boolean-only detection, and
    the `disallowWebView=false` passthrough.
  
  Closes #3396.

## 3.2.3
### Patch Changes

- 53bfd45: Detect when the widget is served over plain HTTP (an insecure browser context)
  and show a clear "Procaptcha requires a secure (HTTPS) connection" message
  instead of failing later with a cryptic `Provider Selection Failed` error.
  Procaptcha depends on secure-context-only browser APIs (e.g. SubtleCrypto), so
  the frictionless widget now short-circuits before the provider-selection retry
  loop when `window.isSecureContext` is false. Adds the `WIDGET.INSECURE_CONTEXT`
  translation key across all locales and an `isSecureBrowserContext` helper.

## 3.2.2
### Patch Changes

- 4aae4e6: Guard the `process.env` reads in `i18nSharedOptions` and `version` so both
  packages are loadable in a plain browser runtime (e.g. Vite dev/preview
  servers) where `process` is undefined. Without the guard, any consumer that
  side-effectfully imports `@prosopo/types` — which transitively reaches
  `@prosopo/locale` via `LanguageSchema` — would crash the page with
  `ReferenceError: process is not defined`.

## 3.2.1
### Patch Changes

- b94890c: Translations

## 3.2.0
### Minor Changes

- 42650db: Add better spam rules and move ipinfo service to local instead of external

### Patch Changes

- fc514dd: ability to block different types of traffic

## 3.1.29
### Patch Changes

- adb89a6: Disposable email checking

## 3.1.28
### Patch Changes

- 0a38892: feat/cross-os-testing
- a8faa9a: bump license year
- fe9fe22: adding api returns
- 3acc333: Release 3.3.0

## 3.1.27
### Patch Changes

- e01227b: add turbo

## 3.1.26
### Patch Changes

- 7d5eb3f: bump

## 3.1.25
### Patch Changes

- 93d92a7: little bump for publish all

## 3.1.24
### Patch Changes

- 8ee8434: bump node engines to 24 and npm version to 11
- cfee479: make @prosopo/config a dev dep

## 3.1.23
### Patch Changes

- e926831: mega mini bump for all to trigger publish all
- Updated dependencies [e926831]
  - @prosopo/config@3.1.23

## 3.1.22
### Patch Changes

- 8ce9205: Change engine requirements
- b6e98b2: Run npm audit
- Updated dependencies [8ce9205]
- Updated dependencies [df79c03]
- Updated dependencies [b6e98b2]
  - @prosopo/config@3.1.22

## 3.1.21
### Patch Changes

- Updated dependencies [b8185a4]
  - @prosopo/config@3.1.21

## 3.1.20
### Patch Changes

- Updated dependencies [1e3a838]
  - @prosopo/config@3.1.20

## 3.1.19
### Patch Changes

- 5659b24: Release 3.4.4
- Updated dependencies [5659b24]
  - @prosopo/config@3.1.19

## 3.1.18
### Patch Changes

- 50c4120: Release 3.4.3
- Updated dependencies [50c4120]
  - @prosopo/config@3.1.18

## 3.1.17
### Patch Changes

- 618703f: Release 3.4.2
- Updated dependencies [618703f]
  - @prosopo/config@3.1.17

## 3.1.16
### Patch Changes

- 11303d9: Release 3.4.0
- 18cb28b: Release 3.4.1
- Updated dependencies [11303d9]
- Updated dependencies [18cb28b]
  - @prosopo/config@3.1.16

## 3.1.15
### Patch Changes

- f3f7aec: Release 3.4.0
- Updated dependencies [f3f7aec]
  - @prosopo/config@3.1.15

## 3.1.14
### Patch Changes

- Release 3.3.1
- 0824221: Release 3.2.4
- Updated dependencies
- Updated dependencies [0824221]
  - @prosopo/config@3.1.14

## 3.1.13
### Patch Changes

- 008d112: Release 3.3.0
- Updated dependencies [008d112]
  - @prosopo/config@3.1.13

## 3.1.12
### Patch Changes

- 0824221: Release 3.2.4
- Updated dependencies [0824221]
  - @prosopo/config@3.1.12

## 3.1.11
### Patch Changes

- 0d1a33e: Adding ipcomparison service with user features
- 1a23649: Release 3.2.3
- Updated dependencies [1a23649]
  - @prosopo/config@3.1.11

## 3.1.10
### Patch Changes

- 657a827: Release 3.2.2
- Updated dependencies [657a827]
  - @prosopo/config@3.1.10

## 3.1.9
### Patch Changes

- 4440947: fix type-only tsc compilation
- 7bdaca6: Release 3.2.1
- Updated dependencies [4440947]
- Updated dependencies [7bdaca6]
- Updated dependencies [809b984]
- Updated dependencies [809b984]
  - @prosopo/config@3.1.9

## 3.1.8
### Patch Changes

- 6fe8570: Release 3.2.0
- Updated dependencies [6fe8570]
  - @prosopo/config@3.1.8

## 3.1.7
### Patch Changes

- f304be9: Release 3.1.13
- Updated dependencies [f304be9]
  - @prosopo/config@3.1.7

## 3.1.6
### Patch Changes

- Updated dependencies [9eed772]
  - @prosopo/config@3.1.6

## 3.1.5
### Patch Changes

- d8e855c: Adding checks for IP consistency throughout the verification process
- 6960643: lint detect missing and unneccessary imports

## 3.1.4
### Patch Changes

- Updated dependencies [30e7d4d]
  - @prosopo/config@3.1.5

## 3.1.3
### Patch Changes

- Updated dependencies [44ffda2]
- Updated dependencies [a49b538]
  - @prosopo/config@3.1.4

## 3.1.2
### Patch Changes

- 91bbe87: configure typecheck before bundle for vue packages
- 91bbe87: make typecheck script always recompile
- 346e092: NODE_ENV default to "development"
- 5d36e05: remove tsc --force
- Updated dependencies [828066d]
- Updated dependencies [91bbe87]
- Updated dependencies [3ef4fd2]
- Updated dependencies [91bbe87]
- Updated dependencies [346e092]
- Updated dependencies [5d36e05]
  - @prosopo/config@3.1.3

## 3.1.1
### Patch Changes

- eb71691: configure typecheck before bundle for vue packages
- eb71691: make typecheck script always recompile
- Updated dependencies [eb71691]
- Updated dependencies [eb71691]
  - @prosopo/config@3.1.2

## 3.1.0
### Minor Changes

- f29fc7e: Refining API error handling. Adding more language strings

### Patch Changes

- 93d5e50: ensure packages have @prosopo/config as dep for vite configs
- 3573f0b: build using vite, typecheck using tsc
- efd8102: Add tests for unwrap error helper
- 93d5e50: fix missing dep for @prosopo/config
- 3573f0b: standardise all vite based npm scripts for bundling
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [3573f0b]
- Updated dependencies [2d0dd8a]
  - @prosopo/config@3.1.1

## 3.0.2
### Patch Changes

- f682f0c: Moving type and fixing i18n config

## 3.0.1
### Patch Changes

- 87bd9bc: Allow non-explicit languages

## 3.0.0
### Major Changes

- 64b5bcd: Access Controls

## 2.6.0

### Minor Changes

- a0bfc8a: bump all pkg versions since independent versioning applied
