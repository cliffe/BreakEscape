# Rules for the owner decision page (one self-contained HTML file)

## Format
- Start with `<!DOCTYPE html>`.
- Include a viewport meta with width=device-width, and `<title>Lodge build decisions</title>`.
- Right after the title, add `<meta name="claude:search" content="...">`: 2-4 plain sentences, under 600 characters, on what the page is and what a reader does with it.
- Everything is inline: CSS, JS, and SVG diagrams. No remote images, fetch or iframes. Fonts may come only from fonts.googleapis.com.
- There is no Mermaid library, so convert every Mermaid or ASCII diagram into inline SVG or HTML rows. A simple flow is boxes and arrows in SVG with labels that don't overlap. Put each diagram in an overflow-x:auto wrapper.
- It must work at 400px and at 720px wide with no sideways page scroll: a side gutter of at least 16px, and min-width:0 on grid children. Tables use the .stack pattern on phones, with data-l on each cell.
- It must work in light and dark. Use the `:root{color-scheme:light dark;--bg:light-dark(...)}` pattern plus `:root[data-theme=light]` and `:root[data-theme=dark]` overrides, and give the body an explicit background.
- No alert, prompt, downloads or forms that submit. Copy buttons may use navigator.clipboard.writeText in a click handler, inside try/catch.
- Scripts: wrap them in `{ }`, put them last in body, and keep fixed text in the HTML.

## Voice and design
This is a document for a decision maker, the game's owner.
- **First screen:** the title, a 2-sentence conclusion or ask ("27 decisions across three features; my recommendation for each is marked; answer by …"), and ONE summary graphic. The graphic is a tally or map of the decisions grouped by feature, with each call as a chip and the recommended option marked.
- **Section links:** one row of links to PQ, T1 and Combat, sticky only above 900px.
- **Each decision:** headed by a statement of the call. Then: what the player experiences; an options table (option | what it means | effort S/M/L | risk | fun/fairness); the recommendation, visibly marked; and a snippet in `<pre>` with a Copy button if the source has one.
- **Text:** body 16-17px, under 70 characters a line, headings 32-52px, sentence-case labels.
- **Look:** the subject has a world of its own, a seaside cult lodge at night (fog, brass, sea-green, oxblood, candlelight). Use restrained colour fields: a deep sea-green or ink band for the top, warm paper below, and oxblood as the accent for "recommended". Use a serif display face suited to the 1920s-30s, such as Libre Caslon Display or Cormorant, plus a clean text face such as Inter or Source Sans 3. Keep it calm and readable; it's a working document.
- **Avoid:** emoji icons, tracked-capital eyebrows, 01/02/03 numbering, accent bars on cards, and purple gradients.
- **Give each decision a stable id** (for example `pq-cap`) so BE0 can relay answers as "pq-cap: a".
- **Answer sheet at the end:** a block listing every call id with its recommended option. Give it a Copy button, so the owner can paste "pq-cap: a, …" back with edits.
- **Keep every fact** from the three source files, and drop nothing that affects a choice. Note once, in a small line, that effort sizes are estimates.
