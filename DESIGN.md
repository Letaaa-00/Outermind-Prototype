---
name: OuterMind
description: A light, airy library for design references. Near-white, one light grotesque, soft-cornered images first.
colors:
  ground: "#fdfcfe"
  wash-top: "#f5f2fb"
  wash-bottom: "#fbf5f1"
  hairline: "#ece9f1"
  hairline-strong: "#dedae6"
  ink: "#24222b"
  ink-soft: "#3d3a46"
  muted: "#6b6774"
  matte: "#f3f1f7"
typography:
  display:
    fontFamily: "Aspekta, -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "40px"
    fontWeight: 300
    lineHeight: 1.05
    letterSpacing: "-0.04em"
  shelf-title:
    fontFamily: "Aspekta, -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "22px"
    fontWeight: 350
    letterSpacing: "-0.025em"
  nav:
    fontFamily: "Aspekta, -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
  tag:
    fontFamily: "DM Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    letterSpacing: "0.06em"
  body:
    fontFamily: "Aspekta, -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "13.5px"
    fontWeight: 400
    lineHeight: 1.5
  label:
    fontFamily: "DM Mono, ui-monospace, SFMono-Regular, Menlo, monospace"
    fontSize: "11px"
    fontWeight: 400
    letterSpacing: "0.06em"
  caption:
    fontFamily: "Aspekta, -apple-system, BlinkMacSystemFont, \"Segoe UI\", system-ui, sans-serif"
    fontSize: "12px"
    fontWeight: 400
    lineHeight: 1.4
rounded:
  image: "12px"
  control: "10px"
  pill: "999px"
spacing:
  shelf-gap: "64px"
  tile-gap: "24px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.ground}"
    rounded: "{rounded.pill}"
    padding: "0 18px"
  tile-image:
    backgroundColor: "{colors.matte}"
    rounded: "{rounded.image}"
---

# Design System: OuterMind

## Overview

Light and airy. The page is near-white, the type is light, and the images carry the color. The sidebar sits on a barely-there lilac-to-peach wash (after Daybreak's hero); content sits on clean near-white. Structure comes from whitespace and hairlines, not boxes. Direction taken from the owner's reference set: Daybreak, GRFN, Jacky Boehm, Mitte, Siddharth Arun's design log and 1000.tools. The owner found an earlier warm cream version too warm.

This is an Operate surface (a tool people work in). The direction contributes type, palette, density and one signature move. It never changes the layout, navigation or controls, which stay standard.

**Signature move:** under every image, a small outlined mono tag for the kind (FLOW, TYPE, PALETTE) followed by the source in muted gray, as on the read.cv design log. Each shelf starts with a hairline and an index-style header (title and count left, link right), after GRFN's ruled sections.

## Colors

- **Ground** `#fdfcfe` is the page. The sidebar and frame carry a vertical wash from `#f5f2fb` to `#fbf5f1`.
- **Ink** `#24222b` is for text and the one primary button. **Muted** `#6b6774` is for secondary text (5.4:1 on the ground, 4.9:1 on the wash).
- **Hairline** `#ece9f1` separates regions; **hairline strong** `#dedae6` outlines controls. **Matte** `#f3f1f7` sits behind images.
- No accent color. Color comes from the references themselves.

## Typography

One family: Aspekta (with a size-matched Arial fallback, "Aspekta Fallback", so text does not shift while it loads) (free, OFL-1.1, self-hosted in `assets/fonts/`), the exact face used on the Daybreak reference. Tags use DM Mono, a free stand-in for the commercial ABC Diatype Mono on the read.cv design-log reference. The page title is fluid (clamp, 30px to 40px) so it fits narrower desktop windows. Hierarchy from size and gray, not weight: page title 40px at 300, shelf titles 22px at 350, navigation and body 13.5px, captions 12px, mono labels (tags, filter chips, section labels, counts) 11px, uppercase except counts. Navigation is body-sized and a step darker than muted gray, so the sidebar can be scanned. Nothing above 500 except where a control needs a selected state.

## Layout

Image-led grid, about 250px tiles with 24px gutters, 64px between shelves, generous page padding (44px top, 40px sides). A hairline opens each shelf; whitespace does the rest. The profile (avatar and name) sits at the bottom left of the sidebar. There is no wordmark at the top.

## Shapes

Images have 12px soft corners and no frame. Controls use 10px; the primary button is a pill. The sidebar is plain type with no icons; the current item is darker with a small ▸ marker. Controls are text tabs and hairline outlines.

## Do's and Don'ts

- Do let images sit directly on the page with a caption under them.
- Do keep controls quiet: text tabs and hairline outlines. The only filled shape is a primary call to action, and only when a view needs one.
- Don't add borders, fills or shadows around content to make it look finished.
- Don't warm the palette (no cream or tan) or add an accent color, a second typeface or bold headings.
- Don't write metadata in anything but muted gray at 12px; tags are the one mono, uppercase exception.
