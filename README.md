# mtvdesign

One place for every UI piece we build, so every site stays on brand and a person or an AI agent can grab a piece fast.

- **One file each.** Copy a `.tsx` file into your React 18/19 app. No design system to install.
- **Our tokens.** Colors, radii, type and motion come from `tokens/tokens.css`. Light and dark.
- **A prompt for every piece.** Paste `PROMPT.md` into your AI coding agent to rebuild the piece in your stack.
- **A gallery.** Search, filter, switch light and dark, copy code or prompt.

Look: near monochrome ink on warm ivory, real depth, quiet movement, pill buttons, big rounded cards. Read [BRAND.md](BRAND.md).

## Use a piece

```bash
# 1. copy the tokens once
cp tokens/tokens.css your-app/src/
# 2. copy one piece
cp components/search-field/SearchField.tsx your-app/src/
```

```tsx
import "./tokens.css";
import { useState } from "react";
import SearchField from "./SearchField";

export default function Page() {
  const [q, setQ] = useState("");
  return <SearchField value={q} onChange={setQ} placeholder="Search trades" onSearch={(v) => console.log(v)} />;
}
```

Dark mode: put `data-theme="dark"` on any parent.

## Run the gallery

```bash
npm install
npm run gallery
```

Other commands: `npm run new -- my-piece "My piece" Cards`, `npm run preview`, `npm run index`, `npm run check`. See [AGENTS.md](AGENTS.md) for how to add a piece.

## All pieces

<!-- grid:start -->

### Backgrounds

<table>
<tr>
<td valign="top" width="33%"><img src="components/plan-field/preview-light.png" width="300" alt="Plan Field" /><br /><b><a href="components/plan-field">Plan Field</a></b><br /><sub>A canvas of faint dots with a slow price line drawn in dots, for the background behind a card.</sub></td>
</tr>
</table>

### Cards

<table>
<tr>
<td valign="top" width="33%"><img src="components/bento-grid/preview-light.png" width="300" alt="BentoGrid" /><br /><b><a href="components/bento-grid">BentoGrid</a></b> (Cue)<br /><sub>A bento grid of journal tiles: net result in R with a drawn chart, a journaling streak, rules followed and a lesson, revealed on scroll.</sub></td>
<td valign="top" width="33%"><img src="components/cell-to-card-calendar-expansion/preview-light.png" width="300" alt="Calendar Expansion" /><br /><b><a href="components/cell-to-card-calendar-expansion">Calendar Expansion</a></b> (Cue)<br /><sub>A trading calendar where a day cell grows into a card with that day's result in R, and days with no trades say so.</sub></td>
<td valign="top" width="33%"><img src="components/flex-accordion-cards/preview-light.png" width="300" alt="Flex Accordion Cards" /><br /><b><a href="components/flex-accordion-cards">Flex Accordion Cards</a></b> (Cue)<br /><sub>A row of cards where the open one grows with flex-grow and reveals its lesson, while the others fold into labeled strips.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/layer-context-menu-preview/preview-light.png" width="300" alt="LayerMenu" /><br /><b><a href="components/layer-context-menu-preview">LayerMenu</a></b> (Cue)<br /><sub>A right-click menu for a chart layer or journal block, with a live preview card that shows what each action does.</sub></td>
<td valign="top" width="33%"><img src="components/sheen-card/preview-light.png" width="300" alt="Sheen Card" /><br /><b><a href="components/sheen-card">Sheen Card</a></b><br /><sub>The big rounded card with a hairline ring, soft shadow, dark mode top sheen and an optional lift on hover.</sub></td>
<td valign="top" width="33%"><img src="components/stat-hero/preview-light.png" width="300" alt="Stat Hero" /><br /><b><a href="components/stat-hero">Stat Hero</a></b><br /><sub>A big count-up number with a label, one sentence and a row of small stats.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/voice-wired-day-planner-card/preview-light.png" width="300" alt="DayPlanner" /><br /><b><a href="components/voice-wired-day-planner-card">DayPlanner</a></b> (Cue)<br /><sub>A trading day plan card with filter pills, a status timeline, a visual voice note pill and a day picker.</sub></td>
<td valign="top" width="33%"><img src="extras/3d-book-carousel-reading-mode/preview-light.png" width="300" alt="3D Book Carousel" /><br /><b><a href="extras/3d-book-carousel-reading-mode">3D Book Carousel</a></b> (Cue)<br /><sub>A shelf of 3D books that open from the spine, with a reading mode for the centered one.</sub></td>
<td valign="top" width="33%"><img src="extras/3d-envelope-stamp-collector/preview-light.png" width="300" alt="Envelope Stamp Collector" /><br /><b><a href="extras/3d-envelope-stamp-collector">Envelope Stamp Collector</a></b> (Cue)<br /><sub>Two stacked 3D envelopes whose stamp cards fly out, swap places and fly back in.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/arc-fan-card-stack/preview-light.png" width="300" alt="Arc Fan Card Stack" /><br /><b><a href="extras/arc-fan-card-stack">Arc Fan Card Stack</a></b> (Cue)<br /><sub>A stack of art cards that fans out into a gentle arc on hover, and raises one card with its number on click.</sub></td>
<td valign="top" width="33%"><img src="extras/cd-peek-music-card/preview-light.png" width="300" alt="CD Peek Music Card" /><br /><b><a href="extras/cd-peek-music-card">CD Peek Music Card</a></b> (Cue)<br /><sub>A music card with a spinning disc peeking from its top edge that opens, swipes between songs and shows synced lyrics.</sub></td>
<td valign="top" width="33%"><img src="extras/chained-spring-arc-carousel/preview-light.png" width="300" alt="Arc Carousel" /><br /><b><a href="extras/chained-spring-arc-carousel">Arc Carousel</a></b> (Cue)<br /><sub>A fanned wheel of cards on an arch that trail each other on chained springs.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/expandable-product-grid/preview-light.png" width="300" alt="Expandable Product Grid" /><br /><b><a href="extras/expandable-product-grid">Expandable Product Grid</a></b> (Cue)<br /><sub>A calm grid of cards where the picked card grows in place and the others line up beside it.</sub></td>
<td valign="top" width="33%"><img src="extras/live-huddle-call-card/preview-light.png" width="300" alt="Live Huddle Call Card" /><br /><b><a href="extras/live-huddle-call-card">Live Huddle Call Card</a></b> (Cue)<br /><sub>A live group-call card where the Join button splits into mic, camera, share and leave controls.</sub></td>
<td valign="top" width="33%"><img src="extras/morphing-blob-testimonial-cards/preview-light.png" width="300" alt="Morphing Blob Cards" /><br /><b><a href="extras/morphing-blob-testimonial-cards">Morphing Blob Cards</a></b> (Cue)<br /><sub>Testimonial cards that spring up on hover while a blurred gradient blob rises and keeps morphing.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/phone-shaped-magazine-reader/preview-light.png" width="300" alt="Phone Shaped Magazine Reader" /><br /><b><a href="extras/phone-shaped-magazine-reader">Phone Shaped Magazine Reader</a></b> (Cue)<br /><sub>A magazine in one scroll inside a phone-shaped screen, with parallax art and a pull-up to the next article.</sub></td>
<td valign="top" width="33%"><img src="extras/pill-hover-lightbox/preview-light.png" width="300" alt="Pill Hover Lightbox" /><br /><b><a href="extras/pill-hover-lightbox">Pill Hover Lightbox</a></b> (Cue)<br /><sub>A picture card with a glass hover pill that opens into a zoomable full-screen viewer with a menu bar.</sub></td>
<td valign="top" width="33%"><img src="extras/portal-card-flythrough/preview-light.png" width="300" alt="Portal Card" /><br /><b><a href="extras/portal-card-flythrough">Portal Card</a></b> (Cue)<br /><sub>A 3D card that is a window into a dusk world, with a fly-through when you click it.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/synt-x-hardware-media-player/preview-light.png" width="300" alt="Hardware Media Player" /><br /><b><a href="extras/synt-x-hardware-media-player">Hardware Media Player</a></b> (Cue)<br /><sub>A small hardware-style media player with a screen, speaker grille and three keys, tilting toward the pointer.</sub></td>
<td valign="top" width="33%"><img src="extras/tilt-stack-drop-cards/preview-light.png" width="300" alt="Tilt Stack Drop Cards" /><br /><b><a href="extras/tilt-stack-drop-cards">Tilt Stack Drop Cards</a></b> (Cue)<br /><sub>A stack of tilted cards where the front card tumbles off the bottom and rejoins at the back.</sub></td>
</tr>
</table>

### Charts

<table>
<tr>
<td valign="top" width="33%"><img src="components/calendar-month/preview-light.png" width="300" alt="Calendar Month" /><br /><b><a href="components/calendar-month">Calendar Month</a></b><br /><sub>A month grid with a result on each day, a today ring, week totals and arrow key moves.</sub></td>
<td valign="top" width="33%"><img src="components/cohort-retention-chart/preview-light.png" width="300" alt="CohortRetention" /><br /><b><a href="components/cohort-retention-chart">CohortRetention</a></b> (Cue)<br /><sub>A weekly cohort retention chart: a curve above a triangle heatmap of how many members are still journaling, shaded with ink opacity.</sub></td>
<td valign="top" width="33%"><img src="components/equity-line/preview-light.png" width="300" alt="Equity Line" /><br /><b><a href="components/equity-line">Equity Line</a></b><br /><sub>A pure SVG equity curve with a soft wash, a baseline and a keyboard crosshair tooltip.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/sparkline-tile/preview-light.png" width="300" alt="Sparkline Tile" /><br /><b><a href="components/sparkline-tile">Sparkline Tile</a></b><br /><sub>A small stat tile with a big value, a change chip and a tiny line with a last point dot.</sub></td>
<td valign="top" width="33%"><img src="components/team-progress-graph/preview-light.png" width="300" alt="TeamProgress" /><br /><b><a href="components/team-progress-graph">TeamProgress</a></b> (Cue)<br /><sub>A weekly plan progress graph: one line per track against a plan line, with a checklist list whose counts and percent always agree.</sub></td>
</tr>
</table>

### Navigation

<table>
<tr>
<td valign="top" width="33%"><img src="components/expanding-pill-navbar-system/preview-light.png" width="300" alt="PillNav" /><br /><b><a href="components/expanding-pill-navbar-system">PillNav</a></b> (Cue)<br /><sub>A compact capsule navbar that widens and grows into a menu panel with links, a weekly streak and account items.</sub></td>
<td valign="top" width="33%"><img src="components/magnetic-pill-tab-bar/preview-light.png" width="300" alt="MagneticTabs" /><br /><b><a href="components/magnetic-pill-tab-bar">MagneticTabs</a></b> (Cue)<br /><sub>A tab bar where a soft pill springs to the hovered item, stretches on the way, leans toward the pointer and plays a quiet thock.</sub></td>
<td valign="top" width="33%"><img src="components/phone-nav/preview-light.png" width="300" alt="Phone Nav" /><br /><b><a href="components/phone-nav">Phone Nav</a></b><br /><sub>A floating pill bottom bar for phones with four tabs and a raised center plus button.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/scrollspy-line-navigation/preview-light.png" width="300" alt="ScrollSpyArticle" /><br /><b><a href="components/scrollspy-line-navigation">ScrollSpyArticle</a></b> (Cue)<br /><sub>A short lesson with a column of tiny lines that grow as each section scrolls into view.</sub></td>
<td valign="top" width="33%"><img src="components/sidebar-item/preview-light.png" width="300" alt="Sidebar Item" /><br /><b><a href="components/sidebar-item">Sidebar Item</a></b><br /><sub>A sidebar card with a text wordmark and nav rows that have an icon, label, active state, badge and an icon-only collapsed mode.</sub></td>
<td valign="top" width="33%"><img src="components/upward-profile-menu/preview-light.png" width="300" alt="ProfileMenu" /><br /><b><a href="components/upward-profile-menu">ProfileMenu</a></b> (Cue)<br /><sub>An account card that melts open upward into a menu with a Light, Dark and System switch.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/gradient-ring-profile-dropdown/preview-light.png" width="300" alt="Ring Profile Dropdown" /><br /><b><a href="extras/gradient-ring-profile-dropdown">Ring Profile Dropdown</a></b> (Cue)<br /><sub>A ring avatar and theme toggle that open a staggered profile menu on hover, tap or keyboard.</sub></td>
<td valign="top" width="33%"><img src="extras/shopmenu-header-with-cart/preview-light.png" width="300" alt="Shop Menu Header With Cart" /><br /><b><a href="extras/shopmenu-header-with-cart">Shop Menu Header With Cart</a></b> (Cue)<br /><sub>A shop header with three kinds of hover menus, a cart with quantities and a two step checkout, and a fly-to-cart animation.</sub></td>
</tr>
</table>

### Forms

<table>
<tr>
<td valign="top" width="33%"><img src="components/dual-copy-button/preview-light.png" width="300" alt="DualCopyButton" /><br /><b><a href="components/dual-copy-button">DualCopyButton</a></b> (Cue)<br /><sub>A copy button with a small menu to copy a note as text only or as text plus images.</sub></td>
<td valign="top" width="33%"><img src="components/expandable-book-search-palette/preview-light.png" width="300" alt="BookSearchPalette" /><br /><b><a href="components/expandable-book-search-palette">BookSearchPalette</a></b> (Cue)<br /><sub>A lesson and library search bar that expands into a filterable panel of results with generated cover art.</sub></td>
<td valign="top" width="33%"><img src="components/faq-card-with-contact/preview-light.png" width="300" alt="FAQCard" /><br /><b><a href="components/faq-card-with-contact">FAQCard</a></b> (Cue)<br /><sub>An FAQ card with numbered accordion rows and a contact form that calls your onSubmit and shows sent and error states.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/pill-buttons/preview-light.png" width="300" alt="Pill Buttons" /><br /><b><a href="components/pill-buttons">Pill Buttons</a></b><br /><sub>The quantlab button set: flat ink primary, quiet outline, text and icon buttons, with disabled and busy states.</sub></td>
<td valign="top" width="33%"><img src="components/search-field/preview-light.png" width="300" alt="Search Field" /><br /><b><a href="components/search-field">Search Field</a></b><br /><sub>A pill search field with a search icon, clear button and key hints: slash to focus, Esc to clear.</sub></td>
<td valign="top" width="33%"><img src="components/segmented-switch/preview-light.png" width="300" alt="Segmented Switch" /><br /><b><a href="components/segmented-switch">Segmented Switch</a></b><br /><sub>A pill segmented control with a sliding thumb, optional small counts and arrow key radio behavior.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/shade-star-rating/preview-light.png" width="300" alt="StarSlider" /><br /><b><a href="components/shade-star-rating">StarSlider</a></b> (Cue)<br /><sub>A five star rating bar you tap or drag, whose fill deepens in shades of ink.</sub></td>
<td valign="top" width="33%"><img src="components/theme-switch/preview-light.png" width="300" alt="Theme Switch" /><br /><b><a href="components/theme-switch">Theme Switch</a></b><br /><sub>A pill toggle for light, dark and system theme with sun, moon and screen icons and a sliding thumb.</sub></td>
<td valign="top" width="33%"><img src="components/zoom-onboarding-flow/preview-light.png" width="300" alt="ZoomOnboarding" /><br /><b><a href="components/zoom-onboarding-flow">ZoomOnboarding</a></b> (Cue)<br /><sub>A three step setup where a drawing of your journal zooms to the part each answer changes.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/add-product-wizard-modal/preview-light.png" width="300" alt="Add Product Wizard Modal" /><br /><b><a href="extras/add-product-wizard-modal">Add Product Wizard Modal</a></b> (Cue)<br /><sub>A four step modal wizard for adding a product, with draft saving, image upload and a publish confirmation.</sub></td>
<td valign="top" width="33%"><img src="extras/coupon-wave/preview-light.png" width="300" alt="Coupon Wave" /><br /><b><a href="extras/coupon-wave">Coupon Wave</a></b> (Cue)<br /><sub>An order card with a discount code field that opens into the applied code while a soft ink wave crosses the card.</sub></td>
<td valign="top" width="33%"><img src="extras/glossy-slider-call-button/preview-light.png" width="300" alt="Glossy Slider Call Button" /><br /><b><a href="extras/glossy-slider-call-button">Glossy Slider Call Button</a></b> (Cue)<br /><sub>A glossy ink pill button whose ivory slider grows to fill it on hover while a ringing phone slides in.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/sitefill-brand-autofill-card/preview-light.png" width="300" alt="Site Fill Profile Card" /><br /><b><a href="extras/sitefill-brand-autofill-card">Site Fill Profile Card</a></b> (Cue)<br /><sub>A form card that reads a website address and fills the profile fields one by one, with shimmer, a pixel-sharpening mark and editable results.</sub></td>
</tr>
</table>

### Lists

<table>
<tr>
<td valign="top" width="33%"><img src="components/agent-branch-tree/preview-light.png" width="300" alt="AgentBranchTree" /><br /><b><a href="components/agent-branch-tree">AgentBranchTree</a></b> (Cue)<br /><sub>A branch tree for a trading plan: a goal fans out into setup branches with risk budgets, one asks you before entry, and everything merges into a review.</sub></td>
<td valign="top" width="33%"><img src="components/kept-broke-row/preview-light.png" width="300" alt="Kept Broke Row" /><br /><b><a href="components/kept-broke-row">Kept Broke Row</a></b><br /><sub>A compact rule row with two pill choices, Kept and Broke it, that can also be left undecided.</sub></td>
<td valign="top" width="33%"><img src="components/leaderboard-stage/preview-light.png" width="300" alt="Leaderboard Stage" /><br /><b><a href="components/leaderboard-stage">Leaderboard Stage</a></b><br /><sub>A leaderboard with a top-three podium, big rank numbers, initials marks and ranked rows that show R and streak days.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/plan-steps/preview-light.png" width="300" alt="Plan Steps" /><br /><b><a href="components/plan-steps">Plan Steps</a></b><br /><sub>A plan as numbered steps you tick, each opening to its words, plus a second group of rules checked for you.</sub></td>
<td valign="top" width="33%"><img src="extras/painted-orb-sound-picker/preview-light.png" width="300" alt="Sound Wheel" /><br /><b><a href="extras/painted-orb-sound-picker">Sound Wheel</a></b> (Cue)<br /><sub>A sound picker card with a painted shader orb and names on a turning arc.</sub></td>
<td valign="top" width="33%"><img src="extras/phantom-infinite-gallery/preview-light.png" width="300" alt="Phantom Infinite Gallery" /><br /><b><a href="extras/phantom-infinite-gallery">Phantom Infinite Gallery</a></b> (Cue)<br /><sub>An infinite draggable grid of art tiles with a soft cursor veil, throw inertia, and a typed caption card that lands in the centre.</sub></td>
</tr>
</table>

### Feedback

<table>
<tr>
<td valign="top" width="33%"><img src="components/bell-notification-panel/preview-light.png" width="300" alt="NotificationCenter" /><br /><b><a href="components/bell-notification-panel">NotificationCenter</a></b> (Cue)<br /><sub>A bell with a count and a panel of trade alerts, rule warnings and review reminders you can answer and mark done.</sub></td>
<td valign="top" width="33%"><img src="components/dynamic-notch-activity-indicator/preview-light.png" width="300" alt="DynamicNotch" /><br /><b><a href="components/dynamic-notch-activity-indicator">DynamicNotch</a></b> (Cue)<br /><sub>A black notch that resizes and swaps its text to show what is running: import, session timer, sync.</sub></td>
<td valign="top" width="33%"><img src="components/empty-state/preview-light.png" width="300" alt="Empty State" /><br /><b><a href="components/empty-state">Empty State</a></b><br /><sub>A calm empty state with a big tight heading, one sentence, a ghost skeleton of rows and an optional pill action, plus a separate could not load state.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="components/notice-retry/preview-light.png" width="300" alt="Notice With Retry" /><br /><b><a href="components/notice-retry">Notice With Retry</a></b><br /><sub>A notice banner for a failed read with a Retry button that shows busy and ignores a second tap, plus a dismiss button.</sub></td>
<td valign="top" width="33%"><img src="components/notification-pile-drop/preview-light.png" width="300" alt="NotificationStack" /><br /><b><a href="components/notification-pile-drop">NotificationStack</a></b> (Cue)<br /><sub>Notifications as one folded pile that spreads into a full list, card by card.</sub></td>
<td valign="top" width="33%"><img src="extras/dynamic-island-feedback-notch/preview-light.png" width="300" alt="Dynamic Notch Poll" /><br /><b><a href="extras/dynamic-island-feedback-notch">Dynamic Notch Poll</a></b> (Cue)<br /><sub>A feedback poll that drops out of the header like a notch, in a tall list or a wide pill, and thanks you after one tap.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/expressive-mail-empty-states/preview-light.png" width="300" alt="Expressive Mail Empty States" /><br /><b><a href="extras/expressive-mail-empty-states">Expressive Mail Empty States</a></b> (Cue)<br /><sub>A mail screen where one envelope tells every empty state, with a working clear-space flow and compose box.</sub></td>
<td valign="top" width="33%"><img src="extras/morphing-pop-like-heart/preview-light.png" width="300" alt="Morphing Pop Like Heart" /><br /><b><a href="extras/morphing-pop-like-heart">Morphing Pop Like Heart</a></b> (Cue)<br /><sub>A like button whose heart squeezes into a drop, pops back past full size, and rolls the count beside it.</sub></td>
</tr>
</table>

### AI

<table>
<tr>
<td valign="top" width="33%"><img src="components/ai-edit-review/preview-light.png" width="300" alt="AI Edit Review" /><br /><b><a href="components/ai-edit-review">AI Edit Review</a></b> (Cue)<br /><sub>Review AI suggested edits to a journal note one by one, accept or reject each, with undo and a final text that always matches.</sub></td>
<td valign="top" width="33%"><img src="components/thinking-bot/preview-light.png" width="300" alt="ThinkingBot" /><br /><b><a href="components/thinking-bot">ThinkingBot</a></b> (Cue)<br /><sub>An AI thinking indicator: three dots and a rolling label, with a tiny bot that pops out to act each step.</sub></td>
<td valign="top" width="33%"><img src="components/voice-sand/preview-light.png" width="300" alt="Voice sand" /><br /><b><a href="components/voice-sand">Voice sand</a></b><br /><sub>A voice input box where a pile of dots moves with your voice and the dots fly up to become your words.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/cloud-voice-orb/preview-light.png" width="300" alt="Cloud Voice Orb" /><br /><b><a href="extras/cloud-voice-orb">Cloud Voice Orb</a></b> (Cue)<br /><sub>A voice call card with a cloudy WebGL orb that listens, thinks and speaks, and a Talk button that splits into Mute, Pause and End.</sub></td>
<td valign="top" width="33%"><img src="extras/minimal-ai-dev-workspace/preview-light.png" width="300" alt="Minimal AI Dev Workspace" /><br /><b><a href="extras/minimal-ai-dev-workspace">Minimal AI Dev Workspace</a></b> (Cue)<br /><sub>A quiet five-view workspace shell with a copilot chat that shows a reasoning block, plus repositories, pipelines, history and docs.</sub></td>
</tr>
</table>

### Landing

<table>
<tr>
<td valign="top" width="33%"><img src="components/feature-grid-showcase/preview-light.png" width="300" alt="FeatureGrid" /><br /><b><a href="components/feature-grid-showcase">FeatureGrid</a></b> (Cue)<br /><sub>A three card feature grid with a split line headline reveal, staggered fade up and a live mockup in each card.</sub></td>
<td valign="top" width="33%"><img src="extras/ascii-wordmark-footer-ripple/preview-light.png" width="300" alt="Ascii Wordmark Footer" /><br /><b><a href="extras/ascii-wordmark-footer-ripple">Ascii Wordmark Footer</a></b> (Cue)<br /><sub>A site footer with a giant wordmark drawn from ASCII characters that scramble on hover and ripple when the theme flips.</sub></td>
<td valign="top" width="33%"><img src="extras/diagonal-field-journal-scroll/preview-light.png" width="300" alt="Diagonal Field Journal Scroll" /><br /><b><a href="extras/diagonal-field-journal-scroll">Diagonal Field Journal Scroll</a></b> (Cue)<br /><sub>A pinned scroll story that drifts diagonally across three postage stamps while a dotted trail inks itself between them.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><br /><b><a href="extras/dot-matrix-charm-reveal">Dot Matrix Charm Reveal</a></b> (Cue)<br /><sub>A 3D metal charm on a physics chain that is drawn as glowing digits, then turns real.</sub></td>
<td valign="top" width="33%"><img src="extras/ferrum-infrastructure-saas-hero/preview-light.png" width="300" alt="Ink Infrastructure Hero" /><br /><b><a href="extras/ferrum-infrastructure-saas-hero">Ink Infrastructure Hero</a></b> (Cue)<br /><sub>An ink hero with a light sweep and a character-blur headline, with a rounded card that scrolls up over it.</sub></td>
<td valign="top" width="33%"><img src="extras/helix-ribbon-portfolio-scroll/preview-light.png" width="300" alt="Helix Ribbon" /><br /><b><a href="extras/helix-ribbon-portfolio-scroll">Helix Ribbon</a></b> (Cue)<br /><sub>A twisting 3D ribbon of poster cards that flows with scroll and drag around a giant word.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/lime-retainer-pricing-reserve-modal/preview-light.png" width="300" alt="Retainer Pricing and Reserve Modal" /><br /><b><a href="extras/lime-retainer-pricing-reserve-modal">Retainer Pricing and Reserve Modal</a></b> (Cue)<br /><sub>An editorial pricing block with a monthly plan, a team plan with a seats slider, and a waitlist modal that drifts in.</sub></td>
<td valign="top" width="33%"><img src="extras/nomad-studio-cinematic-intro/preview-light.png" width="300" alt="Cinematic Studio Intro" /><br /><b><a href="extras/nomad-studio-cinematic-intro">Cinematic Studio Intro</a></b> (Cue)<br /><sub>A hand-drawn mark, a draggable 3D pocket player and a camera dive into an infinite canvas of work tiles.</sub></td>
<td valign="top" width="33%"><img src="extras/orbit-welcome-pentagon-card/preview-light.png" width="300" alt="Orbit Welcome Pentagon Card" /><br /><b><a href="extras/orbit-welcome-pentagon-card">Orbit Welcome Pentagon Card</a></b> (Cue)<br /><sub>A square welcome card where five shader-painted orbs fly in, form a turning pentagon, then reveal the title and button.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/paper-fold-showcase/preview-light.png" width="300" alt="Paper Fold Showcase" /><br /><b><a href="extras/paper-fold-showcase">Paper Fold Showcase</a></b> (Cue)<br /><sub>A poster that bends toward the pointer, then folds like cloth from a corner and flips to the next chapter.</sub></td>
<td valign="top" width="33%"><img src="extras/split-panel-image-synced-faq-features/preview-light.png" width="300" alt="Split Panel Synced FAQ" /><br /><b><a href="extras/split-panel-image-synced-faq-features">Split Panel Synced FAQ</a></b> (Cue)<br /><sub>An accordion beside a soft blurred picture that cross-fades to match the open question.</sub></td>
<td valign="top" width="33%"><img src="extras/sticker-collage-peel-footer/preview-light.png" width="300" alt="Sticker Collage Peel Footer" /><br /><b><a href="extras/sticker-collage-peel-footer">Sticker Collage Peel Footer</a></b> (Cue)<br /><sub>A page that peels away on scroll to reveal a footer with contact columns, a giant wordmark and wiggling stickers.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/sticky-cascade-services-timeline/preview-light.png" width="300" alt="Sticky Cascade Services Timeline" /><br /><b><a href="extras/sticky-cascade-services-timeline">Sticky Cascade Services Timeline</a></b> (Cue)<br /><sub>A stack of sticky folder-tab cards that cascade as you scroll, followed by a blur-in about text and a timeline whose line fills with scroll.</sub></td>
</tr>
</table>

### Motion

<table>
<tr>
<td valign="top" width="33%"><img src="components/dot-matrix-cascade-typography/preview-light.png" width="300" alt="DotCascade" /><br /><b><a href="components/dot-matrix-cascade-typography">DotCascade</a></b> (Cue)<br /><sub>A word drawn as rows of round dashes on a canvas, with a wave that pulls them into dots and back.</sub></td>
<td valign="top" width="33%"><img src="components/line-by-line-scroll-reveal/preview-light.png" width="300" alt="LineReveal" /><br /><b><a href="components/line-by-line-scroll-reveal">LineReveal</a></b> (Cue)<br /><sub>A paragraph that splits into its real lines and rises line by line as it scrolls into view.</sub></td>
<td valign="top" width="33%"><img src="extras/cloth-card/preview-light.png" width="300" alt="Cloth Card" /><br /><b><a href="extras/cloth-card">Cloth Card</a></b> (Cue)<br /><sub>A print on woven cloth hanging from two pins that sways, ripples, can be dragged, and drops away on tap.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/drip-share/preview-light.png" width="300" alt="Drip Share" /><br /><b><a href="extras/drip-share">Drip Share</a></b> (Cue)<br /><sub>A picture that melts into a row of share buttons when you hold it, drawn with a liquid WebGL shader.</sub></td>
<td valign="top" width="33%"><img src="extras/fisheye-chromatic-card-grid/preview-light.png" width="300" alt="Fisheye Chromatic Card Grid" /><br /><b><a href="extras/fisheye-chromatic-card-grid">Fisheye Chromatic Card Grid</a></b> (Cue)<br /><sub>An infinite draggable grid of cards bent like a fisheye lens with color fringing at the edges.</sub></td>
<td valign="top" width="33%"><img src="extras/glassbutterfly-interactive-sculpture/preview-light.png" width="300" alt="Glass Butterfly" /><br /><b><a href="extras/glassbutterfly-interactive-sculpture">Glass Butterfly</a></b> (Cue)<br /><sub>A 3D glass butterfly that beats its wings, leans toward your pointer, spins when dragged and flutters on tap.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/interactive-card-sphere/preview-light.png" width="300" alt="Interactive Card Sphere" /><br /><b><a href="extras/interactive-card-sphere">Interactive Card Sphere</a></b> (Cue)<br /><sub>A draggable sphere of cards with soft blurred edges that settles one big hero card at the front.</sub></td>
<td valign="top" width="33%"><img src="extras/mouse-trail-image-bounce/preview-light.png" width="300" alt="Mouse Trail Bounce" /><br /><b><a href="extras/mouse-trail-image-bounce">Mouse Trail Bounce</a></b> (Cue)<br /><sub>Move the pointer and generated art tiles pop out under it, bounce on the floor and drop away.</sub></td>
<td valign="top" width="33%"><img src="extras/sketch-to-photo-reveal-slider/preview-light.png" width="300" alt="Sketch To Final Reveal Slider" /><br /><b><a href="extras/sketch-to-photo-reveal-slider">Sketch To Final Reveal Slider</a></b> (Cue)<br /><sub>A before and after slider that reveals a filled scene from its line drawing, with a divider that bends as it moves.</sub></td>
</tr>
<tr>
<td valign="top" width="33%"><img src="extras/stacked-deck-scroll-reveal/preview-light.png" width="300" alt="Stacked Deck Scroll" /><br /><b><a href="extras/stacked-deck-scroll-reveal">Stacked Deck Scroll</a></b> (Cue)<br /><sub>A pinned deck of cards that stack up on scroll, then fly out one by one to reveal the next.</sub></td>
</tr>
</table>
<!-- grid:end -->

## Credit

Many pieces started from the free components of [Cue](https://cuedesign.space), MIT, (c) 2026 Cue. Each of those files says so in its first line, and [CREDITS.md](CREDITS.md) lists them all. The license text is at the end of [LICENSE](LICENSE).

## License

MIT. See [LICENSE](LICENSE).
