# GemGram Master Product Feature Specification

**Status:** Product/architecture plan; no application code is authorized by this document.  
**Snapshot date:** 2026-12-02.  
**Product spelling:** This specification uses **GemGram**, as named in the supplied feature guide. The workspace folder is named `GenGram`.  
**Purpose:** Single source of truth for the proposed product scope, feature behavior, platform architecture, safety requirements, and delivery roadmap. Any future change to scope should update this document first.

## 0. Evidence and decision labels

- **OBSERVED — REA direct:** The only REA browser capture in [PUBLIC_INSTAGRAM_HOME_RE_NOTES.md](./PUBLIC_INSTAGRAM_HOME_RE_NOTES.md) opened `https://www.instagram.com/` in a new, empty Chromium profile. It exposed a logged-out entry screen with a banner, login form, disabled empty-form submit button, account/recovery links, footer links, and language selector. No posts, feed, account creation, or signed-in controls were exposed or exercised. Evidence IDs and the request summary are recorded in that file.
- **PUBLICLY DOCUMENTED — Meta/Instagram:** Official public product/news/help material describes feature capabilities. This establishes that Meta has publicly described or announced the feature; it is **not** a REA observation of the live authenticated UI, nor proof the feature is available to every account, country, device, or age group today.
- **GENERAL SOCIAL-APP FUNCTIONALITY:** A common product pattern, not a claim about Instagram.
- **OUR GEMGRAM DESIGN:** A GemGram proposal derived from the supplied guide and product goals. It is not an Instagram observation.
- **UNKNOWN:** Not established by the REA capture or the cited public source. Do not fill gaps with assumed Instagram behavior.

Instagram's available features can vary by region, age, account type, client, eligibility, experiments, and rollout date. Public feature descriptions below are intentionally high-level. Before making a time-sensitive claim about a particular Instagram screen, capture that public screen again with REA; do not sign in, access private accounts, or call private APIs.

## 1. Product vision and principles

**GemGram vision from the supplied guide:** a social platform for meaningful interaction, creativity, community, collaboration, and real-world connections.

**Experience principle requested for this specification:**

> CREATE → PARTICIPATE → CONNECT → COLLABORATE → RETURN

**OUR GEMGRAM DESIGN principles:**

1. User agency first: clear audience, duration, and sharing controls before publication.
2. Participation over passive metrics: reward contribution and helpfulness, not raw reach or compulsive activity.
3. Safe defaults: no exact location sharing, no unsolicited random matches, and no anonymous-to-recipient feature without accountable moderation.
4. Explainable state: every post, room, challenge, and notification has a visible owner, audience, status, and lifecycle.
5. Accessible interaction: keyboard, touch, screen readers, captions, contrast, reduced motion, and semantic controls are part of acceptance.
6. Build the smallest complete loop, measure it, and only then add the next feature family.

## PART 1 — Instagram baseline inventory

The inventory describes feature areas, not an Instagram implementation blueprint. “User/UI/actions/data” summarizes public-facing capabilities at a general level. The evidence column separates Meta's public documentation from what REA actually saw. Details beyond the cited public claim remain unknown.

| # | Area | User capability, UI/actions, and general data/state needs | Evidence status and unknowns |
|---|---|---|---|
| 1 | Authentication and account creation | Sign in or create an account; login/registration fields, submit controls, recovery entry, account/session state, and identity/security records are general requirements. | **OBSERVED—REA:** root showed “Mobile number, username or email,” password, disabled empty-form Log In, Forgot password, and Create new account. **UNKNOWN:** registration fields, verification, recovery flow, challenges, and session behavior. |
| 2 | Profiles | View a public profile and its identity/content summary; profile route, edit affordances, profile fields and visibility state are general concepts. | **PUBLICLY DOCUMENTED:** Meta materials describe profile and creator/business surfaces, including paid profile customization/pinning in 2026. **UNKNOWN:** current ordinary profile layout and exact fields on the live app. REA did not reach a profile. |
| 3 | Home/feed | Browse a stream of posts, open a post, and navigate to its creator; feed item identity, ranking/order, pagination, and viewer state are general data needs. | **OBSERVED—REA:** no feed was rendered in the logged-out root capture. **UNKNOWN:** feed ranking, tabs, pagination, ads, controls, and empty/loading/error states. |
| 4 | Posts | Publish, view, edit/manage, or remove content; post metadata, audience, creator, media references, timestamps, and moderation state are general data needs. | **PUBLICLY DOCUMENTED:** Meta describes feed posts, collaboration, and reposts. **UNKNOWN:** current editor fields, post-detail layout, edit limits, and exact audience semantics. |
| 5 | Photos | Select or capture an image, publish it, and view it in a post/story/reel context; image bytes, derivatives, alt description, and audience are general data needs. | **PUBLICLY DOCUMENTED:** photos appear in Stories, feed/collaborative posts, and moment-sharing products. **UNKNOWN:** current format limits and exact editing tools by device/region. |
| 6 | Videos | Publish and watch video content; playback, audio, captions, thumbnail, processing status, and media rights are general needs. | **PUBLICLY DOCUMENTED:** video appears in Stories, Reels, Live, messages, and creator tools. **UNKNOWN:** current limits, codecs, and all playback controls. |
| 7 | Reels | Discover and create short-form video, react/comment/share, and use a dedicated discovery surface. | **PUBLICLY DOCUMENTED:** Instagram describes Reels creation/discovery, profile placement, sharing, collaborative posts, and a Friends tab. [I3, I6] **UNKNOWN:** live ranking/UI and account-specific controls. |
| 8 | Stories | Share temporary photo/video/text/sticker moments to an audience; creation camera, viewer, replies/reactions, and expiry state are common documented concepts. | **PUBLICLY DOCUMENTED:** Meta describes Stories as a full-screen format, audience controls, stickers, and 24-hour visibility in its business guide. [I2] **UNKNOWN:** current exact sticker inventory and all account/Plus variations. |
| 9 | Highlights | Curate past Stories into longer-lived profile collections; collection title, cover, item order, and visibility are common data needs. | **PUBLICLY DOCUMENTED:** Meta describes Highlights as saved Story collections on profiles. [I2] In 2026 Instagram Plus materials also describe profile/story customization. **UNKNOWN:** current placement and presentation for all users. |
| 10 | Likes/reactions | React to content and view engagement indicators; user/content/reaction relationships and counts are general data needs. | **PUBLICLY DOCUMENTED:** reactions are described for broadcast channels and content. [I5] **UNKNOWN:** exact ordinary-post like toggling, count visibility, and all reaction choices in the current UI; not seen by REA. |
| 11 | Comments | Add, view, hide, filter, or manage responses under content; author, body, parent content, time, visibility, and moderation state are general data needs. | **PUBLICLY DOCUMENTED:** Meta describes comment controls, filters, and moderation safeguards. [I9] **UNKNOWN:** current composer, sorting, pagination, and creator-specific controls. |
| 12 | Replies | Reply to comments or individual messages to preserve conversational context; parent ID/thread and reply state are general needs. | **PUBLICLY DOCUMENTED:** Meta describes replying to a specific DM and channel prompt responses. [I4, I5] **UNKNOWN:** all ordinary post comment-thread behavior in the current UI. |
| 13 | Shares/reposts | Send content to another audience or person, share to Story/DM, or repost eligible public content; original attribution and audience boundaries matter. | **PUBLICLY DOCUMENTED:** public feed posts/Reels can be reposted with original attribution; Stories and DMs are described as sharing destinations. [I3, I6] **UNKNOWN:** exact current share sheet and each target's regional availability. |
| 14 | Saves/collections | Save content privately or organize selected content in collections; saved-item references, collection membership, owner/collaborators are general data needs. | **PUBLICLY DOCUMENTED:** Meta has described private and collaborative collections. [I10] **UNKNOWN:** current collection limits and UI. |
| 15 | Follow/following | Follow accounts and manage a directed relationship; follower/following edges, request/approval state for private accounts, and counts are general needs. | **PUBLICLY DOCUMENTED:** follows, mutual-friend audiences, and follower-gated features occur in public product materials. [I6] **UNKNOWN:** current follow request/notification behavior was not observed by REA. |
| 16 | Followers | View/manage account audience and follower lists, subject to privacy policy; relationship list, pagination, and removal/block state are general needs. | **PUBLICLY DOCUMENTED:** privacy and profile/account features imply follower controls. **UNKNOWN:** current list visibility, sorting, and follower-removal flows; not directly captured. |
| 17 | Search | Search accounts or topics and open results; query, result type, ranking, and recent-query state are general needs. | **PUBLICLY DOCUMENTED:** Meta describes searching hashtags/topics and current recommendation/search safety controls. [I1, I8] **UNKNOWN:** current web/mobile search screen and ranking details. |
| 18 | Explore/discovery | Browse recommended material and follow/discover accounts; recommendation feedback, content eligibility, and topic controls are general needs. | **PUBLICLY DOCUMENTED:** Explore/recommendation controls and “Not interested”/content preferences are described publicly. [I8] **UNKNOWN:** ranking model, weights, exact layout, and per-user results. |
| 19 | Hashtags | Tag/click topics and discover relevant content; normalized tag, content association, and search result state are general needs. | **PUBLICLY DOCUMENTED:** Meta for Business describes clickable hashtags and hashtag discovery. [I1] **UNKNOWN:** current limits, ranking, and all search presentation. |
| 20 | Mentions/tags | Mention or tag accounts and manage who can tag/mention; tag relationships, approval/visibility state, and notification are general needs. | **PUBLICLY DOCUMENTED:** Meta describes controls over tags and mentions. [I9] **UNKNOWN:** current exact composer/control UI and tag approval states. |
| 21 | Notifications | Receive activity and product updates; in-app/push settings, unread state, target links, and delivery state are general needs. | **PUBLICLY DOCUMENTED:** Meta describes follower/channel invitations and activity notifications in particular contexts. [I5] **UNKNOWN:** current notification categories, batching, ranking, and per-device behavior. |
| 22 | Direct messaging | Send private text/media/voice messages, share content, manage requests, and optionally schedule/pin/translate messages; thread/member/message/read state are general needs. | **PUBLICLY DOCUMENTED:** official materials describe message features including translation, scheduled messages, pinned content, voice messages, and read-receipt controls. [I4] **UNKNOWN:** current full message set and privacy/retention behavior by conversation type. |
| 23 | Group conversations | Create group threads, add participants, exchange messages/media, and manage membership; conversation roles, membership, message order, and controls are general needs. | **PUBLICLY DOCUMENTED:** Meta describes group chats, group QR codes, pinned chats, and one-to-many broadcast channels. [I4, I5] **UNKNOWN:** exact current group size limits and administration controls. |
| 24 | Voice/video communication | Start voice/video calls from messaging; call participants, ringing, connection, mute, camera, end/failure state are generic needs. | **PUBLICLY DOCUMENTED:** Meta's public messaging material references video calls and Live Rooms; this inventory does not establish a specific current DM call UI. [I11, I24] **UNKNOWN:** current availability, group limits, and web support. |
| 25 | Notes/status-style features | Share lightweight short-lived updates with selected audiences and receive replies; text/audio, audience, expiry, and response references are general data. | **PUBLICLY DOCUMENTED:** Instagram Notes were described as inbox-visible short updates with 24-hour visibility and DM replies; newer official materials mention music sharing and Notes in Map. [I12, I6] **UNKNOWN:** current exact limits/fields and rollout. |
| 26 | Live/video experiences | Broadcast live, interact through comments/questions, host guests, and manage audience; stream state, participants, moderation, and playback are general needs. | **PUBLICLY DOCUMENTED:** Meta describes Live Rooms, viewer comments, Q&A and host controls. [I11] **UNKNOWN:** current producer options, limits, replay behavior, and eligibility. |
| 27 | Creator features | Create/manage content, review insights/guidance, collaborate, and access monetization where eligible; content stats, eligibility, payouts, and tools are general needs. | **PUBLICLY DOCUMENTED:** Professional Dashboard, Best Practices, Creator Marketplace, subscriptions, and creator insights are described by Meta. [I13, I14] **UNKNOWN:** eligibility and availability for a particular account/country. |
| 28 | Professional/business features | Manage a professional presence, business discovery/partnerships, content performance, and promotion; account type, portfolio, campaign and insight data are general needs. | **PUBLICLY DOCUMENTED:** Meta describes creator/business dashboards, marketplace, and paid professional tools. [I13, I14, I17] **UNKNOWN:** current product/eligibility details and complete pricing by region. |
| 29 | Content recommendations | Receive ranked content and adjust recommendation preferences; event/preferences, eligibility labels, ranking, and feedback are general needs. | **PUBLICLY DOCUMENTED:** Meta describes content preferences, sensitive-content controls, and “Not interested.” [I8] **UNKNOWN:** exact signals, per-user ranking, and internal model behavior. |
| 30 | Privacy controls | Choose account/content audiences, message/tag/contact settings, activity visibility, and location sharing. | **PUBLICLY DOCUMENTED:** teen/private defaults, messaging restrictions, audience choices, and location sharing controls are described by Meta. [I6, I7] **UNKNOWN:** exact current full settings matrix by account and jurisdiction. |
| 31 | Blocking/restricting/reporting | Limit contact or visibility and report content/accounts; block/restrict lists, report reason/evidence, and enforcement state are general needs. | **PUBLICLY DOCUMENTED:** Meta describes Block, Restrict, Hidden Words, Limits, and reporting controls. [I8, I9] **UNKNOWN:** review workflow, thresholds, appeal details, and case outcomes. |
| 32 | Content moderation | Detect/review policy violations, label or remove content, and enforce account restrictions; reports, policy decisions, appeals, and audit trails are general needs. | **PUBLICLY DOCUMENTED:** Meta describes Community Guidelines enforcement, reporting, proactive review in some surfaces, and AI-content labels. [I5, I15] **UNKNOWN:** internal models, reviewer process, decision thresholds, and individual case data. |
| 33 | Account settings | Manage identity/security, privacy, notifications, content preferences, and linked Meta products. | **PUBLICLY DOCUMENTED:** Meta describes Accounts Center and centralized information/download controls. [I16] **UNKNOWN:** current exact grouping and setting locations. |
| 34 | Activity/history | Review activity, manage/delete content and account information, and request data copies; event history and retention state are general needs. | **PUBLICLY DOCUMENTED:** Meta describes Activity/Accounts Center and data access/download tools. [I16] **UNKNOWN:** exact current activity categories, retention windows, and UI. |
| 35 | Accessibility | Use semantic controls, assistive technologies, captions, alt descriptions, and reduced-motion/device settings. | **OBSERVED—REA:** entry controls exposed textbox/button/link/combobox roles and accessible names. **UNKNOWN:** feed and media accessibility in current Instagram UI. Meta accessibility materials exist but this inventory does not claim a complete live audit. |
| 36 | Media creation/editing | Capture/select media, edit clips/images, add text/audio/effects/captions, preview, save draft, and publish; source, edits, licensed assets, and draft state are general needs. | **PUBLICLY DOCUMENTED:** Meta describes Edits, Story stickers, and Reels creation tools. [I2, I18] **UNKNOWN:** exact current tool availability and UI per platform. |
| 37 | Sharing workflows | Choose a destination/audience, preview a share, publish/send, and track destination-specific visibility; content reference, audience, and delivery are general needs. | **PUBLICLY DOCUMENTED:** Meta describes sharing across feed, Stories, DMs, reposts, and selected cross-app flows. [I3, I6] **UNKNOWN:** all current destinations and default toggles. |
| 38 | Other current surfaces: Map, Friends tab, Instants, Broadcast Channels, paid tiers and standalone Direct test | Discover location-tagged content; see friend activity on Reels; share ephemeral moments; join creator channels; use optional premium features or a standalone message client in limited markets. | **PUBLICLY DOCUMENTED:** Map/reposts/Friends (2025), Instants (2026), Broadcast Channels, Instagram Plus/Meta One, and a Direct app test are described in official Meta materials. [I5, I6, I17, I19, I20] **UNKNOWN:** availability and exact current screens for a particular user. None appeared in the REA root capture. |

### Baseline evidence boundary

The login surface is the only direct Instagram UI observation in this project. Meta's official public materials can support feature-existence descriptions, but they do not reveal private API schemas, private account content, feed ranking internals, or a complete current UI. Every “unknown” above remains unknown until a relevant **public, unauthenticated** UI state or an official public source verifies it.

## PART 2 — GemGram feature specifications

### Shared implementation contracts for all 30 features

- **Auth and authorization:** Every write is authenticated; every read/write checks the feature's audience and current block/suspension state server-side. No client-provided recipient list or room ID is trusted without authorization checks.
- **API conventions:** `/api/v1/...`; JSON schemas; stable IDs; opaque cursors; idempotency keys for retryable creates; standard error envelope with request ID; rate limits for writes/search/invitations.
- **Data handling:** Store media in object storage, not database blobs. Keep original and derived media references, ownership, visibility, retention/expiry, moderation state, and deletion state explicit. Use DB foreign keys and unique constraints for relationship invariants.
- **Realtime:** Use WebSocket events only for features where simultaneous presence or shared edits are core (rooms, live collaboration, canvas, calls if ever built). Persist durable events first; clients reconcile after reconnect. Other features can use query refresh plus browser push/in-app notifications.
- **Notifications:** User-configurable, batched where possible, deep-link to authorized content, and never disclose private content in lock-screen text by default.
- **Trust/safety baseline:** Report/block/mute, abuse throttles, content limits, audit trail, deletion/expiry jobs, moderator review queue, and a clear user-facing policy before any public or anonymous launch.
- **State coverage:** Every feature must define loading, empty/not-available, permission-denied, validation/eligibility, success, retryable-failure, and removed/expired states where applicable; the feature sections below identify the important feature-specific cases.
- **MVP discipline:** “MVP” means the smallest complete usable loop, not every feature marked MVP in the supplied brainstorming guide. Dependencies and staged rollout are listed per feature.

### 1. GemDrop

- **Purpose / flow / UI / action:** Contextual temporary sharing. Create a text/photo drop, choose a Circle/community/event or explicit friend audience and expiry, preview, publish; recipients open a drop and react/comment. UI: composer, audience picker, expiry picker, feed/map/room card, detail view.
- **Frontend state:** Draft media/text, selected audience, expiry, upload/publish status, recipient read/reaction state, expiry tombstone; never infer location audience from device coordinates.
- **Backend / DB / API:** Validate audience membership; create `gem_drops`, `gem_drop_audience`, `media_assets`, `reactions`, and optional `comments`; expiry worker hides the drop and applies retention policy. `POST/GET /api/v1/gemdrops`, `POST /api/v1/gemdrops/:id/reactions`, `POST /api/v1/gemdrops/:id/comments`.
- **Realtime / notifications:** No live socket requirement for MVP; in-app/push alert only to selected audience, with batching and mute controls.
- **Privacy / permissions / safety:** Audience is explicit and visible before publish; no exact-location sharing in MVP; creator can delete early; block/report works; validate media and rate-limit drops.
- **Success / error / abuse:** Success shows audience and expiry and delivers only to authorized recipients. Errors preserve draft and explain upload, membership, expiry, or network failure. Abuse cases: audience spoofing, spam, non-consensual images, location exposure, harassment in replies.
- **MVP vs future:** **MVP signature candidate:** text/photo, friend/Circle audience, one default expiry (24h), reactions, report/delete. Later: video, event/location discovery, configurable expiry, richer collaboration.

### 2. Vibe Battle

- **Purpose / flow / UI / action:** A bounded, opt-in A/B creative vote. Creator submits two eligible entries, audience votes before a deadline, results reveal after close. UI: battle setup, side-by-side/swipe comparison, one-vote control, deadline/result view.
- **Frontend state:** Draft entries, eligibility, selected vote, deadline, pending state, results-hidden/open/closed states; avoid showing live vote totals before close in v1.
- **Backend / DB / API:** `battles`, `battle_entries`, `battle_votes` unique per voter/battle, `battle_audience`; enforce close time and audience. `POST/GET /api/v1/battles`, `PUT /api/v1/battles/:id/vote`, `GET /api/v1/battles/:id/results`.
- **Realtime / notifications:** Vote counts can refresh by polling; notify creator when closed, not per vote.
- **Privacy / permissions / safety:** Friends/Circle scope first; participant consent for images; report and moderation review; no appearance/identity-rating templates; no money or paid votes.
- **Success / error / abuse:** Show confirmation and final tie/winner state. Handle expired/closed battle, duplicate vote, ineligible voter, removed entry, failed media. Abuse: brigading, vote manipulation, humiliation, coercion, sensitive comparisons.
- **MVP vs future:** Later experiment after moderation and core engagement metrics; first version friends-only, no leaderboard or rewards.

### 3. Mystery Post

- **Purpose / flow / UI / action:** Let a member share within a closed group without exposing their identity to ordinary members; the creator may choose a later reveal. UI: clear anonymous-mode warning, community selector, preview, anonymous author treatment, reveal control.
- **Frontend state:** Draft, group scope, anonymous display state, reveal deadline/choice, report and moderation status. Never present anonymity as absolute.
- **Backend / DB / API:** `mystery_posts` stores author ID encrypted/guarded for trust staff, public alias state, community, and reveal status; standard `posts/comments/reports`. `POST /api/v1/communities/:id/mystery-posts`, `POST /api/v1/mystery-posts/:id/reveal`.
- **Realtime / notifications:** Notify selected community in-app only; no identifying notification fields.
- **Privacy / permissions / safety:** Only verified community members; identity hidden from peers, available to authorized safety reviewers for abuse investigation; clear retention and legal disclosure; no anonymous DMs.
- **Success / error / abuse:** Success clearly states the audience and anonymity limits. Error if community disallows it or moderation rejects it. Abuse: harassment, defamation, deanonymization, threats, brigading, identity leakage through metadata.
- **MVP vs future:** Exclude from MVP. Later only after tested reporting, moderator controls, appeal path, and strict group scope; optional reveal remains creator-controlled.

### 4. Daily Challenge

- **Purpose / flow / UI / action:** Shared creative prompt that invites voluntary participation. User browses today's prompt, creates a response, selects audience, publishes, and views eligible submissions. UI: prompt card, submit flow, response gallery, skip/mute controls.
- **Frontend state:** Prompt ID, eligibility, submission draft, publish status, timezone/day boundary, opt-out/mute state.
- **Backend / DB / API:** `challenges`, `challenge_prompts`, `challenge_submissions`, audience and moderation fields. `GET /api/v1/challenges/today`, `POST /api/v1/challenges/:id/submissions`, `GET /api/v1/challenges/:id/submissions?cursor=...`.
- **Realtime / notifications:** Daily in-app card; optional opt-in reminder, no default push spam.
- **Privacy / permissions / safety:** Prompt review before publication; allow skip; avoid dangerous, body-image, financial, or sensitive-data prompts; submission audience defaults to friends/Circle.
- **Success / error / abuse:** Show submission and gallery eligibility; error on expired prompt, upload, or moderation state while preserving draft. Abuse: unsafe tasks, copied work, targeted challenges, spam, pressure to post.
- **MVP vs future:** **MVP signature candidate:** one centrally reviewed daily prompt, text/photo entries, friend audience, no rankings. Later: community prompt authorship, themed weeks, rewards.

### 5. Random Friend

- **Purpose / flow / UI / action:** Opt-in discovery of a mutually interested person from an approved community. User enables matching, selects interests/language/community, sees one candidate, chooses connect/skip; connection occurs only on mutual approval.
- **Frontend state:** Opt-in, filters, candidate card, skip cooldown, request status, match conversation gate.
- **Backend / DB / API:** `discovery_preferences`, `match_candidates` with short retention, `connection_requests`, blocks. `POST /api/v1/discovery/opt-in`, `GET /api/v1/discovery/candidate`, `POST /api/v1/discovery/requests`.
- **Realtime / notifications:** Notify only on mutual match; delivery can be asynchronous, no presence exposure.
- **Privacy / permissions / safety:** Explicit opt-in every session/window; age-compatible matching, community membership, no precise location or sensitive inference; block/report and unmatch.
- **Success / error / abuse:** Show mutual consent before DM. Empty state explains no compatible match. Abuse: stalking, fake profiles, scraping, repeated unwanted requests, demographic discrimination.
- **MVP vs future:** Exclude from MVP; requires identity/age safety, fraud detection, moderation staffing, and privacy review.

### 6. Story Puzzle

- **Purpose / flow / UI / action:** A bounded group co-writes a sequential story. Starter invites contributors; each adds a text or approved media segment; owner closes and publishes a compiled version.
- **Frontend state:** Puzzle ID, segment order, invited/accepted status, draft segment, version, close/publish state.
- **Backend / DB / API:** `story_puzzles`, `puzzle_members`, `puzzle_segments`, `moderation_cases`; append-only order with edits audited. `POST /api/v1/story-puzzles`, `POST /api/v1/story-puzzles/:id/segments`, `POST /api/v1/story-puzzles/:id/close`.
- **Realtime / notifications:** WebSocket presence optional; persisted segment-created event; notify invited members and next contributor, rate-limited.
- **Privacy / permissions / safety:** Invite-only by default; owner can remove segments/members; all segments reportable; consent for contributed likeness/media.
- **Success / error / abuse:** Show ordered story and contributor credit. Handle closed puzzle, duplicate segment, membership revoked, upload failure. Abuse: unwanted content insertion, impersonation, offensive chain escalation, contributor-credit disputes.
- **MVP vs future:** Later collaboration release; start text-only before media compilation.

### 7. Decision Room

- **Purpose / flow / UI / action:** Private group decision support. Host creates prompt/options/deadline, invites members, collects votes/comments, closes and records outcome.
- **Frontend state:** Room membership, option draft, vote status, close time, result visibility, host controls.
- **Backend / DB / API:** `decision_rooms`, `room_members`, `poll_options`, `poll_votes` unique per user/poll, comments and audit events. `POST /api/v1/decision-rooms`, `POST /api/v1/decision-rooms/:id/vote`, `POST /api/v1/decision-rooms/:id/close`.
- **Realtime / notifications:** Push vote/result updates over WebSocket for active room; invitation and deadline reminders opt-in.
- **Privacy / permissions / safety:** Invite-only; host can remove members; disclose whether votes are anonymous before voting; no high-stakes medical/legal/financial claims.
- **Success / error / abuse:** Show participation and final outcome/tie. Handle closed room, duplicate vote, revoked access, empty options. Abuse: coercion, vote brigading, sensitive decisions exposed to wrong audience.
- **MVP vs future:** Future after groups/rooms; MVP can use basic polls in a Circle if there is demonstrated need.

### 8. Voice Reaction

- **Purpose / flow / UI / action:** Add a short spoken reaction to a post or message. Record, preview, optionally discard, then send.
- **Frontend state:** Mic permission, recording timer, preview, upload progress, transcription/accessibility status, delete state.
- **Backend / DB / API:** `voice_reactions` references author/target/media asset, duration, consent, retention, moderation state. `POST /api/v1/posts/:id/voice-reactions`, `DELETE /api/v1/voice-reactions/:id`.
- **Realtime / notifications:** Standard activity notification; no live transport required.
- **Privacy / permissions / safety:** Explicit microphone permission; default max 20 seconds; no automatic publication/transcription without disclosure; recipient can disable or report audio.
- **Success / error / abuse:** Show playable reaction with duration and transcript accessibility option. Handle mic denial, unsupported format, upload/moderation failure. Abuse: harassment, threats, non-consensual recording, voice impersonation.
- **MVP vs future:** Future; text comments first. Add only after audio moderation and accessible playback are ready.

### 9. Live Collab

- **Purpose / flow / UI / action:** Co-author a shared post draft in real time (not a livestream). Owner invites contributors; accepted collaborators add media/captions; owner reviews and publishes.
- **Frontend state:** Draft version, collaborator permissions, presence, conflict/revision state, upload progress, publish lock.
- **Backend / DB / API:** `collab_drafts`, `collab_members`, `draft_assets`, `draft_revisions`, final `posts`. `POST /api/v1/collabs`, `POST /api/v1/collabs/:id/invites`, `PATCH /api/v1/collabs/:id/draft`, `POST /api/v1/collabs/:id/publish`.
- **Realtime / notifications:** WebSocket events for presence and draft changes; persisted revision history is source of truth; invite and publish notifications.
- **Privacy / permissions / safety:** Invite-only; role-based edit/publish; owner can revoke; collaborators approve attribution; reportable drafts.
- **Success / error / abuse:** Shared preview and clear author credit. Handle concurrent edit conflict, revoked invite, media processing, partial upload. Abuse: unwanted edits, attribution theft, malicious media.
- **MVP vs future:** Future collaboration phase after posts/media. MVP has creator-owned posts only.

### 10. 24-Hour Mission

- **Purpose / flow / UI / action:** Optional timed real-world or creative task with voluntary completion. User sees mission, chooses accept, submits text/photo or marks complete, earns a modest badge/XP.
- **Frontend state:** Available/accepted/completed/expired/skipped, deadline, submission, reward ledger.
- **Backend / DB / API:** `missions`, `mission_assignments`, `mission_completions`, `reward_ledger`; idempotent completion. `GET /api/v1/missions`, `POST /api/v1/missions/:id/accept`, `POST /api/v1/missions/:id/complete`.
- **Realtime / notifications:** Optional reminder only after accept; completion notification can be disabled.
- **Privacy / permissions / safety:** Skip is neutral; no tasks requiring contact with strangers, physical risk, spending, disclosure, or location proof; prompt review and user report.
- **Success / error / abuse:** Completion confirmation without public ranking by default. Handle expiry, duplicate submission, invalid proof. Abuse: fake completions, dangerous prompts, social pressure, reward farming.
- **MVP vs future:** Later; Daily Challenge is simpler and sufficient for initial participation testing.

### 11. Prediction Posts

- **Purpose / flow / UI / action:** Make a non-monetary prediction about a defined event, lock it at deadline, later compare with verified result.
- **Frontend state:** Draft/open/locked/resolved/disputed, chosen option, deadline, accuracy record.
- **Backend / DB / API:** `predictions`, `prediction_options`, `prediction_entries`, `prediction_results`, `result_sources`; append-only locked entries. `POST /api/v1/predictions`, `PUT /api/v1/predictions/:id/entry`, `POST /api/v1/predictions/:id/resolve`.
- **Realtime / notifications:** Deadline/result notifications are opt-in; live vote count can remain hidden.
- **Privacy / permissions / safety:** No wagering, financial value, betting odds, or high-stakes claims. Creator/moderator must define result source and dispute path.
- **Success / error / abuse:** Show resolution and personal accuracy, not financial payout. Handle deadline passed, ambiguous event, disputed result. Abuse: gambling-like behavior, manipulation, harassment over outcomes.
- **MVP vs future:** Exclude; requires adjudication policy and additional safety review.

### 12. Guess the Friend

- **Purpose / flow / UI / action:** Share a playful clue to a chosen friend group; members guess creator; creator reveals after close or keeps identity hidden.
- **Frontend state:** Active clue, guess draft/count, reveal timer, creator reveal choice, audience.
- **Backend / DB / API:** `guess_games`, `guess_entries` unique per participant/game, `game_audience`, reveal state. `POST /api/v1/guess-games`, `POST /api/v1/guess-games/:id/guesses`, `POST /api/v1/guess-games/:id/reveal`.
- **Realtime / notifications:** Notify selected group once; no per-guess push.
- **Privacy / permissions / safety:** Friends/Circle only; prohibit sensitive identity clues; reveal only creator-controlled; rate-limit guesses; author identity remains available to safety reviewers.
- **Success / error / abuse:** Reveal result and optional playful recap. Handle closed game, duplicate guess, removed participant. Abuse: deanonymization, bullying, impersonation, inappropriate clues.
- **MVP vs future:** Later, after community safety and privacy controls; use a small friend group only.

### 13. Friend Streaks

- **Purpose / flow / UI / action:** Reflect recurring mutual interaction without rewarding spam. Users opt into a private mutual streak based on qualifying meaningful actions.
- **Frontend state:** Streak count, qualifying event, pause/mute, grace state, reset state; no streak-loss alarm by default.
- **Backend / DB / API:** `friend_streaks`, `streak_events`, `streak_preferences`; dedupe qualifying events and enforce daily caps. `GET /api/v1/friend-streaks`, `PUT /api/v1/friend-streaks/:id/preferences`.
- **Realtime / notifications:** Weekly summary at most; no urgency loops or repeated reminders.
- **Privacy / permissions / safety:** Both parties opt in; private by default; either can pause/end without notifying the other with blame language.
- **Success / error / abuse:** Show a low-pressure relationship marker. Handle missing event sync without resetting incorrectly. Abuse: compulsive use, coercion, spam interactions to preserve streak.
- **MVP vs future:** Defer; test well-being before release, and never make streaks a ranking or access gate.

### 14. AI Remix

- **Purpose / flow / UI / action:** Create a derivative of eligible media with AI, only when the original creator enables remix. User selects permitted source, sees transformation options, previews, labels, and publishes.
- **Frontend state:** Permission check, prompt, source/license metadata, generation job, preview, provenance label, publish consent.
- **Backend / DB / API:** `remix_permissions`, `ai_jobs`, `remix_lineage`, `media_assets`, `moderation_cases`; provider adapter with deletion/retention contracts. `POST /api/v1/posts/:id/remixes`, `GET /api/v1/ai-jobs/:id`, `POST /api/v1/remixes/:id/publish`.
- **Realtime / notifications:** Job status via polling or WebSocket; notify source creator only if the remix is published and policy permits.
- **Privacy / permissions / safety:** Explicit source permission; block face/voice impersonation, sexualization, non-consensual edits, minors, and high-risk uses; visible AI/provenance disclosure; prompt and output moderation.
- **Success / error / abuse:** Approved output carries source credit and AI label. Handle permission revoked, provider failure, unsafe prompt/output, or queue delay. Abuse: deepfakes, harassment, copyright violation, prompt injection.
- **MVP vs future:** Future AI phase; no generative editing in MVP.

### 15. Social Map

- **Purpose / flow / UI / action:** Discover public community/event content by broad place; map/list toggle, public place pins, filters, location-tagged content cards.
- **Frontend state:** Map viewport, coarse location permission, filters, selected place, content freshness; no background user tracking.
- **Backend / DB / API:** `places`, `content_place_tags`, `public_events`; aggregate spatial query and safety moderation. `GET /api/v1/map/content?geohash=...`, `GET /api/v1/places/:id`.
- **Realtime / notifications:** No live location requirement; refresh on explicit map movement.
- **Privacy / permissions / safety:** No user live-location layer in MVP; use coarse/public venues only; content author opts into tag; block home/school/sensitive location categories; never expose exact user coordinates.
- **Success / error / abuse:** Show only authorized, recent place content. Handle denied location permission with manual place search; empty areas show suggestions. Abuse: stalking, sensitive location inference, doxxing, misleading tags.
- **MVP vs future:** Exclude. Future only after privacy threat model and opt-in audit.

### 16. Secret Gem

- **Purpose / flow / UI / action:** Deliver a positive anonymous-to-recipient note. Sender selects eligible recipient, writes within safe limits, previews, sends; recipient may react or disable the feature.
- **Frontend state:** Recipient eligibility, send limits, inbox item, anonymous display, report/block/disable controls.
- **Backend / DB / API:** `secret_gems` with sender identity restricted to safety access, recipient, message, moderation, and retention; `reports`. `POST /api/v1/secret-gems`, `GET /api/v1/me/secret-gems`, `POST /api/v1/secret-gems/:id/report`.
- **Realtime / notifications:** One generic notification that reveals no sender identity; no repeated reminders.
- **Privacy / permissions / safety:** Recipient opt-in and disable switch; send only within approved relationships; sender is not anonymous to trust staff; rate limits and content filter.
- **Success / error / abuse:** Recipient sees one bounded message and can delete/report. Handle disabled recipient, blocked edge, review hold. Abuse: harassment, threats, coercion, repeated messages, identity guessing.
- **MVP vs future:** Exclude; revisit only if anti-abuse controls and staffing are ready. “Positive only” cannot be guaranteed by UI copy alone.

### 17. Community Leaderboard

- **Purpose / flow / UI / action:** Recognize useful opt-in contributions within one community over a defined period; view criteria, points, and participation.
- **Frontend state:** Period, opt-in visibility, score explanation, moderation adjustment, hide-my-rank state.
- **Backend / DB / API:** `community_points`, `leaderboard_periods`, `score_events`, moderator adjustments; avoid raw follower/like counts. `GET /api/v1/communities/:id/leaderboard?period=...`, `PUT /api/v1/me/leaderboard-visibility`.
- **Realtime / notifications:** Weekly refresh; no live rank pings.
- **Privacy / permissions / safety:** Join and display opt-in; aliases supported; community-scoped; appealable removals; no public global ranking.
- **Success / error / abuse:** Explain score and let user opt out. Handle delayed calculation and disputes. Abuse: farming, collusion, favoritism, exclusion, harassment of low ranks.
- **MVP vs future:** Defer until contribution signals and anti-gaming policy are validated.

### 18. Question Chain

- **Purpose / flow / UI / action:** Answer a light prompt and optionally pass a new prompt to one friend; recipient can answer, skip, or stop chain.
- **Frontend state:** Prompt, answer draft, recipient, delivery/response state, chain depth/expiry, pause state.
- **Backend / DB / API:** `question_chains`, `chain_nodes`, `chain_invites`, `responses`; enforce depth and recipient limits. `POST /api/v1/question-chains`, `POST /api/v1/question-chains/:id/answer`, `POST /api/v1/question-chains/:id/pass`.
- **Realtime / notifications:** In-app invite, rate-limited; no reminder after skip.
- **Privacy / permissions / safety:** Invite only accepted connections; private answers default; prompt library reviewed; no sensitive/diagnostic questions.
- **Success / error / abuse:** Show chain completion and allow exit. Handle expired invite, blocked recipient, duplicate answer. Abuse: spam chains, pressure, sensitive information harvesting.
- **MVP vs future:** Later light game; after privacy and notification limits are in place.

### 19. Continue This

- **Purpose / flow / UI / action:** Extend a creative seed with a new attributed segment; choose format, contribute, preview combined work, and publish with contributor consent.
- **Frontend state:** Chain/version, segment draft, order, contributor permission, rights/attribution, moderation status.
- **Backend / DB / API:** `continuations`, `continuation_segments`, `contributors`, `media_assets`, `remix_permissions`. `POST /api/v1/continuations`, `POST /api/v1/continuations/:id/segments`, `POST /api/v1/continuations/:id/publish`.
- **Realtime / notifications:** Optional presence for active chain; persist segments before broadcasting; notify next invited contributor.
- **Privacy / permissions / safety:** Audience private by default; original creator sets reuse terms; segment deletion/report; media screening.
- **Success / error / abuse:** Combined work credits all contributors. Handle closed chain, stale version, missing media, revoked consent. Abuse: copyrighted inserts, harassment, credit disputes, malicious payloads.
- **MVP vs future:** Future collaboration phase; start text/drawing or limited-duration clips before automated video stitching.

### 20. Same Moment

- **Purpose / flow / UI / action:** Friends opt into a shared time prompt and independently submit a moment in a short window; group views the assembled set afterward.
- **Frontend state:** Invitation, scheduled time/timezone, opt-in/skip, capture window, submission, reveal state.
- **Backend / DB / API:** `same_moment_sessions`, `participants`, `submissions`, `audience`, `expiry`; use server time. `POST /api/v1/same-moments`, `POST /api/v1/same-moments/:id/join`, `POST /api/v1/same-moments/:id/submissions`.
- **Realtime / notifications:** Scheduled notification to opted-in participants; WebSocket countdown optional; no precise location broadcast.
- **Privacy / permissions / safety:** Invite-only; never require immediate camera/location permission; allow skip/delete; disclose group audience and retention before capture.
- **Success / error / abuse:** Reveal submitted moments together; empty/partial participation is valid. Handle late upload, timezone change, missed window. Abuse: pressure, non-consensual capture, dangerous public tasks.
- **MVP vs future:** Later; daily challenge is a safer first asynchronous experiment.

### 21. Community Canvas

- **Purpose / flow / UI / action:** Members create a shared visual artifact by adding bounded layers/objects; owner opens, participants edit, community reviews, owner exports/publishes.
- **Frontend state:** Canvas version, selected layer, cursor/presence, undo/redo, conflict, member role, moderation.
- **Backend / DB / API:** `canvases`, `canvas_members`, `canvas_operations`, `canvas_snapshots`, `media_assets`; append operations and snapshot. `POST /api/v1/communities/:id/canvases`, `POST /api/v1/canvases/:id/operations`, `POST /api/v1/canvases/:id/publish`.
- **Realtime / notifications:** WebSocket operation stream with reconnect/replay; persisted operation log authoritative.
- **Privacy / permissions / safety:** Community-only, invite/role controls, abuse reporting, attribution, moderation and undo. Validate text/media payloads.
- **Success / error / abuse:** Users see converged canvas and credits. Handle offline merge, permission revoked, invalid operation. Abuse: vandalism, offensive imagery, edit flooding, ownership disputes.
- **MVP vs future:** Future; requires robust collaboration and moderation infrastructure.

### 22. Sound Chain

- **Purpose / flow / UI / action:** Collaboratively append short audio segments into a credited sequence.
- **Frontend state:** Recording permission, segment queue/order, duration/format, playback mix, rights/attribution, moderation.
- **Backend / DB / API:** `sound_chains`, `sound_segments`, `media_assets`, `mix_jobs`, permissions. `POST /api/v1/sound-chains`, `POST /api/v1/sound-chains/:id/segments`, `GET /api/v1/sound-chains/:id`.
- **Realtime / notifications:** Notify next contributor; no live audio needed for first version.
- **Privacy / permissions / safety:** Explicit mic consent; creator-created audio only unless licensed catalog rights are established; voice impersonation and harmful audio review.
- **Success / error / abuse:** Play combined sequence with contributor list. Handle unsupported codec, rights rejection, failed mixing. Abuse: copyrighted music, voice impersonation, harassment, disturbing audio.
- **MVP vs future:** Exclude pending licensing, accessibility, and moderation decisions.

### 23. Friend Duels

- **Purpose / flow / UI / action:** Two consenting friends take a short creative/knowledge challenge; both submit; result uses clear, non-monetary scoring.
- **Frontend state:** Duel invite, accepted/declined, challenge, timer, submissions, score/result, rematch.
- **Backend / DB / API:** `duels`, `duel_participants`, `duel_submissions`, `duel_scores`; `POST /api/v1/duels`, `POST /api/v1/duels/:id/accept`, `POST /api/v1/duels/:id/submissions`.
- **Realtime / notifications:** Invite and deadline events; live score not required.
- **Privacy / permissions / safety:** Mutual-friend only; no appearance/body comparison, money, or public performance by default; block/report and opt-out.
- **Success / error / abuse:** Show completed result, tie, or forfeit neutrally. Handle timeout, disconnection, duplicate submission. Abuse: cheating, bullying, unwanted invitations, humiliating prompts.
- **MVP vs future:** Later after challenge moderation and anti-cheat policy.

### 24. Guess My Answer

- **Purpose / flow / UI / action:** Host shares a light question with chosen friends; friends guess; host reveals their preselected answer.
- **Frontend state:** Host answer sealed, audience, guesses, close/reveal, per-user results.
- **Backend / DB / API:** `guess_answer_games`, `game_audience`, `guesses`, `reveals`; answer hidden from clients until reveal. `POST /api/v1/guess-answer-games`, `POST /api/v1/guess-answer-games/:id/guesses`, `POST /api/v1/guess-answer-games/:id/reveal`.
- **Realtime / notifications:** Invitation and reveal event; no per-guess notifications.
- **Privacy / permissions / safety:** Friends-only; prompt category filters; disallow sensitive secrets, health, identity, credentials, or financial answers.
- **Success / error / abuse:** Reveal match/near-match results with no shaming. Handle closed game, duplicate guesses, answer edit after guesses (lock it). Abuse: extracting sensitive personal data, coercion, impersonation.
- **MVP vs future:** Later, optional small-group game; not needed to validate core network.

### 25. Social Garden

- **Purpose / flow / UI / action:** A shared visual metaphor for healthy mutual community participation, not an activity quota.
- **Frontend state:** Garden elements, contribution events, privacy visibility, pause and reset state.
- **Backend / DB / API:** `gardens`, `garden_members`, `garden_events`, `garden_state_snapshots`; only allowlisted meaningful event types. `GET /api/v1/communities/:id/garden`, `POST /api/v1/gardens/:id/preferences`.
- **Realtime / notifications:** Batch state refresh; no “come back or lose progress” reminders.
- **Privacy / permissions / safety:** Community-scoped, optional participation, no individual surveillance display, no penalties for inactivity.
- **Success / error / abuse:** Show collective change and accessible text alternative. Handle delayed event aggregation. Abuse: farming, activity pressure, exclusion, unwanted competitive comparison.
- **MVP vs future:** Later experiment after well-being evaluation; no retention metric should reward compulsive sessions.

### 26. Interest Passport

- **Purpose / flow / UI / action:** Let a user curate interests and communities they choose to display; visitors use those tags for discovery.
- **Frontend state:** Selected interests, display privacy, evidence/recency, edit/remove controls.
- **Backend / DB / API:** `interest_taxonomy`, `user_interests`, visibility and source fields; never infer a sensitive interest from private behavior. `GET/PATCH /api/v1/me/interests`, `GET /api/v1/users/:handle/interests`.
- **Realtime / notifications:** No realtime requirement; optional profile-change notification disabled by default.
- **Privacy / permissions / safety:** User-authored and opt-in; per-interest visibility; sensitive categories excluded from default taxonomy; delete/export supported.
- **Success / error / abuse:** Updated profile discovery tags. Handle removed taxonomy value or save failure. Abuse: sensitive-trait inference, discrimination, unwanted profiling.
- **MVP vs future:** MVP can include a small manually selected interest list; richer passport matching is future.

### 27. Memory Box

- **Purpose / flow / UI / action:** Store a message/media item to open at a chosen date, for self or invited recipients; create, confirm audience/date, lock, then open/delete.
- **Frontend state:** Draft, recipients, unlock time/timezone, locked/unlocked, expiration, recipient acceptance.
- **Backend / DB / API:** `memory_boxes`, `memory_box_members`, encrypted-at-rest media reference, unlock job, access log, deletion/retention state. `POST /api/v1/memory-boxes`, `GET /api/v1/memory-boxes/:id`, `DELETE /api/v1/memory-boxes/:id`.
- **Realtime / notifications:** Notify recipients at unlock only if they opted in; no preview leakage.
- **Privacy / permissions / safety:** Show exactly who can open it; no claim of end-to-end encryption unless implemented and audited; allow creator cancellation before unlock; content reports and lawful response policy.
- **Success / error / abuse:** Lock screen clearly communicates date; unlock delivers only to listed recipients. Handle timezone, deleted account, corrupt media. Abuse: unwanted messages, harmful delayed content, retention misunderstanding.
- **MVP vs future:** Future; requires clear deletion/retention and recipient consent model.

### 28. Silent Social

- **Purpose / flow / UI / action:** Reduce public engagement pressure by allowing content owners to hide numeric metrics and show neutral qualitative text.
- **Frontend state:** Owner metric visibility, viewer rendering preference, cached count state.
- **Backend / DB / API:** `user_preferences` and optional per-post override; aggregate counts remain available for integrity/moderation but may not be exposed. `PATCH /api/v1/me/preferences/engagement-visibility`, `PATCH /api/v1/posts/:id/visibility`.
- **Realtime / notifications:** None beyond normal actions.
- **Privacy / permissions / safety:** User can choose; no inference of popularity from ordering/badges when hidden; accessible labels should not reveal hidden counts.
- **Success / error / abuse:** UI shows qualitative label or no metric. Handle stale preference cache. Abuse: scraping hidden engagement, metric leaks through APIs, social pressure to enable counts.
- **MVP vs future:** MVP preference: hide own post counts; broader viewer controls later.

### 29. Temporary Community Rooms

- **Purpose / flow / UI / action:** Create a time-bounded group for an event/topic; invite members, post/chat/poll, moderate, close and expire.
- **Frontend state:** Room active/closing/expired, membership/roles, unread state, post stream, report controls.
- **Backend / DB / API:** `rooms`, `room_members`, `room_messages`, `room_posts`, `room_roles`, `reports`, expiry state. `POST /api/v1/rooms`, `POST /api/v1/rooms/:id/invites`, `GET /api/v1/rooms/:id`, `DELETE /api/v1/rooms/:id/members/:userId`.
- **Realtime / notifications:** WebSocket for chat/presence; durable messages stored before fanout; push settings per room.
- **Privacy / permissions / safety:** Invite-only by default; owner/mod roles; moderation/report/block; room expiry and archive policy disclosed; no public join via guessable IDs.
- **Success / error / abuse:** Show room lifecycle and member list. Handle expired invite, removed member, socket reconnect, upload error. Abuse: spam, raids, grooming, doxxing, moderator misuse.
- **MVP vs future:** Gem Circles can be persistent core groups; temporary rooms are Phase 5 after moderation and realtime foundations.

### 30. AI Social Host

- **Purpose / flow / UI / action:** Suggest a relevant group activity when a group asks for help; host reviews suggestion, edits it, and explicitly publishes/invites.
- **Frontend state:** User-initiated request, selected room/context, generated draft, safety status, accept/edit/discard; no autonomous send.
- **Backend / DB / API:** `ai_suggestions` with minimal context, model/version, consent, review result, retention; `POST /api/v1/rooms/:id/ai-suggestions`, `POST /api/v1/ai-suggestions/:id/approve`.
- **Realtime / notifications:** Generate on request; no background inactivity detection or unsolicited notification. Optional share only after human approval.
- **Privacy / permissions / safety:** Use curated templates first; disclose AI; minimize or redact member messages; do not train on private content by default; avoid sensitive inferences and manipulative engagement prompts; provide report/feedback.
- **Success / error / abuse:** Present a safe editable activity or say it cannot help; show provider timeout/filter failure. Abuse: prompt injection, harassment suggestion, disclosure of private chat, manipulation, spam.
- **MVP vs future:** Not in core MVP. Future Phase 4, initially template-based and user-invoked; generative model only after privacy and safety evaluation.

## PART 3 — GemGram product architecture

### A–Q feature map

| Area | Features |
|---|---|
| A. Identity & Accounts | Authentication, account recovery, profiles, sessions, Interest Passport |
| B. Social Graph | Follow/friend edges, followers, blocks, mutes, Circle membership, Random Friend (later) |
| C. Content | Photo/text/video posts, feed, likes/reactions, comments/replies, shares/reposts, saves, media creation, Silent Social |
| D. Messaging | 1:1/group messaging, voice reactions (later), question invites, Memory Box delivery (later) |
| E. Stories | Stories, Highlights, GemDrop, Story Puzzle, Same Moment |
| F. Communities | Gem Circles, Temporary Community Rooms, Decision Room, Community Canvas, Social Garden |
| G. Games & Challenges | Daily Challenge, Vibe Battle, 24-Hour Mission, Prediction Posts, Guess the Friend, Friend Duels, Guess My Answer, Question Chain, Friend Streaks |
| H. Collaboration | Live Collab, Story Puzzle, Continue This, Community Canvas, Sound Chain, AI Remix (permission-gated) |
| I. Discovery | User search, Explore, hashtags/topics, Interest Passport, community discovery; Social Map later |
| J. AI | AI Remix, AI Social Host, safety-assisted classification/moderation with human review and user appeal |
| K. Real-world/location | Event/community context; Social Map only with coarse public places and explicit privacy review |
| L. Gamification | Challenge completion, bounded badges/XP, Social Garden; no follower-based global ranking |
| M. Privacy & Safety | Audience control, consent, block/mute/report, age/eligibility policy, data export/deletion, content filters |
| N. Notifications | In-app inbox, web push opt-in, feature-specific mute/batch controls, room and activity alerts |
| O. Moderation | User reports, automated triage, human review, removals, suspensions, appeals, audit trail |
| P. Creator/Professional | Creator profiles, insights, channels, brand marketplace/monetization only after core product-market fit |
| Q. Settings | Account/security, privacy, notification preferences, content controls, accessibility, data controls |

### Dependencies

```mermaid
flowchart LR
  Auth[Identity and authentication] --> Profile[Profile and settings]
  Profile --> Graph[Follow graph and Circles]
  Graph --> Content[Posts and media]
  Content --> Feed[Feed and discovery]
  Content --> Engagement[Likes, comments, saves, shares]
  Graph --> Messaging[Messaging and invitations]
  Engagement --> Notify[Notifications]
  Content --> Safety[Privacy and moderation]
  Graph --> Safety
  Safety --> Rooms[Rooms and communities]
  Content --> Drop[GemDrop]
  Graph --> Drop
  Drop --> Challenge[Daily Challenge]
  Rooms --> Games[Games and collaborative features]
  Media[Media pipeline] --> Content
  Media --> Stories[Stories and Highlights]
  Realtime[Realtime event service] --> Messaging
  Realtime --> Rooms
  Realtime --> Collaboration[Canvas, Live Collab, Sound Chain]
  Moderation[Trust and safety operations] --> Safety
  Moderation --> Games
  Consent[Consent and permissions] --> AI[AI features]
  Content --> AI
  Settings[Privacy/settings] --> Consent
```

**Required order:** Auth → Profile → Social Graph → Content/Media → Feed → Engagement → Notifications. Stories, messaging, communities, and GemDrop depend on access control and moderation primitives. Real-time collaboration depends on durable storage, reconnect/replay, membership revocation, and moderation. AI, location, anonymity, and live experiences depend on explicit consent and a mature safety/operations path.

## PART 4 — Product differentiation

### Table stakes for a usable social product

Registration/sign-in; profiles; follow/connection graph; create/view posts; feed; like/comment; search; notification preferences; privacy controls; block/report; basic moderation; accessible responsive UI; account deletion/export; secure media upload.

### GemGram differentiators

GemDrop (contextual temporary sharing); Daily Challenge (opt-in shared prompt); Story Puzzle/Community Canvas/Continue This (co-creation); Decision Room (practical group decisions); Question Chain and friend games (participation designed around mutual friends); Social Garden (relationship-centered, low-pressure progress). These are **GemGram proposals**, not Instagram observations.

### 3–5 candidate signature experiences

1. **GemDrop:** temporary, audience-bounded moments for a Circle or event.
2. **Daily Challenge:** one safe, reviewed prompt that makes participation easy.
3. **Story Puzzle / Continue This:** creator-attributed group storytelling.
4. **Decision Room:** a practical way for a small group to decide together.
5. **Community Canvas:** a shared artifact that makes collaboration visible.

The first two are the strongest MVP experiments. Keep the others as roadmap candidates until usage and moderation data justify investment.

### Do not build initially

- All 30 ideas at once; full DMs/calls, video Live, large public communities, AI Host, AI Remix, Social Map/live location, random matching, anonymous posts/messages, Sound Chain/music licensing, prediction scoring, global leaderboard, or pressure-based streaks.
- Avoid monetized voting/betting, exact location sharing, public anonymity, automatic AI posting, and ranking users by follower/like volume.
- Avoid copying Instagram's brand, layout, icons, visual assets, source, private APIs, or screen-by-screen interaction design. Create GenGram's own visual identity and interaction language.

### CREATE → PARTICIPATE → CONNECT → COLLABORATE → RETURN

- **CREATE:** one image/text post or GemDrop.
- **PARTICIPATE:** react/comment or answer a Daily Challenge.
- **CONNECT:** follow users, join a Circle, and receive a useful notification.
- **COLLABORATE:** graduate into Story Puzzle, Decision Room, or Canvas after the core loop works.
- **RETURN:** return because friends and communities have new meaningful activity, with opt-in reminders and no punitive streak loss.

## PART 5 — Development roadmap

| Phase | Scope and dependencies | Backend work | Frontend work | Database work | Realtime work | Testing | Security/safety | Acceptance criteria |
|---|---|---|---|---|---|---|---|---|
| **0 — Architecture** | Product decisions, threat model, API contracts, accessible design system, data lifecycle. No feature dependency. | Modular API skeleton plan, auth strategy, error/pagination conventions, logging/metrics design. | Route map, semantic component system, visual tokens, responsive prototypes. | Entity/relationship diagram, migration strategy, retention/deletion plan. | Decide event boundaries; no realtime deployment yet. | Test strategy, test data plan, browser/device matrix. | Abuse cases, account/age policy review, consent and data minimization, threat model. | Approved product scope, architecture decision records, endpoint/data contracts, acceptance checklist, and privacy/safety gates exist before app coding. |
| **1 — Core social platform** | Auth → Profile → Social Graph → Post/Media → Feed → Like/Comment → Search/Notifications. | Registration/session, profile, follow, upload, post CRUD, cursor feed, likes/comments, search, notification creation. | Sign-in, onboarding/profile, search, feed, composer, post card, interactions, responsive shell. | Users/sessions/media/posts/follows/likes/comments/notifications; constraints and indexes. | In-app notifications can initially refresh/poll; no chat sockets. | Unit/API/integration tests for auth, ownership, cursors, mutations; accessibility and responsive smoke checks. | Secure cookies, CSRF, rate limits, media validation, block/report, private key/secret handling, account deletion. | A new user can find/follow someone, publish a photo/text post, see it in a feed, like/comment, and receive an activity notification; errors recover without losing drafts. |
| **2 — Instagram-like baseline (original implementation)** | Phase 1 complete; add Stories/Highlights, saves/collections, sharing, basic preferences and content discovery. | Story lifecycle/expiry, collections, repost/share attribution, topic search, recommendation controls (rule-based initially). | Story viewer/composer, profile content tabs, saved collections, share sheet, Explore/search. | Stories/highlights, collections/members, reposts, topic tags, preference and audience tables, expiry jobs. | Realtime is not required except activity refresh; Stories can use ordinary fetch/push. | Expiry, audience-authorization, sharing attribution, media playback, screen reader, upload cases. | Explicit audience previews, close-friends/Circle semantics, report/block, content labels, moderation queue. | User can publish a temporary story and curate it, save/share eligible content, and control audiences; hidden/expired/private content is not returned to unauthorized users. |
| **3 — GemGram signature features** | Phase 1 safety/core + Phase 2 media/audience. Launch GemDrop and Daily Challenge only as gated experiments. | GemDrop audience/expiry service; challenge schedule, reviewed prompts, submission/gallery API, abuse metrics. | GemDrop create/view and expiry states; opt-in challenge card, submission, skip, and gallery. | GemDrop/audience/expiry; challenge/prompt/submission; moderation/report fields. | No socket required initially; durable events and batched notifications. | Audience leakage, expiry jobs, abuse/report flows, challenge availability and timezone tests. | Friend/Circle audience, no exact location, safe prompt approval, user opt-outs and rate controls. | Invite cohort completes CREATE→PARTICIPATE loop; user can skip, delete, report, and control audience; no unsafe prompt or cross-audience leak. |
| **4 — AI** | Consent framework, data deletion, provenance, moderation and successful signature metrics. | AI provider abstraction, job queue, policy screening, audit/retention, user-approved publication. | User-initiated suggestion flow, edit/approve/discard, AI disclosure and failure UI. | AI job/provider/version/consent/provenance records; minimal prompt/context retention. | Job status push/poll only. | Prompt injection, unsafe output, latency, disclosure, deletion, provider outage, bias/red-team scenarios. | No autonomous sends; no model training on private content by default; no face/voice misuse; human review and appeals. | AI Social Host produces only reviewed/editable suggestions on explicit request, or safely refuses; it never posts or notifies without user approval. |
| **5 — Communities/games** | Core moderation and Groups/Circles; phase-3 participation data. Add Temporary Rooms, Vibe Battle, Question Chain, selected friend games, Decision Room, Story Puzzle/Canvas in slices. | Membership/roles, poll/vote systems, game lifecycle, collaboration revisions, moderation and abuse limits. | Room/duel/game flows, invites, collaborative editor, results and opt-outs. | Rooms/members/roles, games/votes, puzzle segments, canvas operations/snapshots. | WebSocket for rooms/canvas/collab with persistence-first events, replay, auth revocation. | Concurrency, reconnect/replay, cross-room authorization, anti-brigade, moderation, fairness, deletion/expiry. | Invite limits, age-compatible access, report/block, rate caps, no monetary rewards, no anonymous public posting. | Small groups can create, participate, collaborate, close/expire, and report abuse; unauthorized members cannot read events after removal. |
| **6 — Scale, safety and production** | Evidence of retention/value; operational maturity; privacy/safety review. Add only justified features, evaluate Map/Random Friend/AI Remix later. | Observability, queue resilience, storage/CDN, search tuning, moderation case tooling, backup/restore, data export/delete. | Performance, degraded-network/offline behavior, accessibility audit, localization, admin/staff tools separated from user UI. | Index/partition review, retention jobs, audit schema, backup, restore and deletion proofs. | Scale/reconnect tests, notification delivery retries, idempotent event processing. | Load, security, accessibility, abuse simulations, disaster recovery, migration rollback. | Incident response, appeals, privacy review, vendor assessment, child safety policy, precise location ban unless separately approved. | SLOs and on-call ownership defined; restore/delete/report cases verified; abuse queues staffed; launch criteria met for each enabled feature. |

## PART 6 — Master design decisions and API/data boundaries

### API surface (proposed)

| Domain | Core endpoints |
|---|---|
| Auth/session | `POST /api/v1/auth/register`, `/login`, `/logout`, `/refresh`; `GET /api/v1/me` |
| Profile/search/graph | `GET /api/v1/users/:handle`; `PATCH /api/v1/me/profile`; `GET /api/v1/users?q=`; `PUT/DELETE /api/v1/users/:id/follow` |
| Media/posts/feed | `POST /api/v1/media/upload-intents`; `POST /api/v1/posts`; `GET /api/v1/feed?cursor=`; `GET/PATCH/DELETE /api/v1/posts/:id` |
| Engagement | `PUT/DELETE /api/v1/posts/:id/like`; `GET/POST /api/v1/posts/:id/comments`; `DELETE /api/v1/comments/:id`; `PUT /api/v1/posts/:id/save` |
| Stories/community | `POST/GET /api/v1/stories`; `GET /api/v1/stories/:id`; `POST /api/v1/gemdrops`; `/api/v1/communities/:id/...` |
| Notifications/moderation | `GET /api/v1/notifications?cursor=`; `PATCH /api/v1/notifications/:id`; `POST /api/v1/reports`; `POST /api/v1/blocks` |
| Later feature APIs | `/api/v1/challenges`, `/battles`, `/decision-rooms`, `/question-chains`, `/continuations`, `/canvases`, `/ai-suggestions` as defined in each feature spec above. |

Endpoint shapes are planning contracts, not implementation. Before coding, settle authentication cookie/CSRF behavior, response schema/versioning, media-upload limits, cursor semantics, and authorization matrix.

### Core entities

`User`, `Session`, `Profile`, `Follow`, `Block`, `Mute`, `Circle`, `CircleMember`, `MediaAsset`, `Post`, `PostAudience`, `Like`, `Comment`, `Story`, `Highlight`, `Collection`, `CollectionItem`, `Notification`, `Report`, `ModerationCase`, `Challenge`, `ChallengeSubmission`, `GemDrop`, `GemDropAudience`, and `AuditEvent`.

Use PostgreSQL for durable state. Use object storage for media. Use optional Redis/queue only when workload requires ephemeral presence, fanout, or background processing. Do not make WebSocket messages the durable source of truth.

### Folder structure (proposed monorepo)

```text
GemGram/
  apps/
    web/src/{app,components,features,lib,styles}
    api/src/{modules,plugins,common}
  packages/
    contracts/src
    db/prisma
  infra/
    docker-compose.yml
  docs/
    product/
    architecture/
    safety/
```

Feature modules: `auth`, `profiles`, `social-graph`, `feed`, `posts`, `media`, `stories`, `gemdrops`, `challenges`, `comments`, `likes`, `search`, `notifications`, `communities`, `moderation`, `ai`.

## Product recommendation

### How many feature areas exist?

The product map has **17 architecture areas (A–Q)** and **30 named GemGram concepts**, plus the core social foundation and the 38-area Instagram reference inventory.

### What is the true MVP?

Authentication, profile, follow graph/Circles, safe image/text post creation, chronological feed, likes, comments, search, in-app notifications, responsive accessible UI, and block/report/moderation basics. Add **GemDrop** as the first signature experiment, restricted to text/photo, explicit friend/Circle audiences, and one expiry rule. Daily Challenge can be the next gated experiment after GemDrop is stable.

Real-time messaging, Stories/Highlights, Vibe Battle, AI Social Host, AI Remix, location map, anonymous content, live calls, and the remaining games are later releases. The supplied guide's broad MVP list is captured as product input, but it is too large for a first validated release.

### Recommended first feature to implement

**Authentication and session foundation**, because every profile, social relationship, audience permission, post action, and safety control depends on verified identity and authorization. The first user-visible vertical slice should then be profile → follow → post → feed → like/comment, followed by GemDrop.

### Exact next development step

Before writing application code, hold a product/architecture decision review and approve this spec's open launch assumptions: age/eligibility policy, public-vs-private profile policy, Circle membership model, MVP media limits, moderation ownership/response targets, data retention/deletion, and whether GemDrop is the first launch differentiator. Record decisions in `docs/architecture/decisions/` and update this master spec. After approval, create Phase 0 workspace foundations and executable API/database contracts; do not start feature UI until those are settled.

## Source register — public Instagram references

These are first-party public materials, used only to support high-level feature existence/capability. Historical announcements may describe tests or rollouts that have since changed.

- **[I1]** [Meta for Business: hashtags and discovery](https://business-auth.facebook.com/business/learn/lessons/get-more-instagram-followers-for-your-business?locale=en_GB)
- **[I2]** [Meta for Business: Instagram Stories, archive, Highlights](https://eventsmanager.facebook.com/business/learn/lessons/instagram-stories)
- **[I3]** [Meta: Introducing Instagram Reels](https://about.fb.com/news/2020/08/introducing-instagram-reels/)
- **[I4]** [Meta: New Instagram DM features (2025)](https://about.fb.com/news/2025/02/new-instagram-dm-features-stay-connected/)
- **[I5]** [Meta: Broadcast Channels](https://about.fb.com/news/2023/02/instagram-broadcast-channels-creators-deepen-connections-with-followers/)
- **[I6]** [Meta: Instagram reposts, Map, and Friends tab (2025)](https://about.fb.com/news/2025/08/new-instagram-features-help-you-connect/)
- **[I7]** [Meta: Teen Accounts and built-in protections](https://about.fb.com/news/2024/09/instagram-teen-accounts/)
- **[I8]** [Meta: recommendation/content controls, India (2026)](https://about.fb.com/news/2026/11/an-update-on-the-content-we-recommend-on-instagram-in-india/)
- **[I9]** [Meta: safety tools—Hidden Words, Limits, Restrict, Block (2026)](https://about.fb.com/news/2026/05/protecting-players-and-fans-during-fifa-world-cup-2026/)
- **[I10]** [Meta: collaborative collections](https://about.fb.com/ja/news/2023/03/collaborativecollection/)
- **[I11]** [Meta: Instagram Live Rooms](https://about.fb.com/news/2021/03/doubling-up-on-instagram-live-with-live-rooms/)
- **[I12]** [Meta: Notes, Group Profiles and sharing features](https://about.fb.com/news/2022/12/sharing-features-on-instagram-Notes-group-profiles-and-more/)
- **[I13]** [Meta: Professional Dashboard Best Practices](https://about.fb.com/news/2024/10/best-practices-education-hub-creators-instagram/)
- **[I14]** [Meta: Creator Marketplace](https://about.fb.com/news/2024/02/creator-marketplace-for-brands-and-creators-to-collaborate-on-instagram/)
- **[I15]** [Meta: AI-generated and manipulated media labels](https://about.fb.com/news/2024/04/metas-approach-to-labeling-ai-generated-content-and-manipulated-media/)
- **[I16]** [Meta: Accounts Center, access and download information](https://about.fb.com/news/2023/10/manage-your-information-across-apps/)
- **[I17]** [Meta: Instagram Plus and optional profile/Story features (2026)](https://about.fb.com/ltam/news/2026/06/presentamos-instagram-plus/)
- **[I18]** [Meta: Edits video-creation app and tools](https://about.fb.com/news/2025/04/introducing-edits-streamlined-video-creation-app/)
- **[I19]** [Meta: Instants ephemeral photo sharing (2026)](https://about.fb.com/news/2026/05/instants-share-in-the-moment/)
- **[I20]** [Meta: standalone Direct app test (2026)](https://about.fb.com/news/2026/11/introducing-direct-an-app-just-for-messaging/)
- **[I21]** [Meta: Collabs and Add Yours prompts](https://about.fb.com/news/2023/08/music-and-collabs-on-instagram/)
- **[I22]** [Meta: subscriptions and subscriber content](https://about.fb.com/news/2022/07/new-ways-for-creators-to-connect-with-subscribers-on-instagram/)
- **[I23]** [Meta: DM edits, read receipts, voice replies, and chat themes](https://about.fb.com/news/2024/03/instagram-dm-updates/)
- **[I24]** [Meta: Messaging features for Instagram, including video calls](https://about.fb.com/news/2020/09/new-messaging-features-for-instagram/)

**Verification note:** These sources are cited as public documentation, not proof of the entire current product UI. The direct REA observation remains limited to the logged-out root surface described at the beginning of this document.
