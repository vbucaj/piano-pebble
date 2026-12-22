# PianoPebble commercialization plan

**Decision record · December 21, 2026 · Draft for a private pilot**

PianoPebble helps a parent turn a teacher's assignment into a short practice session, even when the parent cannot read music. The business question is whether families still value that help once they have scanned the whole book.

The [engineering guide](family-plans.md) covers configuration, checkout, data, tests and failure handling. Prices below are **US dollar hypotheses** for testing. No price, conversion target or revenue projection is an observed result.

## Who pays and why

The first buyer is an adult supporting a beginning pianist between lessons. The teacher already chooses the music. A family should be able to use that music and get useful guidance on the first visit, without asking the teacher to learn a new system. Later a teacher can introduce the app to a studio and assign practice directly.

| Moment                 | What the family needs                                      | Product response                                                          |
| ---------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------- |
| After the lesson       | Remember the assignment                                    | Add a page, hear the piece, save a lesson and a practice task             |
| At the piano           | Know where to start                                        | Show one exercise based on a saved task or bookmark                       |
| During practice        | Know which key to play, what to listen for and when to try | Animated score and keyboard, parent prompt, short repetitions             |
| After practice         | See a small sign of progress                               | Explicit daily check-in, seven-day count and a next exercise              |
| Before the next lesson | Know what to ask the teacher                               | Later, a parent summary with areas the family has identified as difficult |

A scanner can be useful once. The reason to subscribe should be help with the next practice session. [GrandScore](https://grand-score.com/en/piano-practice-for-parents) also targets non-reading parents. [Soundslice](https://www.soundslice.com/plans/) bundles recognition with practice tools and [Simply Piano](https://piano-help.hellosimply.com/en/articles/2749747-learn-with-your-family-in-simply-piano-multiple-profiles) supports household profiles. We should test whether connecting assigned music, parent prompts and daily follow-through makes the difference for our families.

## Showing the offer before a scan

The web pilot shows the Free allowance and the configured monthly Plus price beside the scan and sample actions on both home screens. **Compare plans** opens the price breakdown, including one-time purchases. Families can play a sample or continue a saved lesson without opening it. The home screen never assumes that the selected child is the paying parent. If prices cannot load, keep free practice available and omit the price.

### Competitor observations

These are product descriptions and individual reviews collected December 21, 2026. They suggest what to test. They do not establish how often a complaint occurs or predict conversion.

| Evidence                                                                                                                                                                                                                                                                                                                                               | Implication for PianoPebble                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Halbestunde](https://app.halbestunde.com/) describes ten free measures alongside its upload invitation. [PlayScore](https://www.playscore.co/faq/) points visitors to prices on its main screen without requiring login.                                                                                                                              | Make the limit visible before someone photographs a page. Keep prices and pack details one tap away.                                                                                                                      |
| [GrandScore](https://grand-score.com/en/piano-practice-for-parents) helps non-reading parents use their child's printed assignments. It includes a free monthly photo score and reserves slower tempo and other practice controls for Premium.                                                                                                         | Keep replay and tempo changes free. Give the parent a concrete cue about what to listen for and a next step on the same assignment tomorrow.                                                                              |
| [Soundslice](https://www.soundslice.com/plans/) offers scanning, saved loops and practice history. [Simply Piano](https://piano-help.hellosimply.com/en/articles/2749747-learn-with-your-family-in-simply-piano-multiple-profiles) supports individual progress for up to five family profiles.                                                        | Test whether parents will return for a useful weekly recap for each learner, including in weeks with no scans.                                                                                                            |
| [Simply Piano reviews](https://apps.apple.com/us/app/simply-piano-learn-piano-fast/id1019442026?platform=iphone&see-all=reviews) include frustration with subscription prompts and affordability. A [PlayScore reviewer](https://apps.apple.com/us/app/playscore-2/id1449591118?see-all=reviews) described repeated captures that still sounded wrong. | Let people try a sample without signup. Explain what consumes a credit. Test a short correction window for the same page because a playable result can still be wrong. Current successful rescans consume another credit. |
| [Practice Space](https://www.practicespaceapp.com/music-practice/automatic-lesson-emails) delivers lesson notes and assignments to families.                                                                                                                                                                                                           | Try a recap in the app first. Let the child mark a tricky measure and give the parent one question to bring to the next lesson. No automatic sharing.                                                                     |

### How to evaluate it

Following [Nielsen Norman Group’s guidance on progressive disclosure](https://www.nngroup.com/articles/progressive-disclosure/), keep the decision people face now on the first screen and defer purchase controls. Compare the previous header-only version against the new summary. Include new families and returning learners on small phones.

1. Before any tap, ask what they can do for free, what counts as a scan, and what Plus costs. Record whether they distinguish device and server scans.
2. Ask them to try a lesson, then to find the cost of ten extra scans without subscribing. Observe first tap, time to start practicing, and whether anyone opens the camera to find pricing.
3. Ask what they would do after a bad scan. Watch for uncertainty about retries. Test credit recovery separately from the homepage.
4. Keep the summary only if more parents can explain the offer and starting a practice session stays just as easy. For the recap, compare return visits in weeks with no uploads. No tracking was added for this experiment.

## Offer to test

| Product     |                Proposed US price | Included successful pages | Intended customer                                   | Pilot status                         |
| ----------- | -------------------------------: | ------------------------- | --------------------------------------------------- | ------------------------------------ |
| Free        |                               $0 | 2 per calendar month      | Trying the app on real homework                     | Implemented with a parent invitation |
| Plus        |                    $4.99 monthly | 25 per subscription month | A learner practicing most weeks                     | Monthly sandbox checkout             |
| Plus annual |                  $39.99 annually | 25 each month             | A family confident it will use the service all year | Proposed                             |
| Family      | $7.99 monthly or $69.99 annually | 75 shared per month       | Up to five learners with a household dashboard      | Phase 2                              |
| Extra 10    |                       $2.99 once | 10 additional pages       | Occasional use                                      | Optional sandbox price               |
| Extra 30    |                       $5.99 once | 30 additional pages       | A new book                                          | Optional sandbox price               |
| Extra 75    |                      $11.99 once | 75 additional pages       | A larger collection                                 | Optional sandbox price               |

**One household, one scan balance.** Free and Plus can both buy packs. The price shown comes from Stripe. Start with the smallest pack if choice becomes distracting. The monthly allowance resets without rollover. Extra credits never expire and are spent only after the included allowance. There is no automatic top-up.

**What families keep.** Listening, editing, playing slowly, replaying, manual entry and revisiting saved lessons remain available without a subscription. Changing billing status never deletes a saved lesson. Device-local data can still be lost if the family clears storage.

**What we are actually selling in this pilot.** With billing enabled, only successful _server_ scans are metered. Local scanning remains free. All saved profiles get the daily exercise so we can evaluate repeat use before paywalling it. The app does not enforce paid profile limits, include unlimited paid AI calls or require payment to access a learner's records. With billing off, existing web server scans remain unmetered too. The test differs from a full subscription release. Families who prefer local scanning have little financial reason to upgrade today.

## Product sequence

### Phase 1A — this feature branch

- Use parent invitations and Stripe test mode on the web. Try Free, monthly Plus, optional packs and the hosted management portal. Keep purchases away from lesson playback.
- Give each saved learner one daily focus. Start with an unfinished plan, then the most recent lesson. Practice one passage, mark completion and return tomorrow. Keep a private seven-day count. This is self-reported activity. It says nothing about note accuracy or mastery.
- Ask parents whether the exercise helped them sit down and start practice, whether the suggested measure made sense and whether they would return after finishing the book.
- Exit when families can complete the loop unassisted, quota accounting survives retries and concurrent devices, and parents understand the difference between included scans and purchased credits. No live charges in this phase.

### Phase 1B — paid web pilot gates

1. Verify adult account ownership, recovery, family membership and account deletion. Preserve existing local profiles and library access. Provide a support path for billing errors.
2. Run a full Stripe sandbox lifecycle with real test credentials. Add verified webhook processing, reconciliation, refunds, dispute handling, duplicate-scan protection and a tested migration and rollback plan. Review taxes, terms, accessibility, parental consent and privacy for the launch market.
3. Validate a premium coaching benefit, such as a weekly plan personalized from parent feedback. Keep a useful free exercise. Measure AI cost and cap paid calls before bundling them.
4. Decide whether to authorize on-device scans online. Test the cost in lost offline use and privacy expectations before imposing any new restriction. If one photograph contains multiple pages, define how the UI counts and previews them first.
5. Decide whether to enable annual Plus. Require monthly allowance windows even if the invoice is annual. Test leap years, cancellation and changing billing dates. Require an explicit separate release decision for live billing.

### Phase 2 — retention and families

Add the Family plan, shared household management, secure cross-device synchronization, optional reminders, weekly parent summaries and adaptive exercises informed by explicit feedback. Design a migration for existing multi-learner families before considering one-learner limits on Free or Plus. Test Apple purchases and subscription restoration on iOS before enabling sales there.

### Phase 3 — teaching network

Pilot teacher invitations, assignments, feedback and studio plans. Start with a free teacher referral path. Explore optional microphone or MIDI feedback separately. Never infer learning outcomes from time spent or a completion button.

## How to evaluate the pilot

Start with 20–30 volunteer families recruited through a few piano teachers. Include one-child and sibling households, light users and families who scan books in batches. Have them try a real assignment and observe practice over four weeks. Ask returning families again at 90 days. Begin with interviews and voluntary check-ins. The branch adds **no analytics or advertising SDK**.

| Question                            | Measurement and decision                                                                                                                                                                     |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Can a family get started?           | Of families that begin, how many open a playable assignment and complete a first exercise within seven days? Investigate scan failures separately from unclear instructions.                 |
| Does it become a habit?             | Count distinct practice days per learner, then households with at least one active learner in days 22–28 and 84–90. Compare families with and without another scan after week one.           |
| Does the subscription earn renewal? | Ask parents to choose Free, Plus or a pack at displayed prices. After a paid pilot, measure first renewal, cancellations and pack repurchase separately. Simulated checkout is not revenue.  |
| Is metering fair?                   | Track support reports, failed recognitions, rescans, cap hits and how many families prefer the on-device reader. If everyone only needs a new book, favor packs over a more restrictive cap. |
| Can it pay for itself?              | Measure recognition and coaching costs at typical and full allowance use. Subtract payment fees, refunds, support and service costs before allocating acquisition spend.                     |

For a $4.99 monthly test price, 25 fully used scans leave about $0.20 of gross revenue per included scan **before** fees, coaching and all other costs. The 75-pack yields about $0.16 per scan. These are upper bounds on what we can spend, not margins. Track monthly recurring revenue separately from one-time pack sales. Model annual revenue over the service period. Compare the value of a teacher referral with the cost of acquiring a family directly.

**Review decision.** If returning families value coaching even in weeks with no new scans, prioritize Plus and invest in daily guidance. If use is concentrated in book imports, make packs the primary offer. If many families fail to get a playable first page, fix recognition and recovery before adding more paid tiers.
