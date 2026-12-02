# Public Instagram home/feed inspection

## Scope and evidence

Inspected `https://www.instagram.com/` in a newly launched, isolated Chromium profile with empty initial cookies and storage. No credentials were supplied; no account was accessed; no login, feed, or post action was attempted. The page remained at `/` and displayed the logged-out entry surface. This report therefore documents the public home surface that was reachable in this capture; it does not claim to describe an authenticated feed.

Evidence references:

- `ev_5aed5ef4384f4dda5e50565b1bda07690cdd89481374021eceb4246ba04c3704` — REA controlled browser capture with DOM, accessibility, and network events. Chromium 158; empty initial storage; 126 network events; no reported drops or omissions.
- `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf` — summary view of the capture, including accessible UI and request totals.
- `ev_335e6ff68314b4dde208101af4a3f1bdeeeadd0b07fb12da4c49ab607c387b55` — DOM text view. The DOM capture was 420,947 bytes; this view begins at the document head.
- `ev_314481774248f1ed01718bf0e8fd09923fc489c6f4bf7f612cc0a97a0e671709` — paged network transaction view. It contains 42 transactions (35 GET, 7 POST) and response metadata. Request/response bodies and header values were not selected.

## Findings

### 1. Page structure

**CONFIRMED:** The accessibility tree contains a banner, a main login area, a separator, and a content-info/footer area. The banner includes the Instagram image label and the text “See everyday moments from your close friends.” Main content is a login prompt. The footer contains Meta/Instagram information links and a language selector. Evidence: `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf`.

**UNKNOWN:** Whether the authenticated feed uses this same outer structure or a different responsive layout.

### 2. Main UI components

**CONFIRMED:** The reachable page has a branded banner, login form, password-recovery link, Facebook login button, account-creation link, Meta logo, footer links, and language combobox. No feed cards, story row, recommendations panel, or post viewer appeared in the captured accessibility tree. Evidence: `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf`.

**UNKNOWN:** Feed-specific components, their ordering, responsive behavior, and media variants.

### 3. Navigation

**CONFIRMED:** The initial navigation is from `about:blank` to `https://www.instagram.com/`; the URL remains `/` after the wait. The login surface exposes links for password reset (`/accounts/password/reset/`) and signup (`/accounts/emailsignup/`). Footer links include Help, Privacy, Terms, Locations, Popular, and other Meta destinations. Evidence: `ev_5aed5ef4384f4dda5e50565b1bda07690cdd89481374021eceb4246ba04c3704`, `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf`.

**UNKNOWN:** Feed tabs, navigation rails, profile routes, and post deep links in a signed-in state.

### 4. Feed/post structure

**CONFIRMED:** No feed or post was exposed in this logged-out capture. The accessible tree contains no post author, media, caption, reaction count, comments, or post action controls. Evidence: `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf`.

**UNKNOWN:** Feed ordering, post card structure, story treatment, media aspect ratios, captions, attribution, and pagination. Do not treat any generic social-feed pattern as an Instagram observation.

### 5. Visible buttons and controls

**CONFIRMED:** Two textboxes are exposed: “Mobile number, username or email” and “Password.” The “Log In” button is disabled while both are empty. Also present are “Log in with Facebook,” “Forgot password?,” “Create new account,” and the “Switch Display Language” combobox. Evidence: `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf`.

**UNKNOWN:** Like, comment, share, save, follow, more-menu, carousel, and video controls because no post was available.

### 6. Post interaction behavior

**CONFIRMED:** No post interaction was performed or observed. No post was present in the captured logged-out UI. Evidence: `ev_5aed5ef4384f4dda5e50565b1bda07690cdd89481374021eceb4246ba04c3704`.

**UNKNOWN:** Whether interactions update optimistically, require authentication, open dialogs, navigate, or send network requests. This requires an independently authorized, observable feed state; this study did not attempt to reach one by signing in or bypassing the gate.

### 7. Visible states and transitions

**CONFIRMED:** The captured transition is initial navigation to `/`, followed by a stable logged-out login surface. The login button is disabled with empty fields. No other interaction transition was captured. Evidence: `ev_5aed5ef4384f4dda5e50565b1bda07690cdd89481374021eceb4246ba04c3704`, `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf`.

**UNKNOWN:** Feed loading, empty, error, retry, pagination, modal, liked, saved, expanded-comment, and playback states.

### 8. Publicly observable network/runtime behavior

**CONFIRMED:** During the captured load, REA observed 42 request/response transactions: 35 GET and 7 POST; all 42 responses were 200, with no failed transactions or capture omissions. Resource types were 24 scripts, 8 XHRs, 2 images, 2 fonts, 1 document, 1 stylesheet, 1 manifest, 2 other, and 1 ping. Origins were `www.instagram.com` (9), `static.cdninstagram.com` (31), and `www.facebook.com` (2). The document request for `/` returned 200. Observed XHR paths included `/ajax/bz`, `/ajax/bulk-route-definitions/`, and Facebook `ig_xsite_user_info` / `ig_xsite_user_obid` paths. Evidence: `ev_6b46050166289a50227d7c74b3ecb5ac7904857bcedc9b92adbff78df2c3dcbf`, `ev_314481774248f1ed01718bf0e8fd09923fc489c6f4bf7f612cc0a97a0e671709`.

**LIMITATION:** This is the logged-out home load, not feed traffic. Only request URLs/origins, resource types, response statuses, and header names were retained; bodies and header values were not selected. Event order is receipt order and does not prove causality.

### 9. Client-side technology clues

**CONFIRMED:** The captured HTML contains `data-sjs` script blocks and references to `React`, `Relay`, `Comet`, and `ServerJS`; it also references a `LoginHomepageQueryRelayPreloader` identifier. Bundled scripts and stylesheet are served from `static.cdninstagram.com/rsrc.php/...`. Evidence: `ev_335e6ff68314b4dde208101af4a3f1bdeeeadd0b07fb12da4c49ab607c387b55`, `ev_314481774248f1ed01718bf0e8fd09923fc489c6f4bf7f612cc0a97a0e671709`.

**INFERENCE:** These names are consistent with Meta's React/Relay/Comet/ServerJS client infrastructure and server-preloaded query data. String references alone do not establish which framework rendered each component or how the authenticated feed is implemented. No proprietary source was copied or analyzed for reconstruction.

### 10. Data/state flow for an original application

**INFERENCE / DESIGN RECOMMENDATION:** For an original social application, model a public route as an explicit state boundary: resolve session status, then show either a public-feed query or a sign-in gate according to the product's access policy. For a feed, request a cursor-paginated list of normalized post records; render each record from author, media, caption, counts, and viewer-specific action state. Keep transient UI state (expanded caption, open comments, playback) separate from persisted server state. For actions such as liking or saving, update the local view optimistically, send an authenticated mutation, then confirm or roll back on failure. Keep this as a new design; these flows were not observed on Instagram here.

## Feed reconstruction ledger (for an original application)

| Area | Evidence status | Original-app obligation | Further investigation |
|---|---|---|---|
| Public entry and access gate | Observed: root showed logged-out login surface | Define public/private feed policy and a clear sign-in gate | Confirm public feed availability only through an authorized, non-bypass route |
| Feed shell and navigation | Unknown | Specify responsive header/navigation and selected feed destination | Capture accessible feed states |
| Feed query and pagination | Unknown | Define cursor-based query, loading/empty/error/retry states | Specify sort order and page termination from product requirements |
| Post model and card | Unknown | Create original post/author/media/caption/count schema and accessible card | Decide supported media types, aspect ratios, and attribution |
| Like/comment/share/save | Unknown | Define action semantics, auth requirements, pending/error feedback, and server reconciliation | Verify action behavior against an authorized test account or owned fixture |
| Local UI state | Inference/design recommendation | Separate ephemeral presentation state from server-backed post state | Decide persistence across refresh/navigation |
| Runtime/API boundary | Partial observation: logged-out startup made same-origin XHR plus static bundle requests | Use documented first-party APIs with explicit response schemas; avoid third-party private endpoints | Feed request/response shape remains unknown |
| Accessibility | Observed only for login gate | Give feed cards and controls semantic roles, accessible names, and keyboard behavior | Audit with a feed fixture and assistive-technology pass |

## Outstanding questions

- Is any feed content available on the current public root without authentication? This capture did not expose any.
- What are the authorized feed card, navigation, post-action, and pagination states? Not observable in this session.
- Which state transitions and API contracts should the original application support? These must come from its own product requirements, not assumptions about Instagram.
