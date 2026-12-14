# Help content: schema, Markdown subset, index

Format of the built-in help of the BLTZNXT IDE (HELP_PLAN.md, H3). The generator
`ide/scripts/help/build.js` checks every article against this file and builds the
index the help tab reads. This file is written in English like the content; the
plan around it is German.

## Layout

```text
ide/help/
├── SCHEMA.md               this file
├── en/<area>/<name>.md     articles, English first (complete)
├── de/<area>/<name>.md     German, article by article; missing ones fall back to English
├── examples/<name>.bb      examples shared by all languages
└── catalog/                checked metadata of plugins that may be missing (Steam)
```

`<area>` is free for the authors (`commands/3d`, `plugins/steam`, `network`). The ID is
what counts, not the file name: a German article has the same `id` as the English
one and may sit anywhere under `de/`.

## Front matter

Every article starts with a block between two lines `---`. One `key: value` per line,
lists as `[a, b, c]`. No nesting, no multi-line values, no YAML beyond this.

```markdown
---
id: command.loadmesh
kind: command
title: LoadMesh
symbol: LoadMesh
category: commands/3d/meshes
summary: Loads a mesh from a file and returns its handle.
compat: extended
since: 0.6.0
see: [command.loadanimmesh, command.freeentity, topic.gltf]
example: examples/loadmesh.bb
aliases: [glb, gltf, load model]
---
```

| Key | Required | Meaning |
|---|---|---|
| `id` | always | Stable, lower case, language-independent: `<kind-prefix>.<name>`, dots between parts. `command.loadmesh`, `keyword.select`, `constant.steameventquit`, `plugin.bltzsteam.steaminit`, `topic.network.multiplayer`, `tutorial.first-game`, `page.start`. Pattern `^[a-z][a-z0-9]*(\.[a-z0-9][a-z0-9_-]*)+$`. |
| `kind` | always | `command`, `keyword`, `constant`, `topic`, `tutorial` or `page`. |
| `title` | always | Shown as heading and in lists. For `command`, `keyword` and `constant` it equals `symbol`. |
| `symbol` | `command`, `keyword`, `constant` | The name as Blitz writes it, without type sign: `LoadMesh`, `Select`. F1, hover and the A–Z list find the article by it (case-insensitive). Unique per language. |
| `category` | all but `page` | Path in the topic tree, `/` between levels: `commands/3d/meshes`, `plugins/steam`, `language/control`. |
| `summary` | always | One sentence, plain text, at most 160 characters. Status bar, hover, search results. |
| `plugin` | plugin symbols | Plugin name as in `.bltzplug` (`bltzsteam`). The help shows missing / found / trusted / conflict from it. |
| `compat` | `command`, `keyword` | Relation to Blitz3D: `original` (as in Blitz3D), `extended` (more parameters or formats), `changed` (behaves differently), `new` (BLTZNXT only). |
| `since` | optional | BLTZNXT version that added or last changed the symbol (`0.8.0`). |
| `see` | optional | IDs of related articles. Every ID must exist. |
| `example` | optional | Path of a complete example, relative to `ide/help/` (`examples/loadmesh.bb`). Must exist. |
| `samples` | optional | Paths of existing programs, relative to the repository root (`samples/netchat/netchat.bb`). Must exist. |
| `aliases` | optional | Extra search terms: old names, misspellings, words a user might type (`DirectPlay`, `userlib`). |

Unknown keys are an error, so typos do not silently lose data.

## Body

After the front matter, Markdown from the subset below. No `#` heading in the body,
the title comes from `title`. Command articles use these `##` sections in this order
and leave out what does not apply:

1. `## Syntax`: one code block with the call as Blitz writes it, optional parts in `[ ]`.
2. `## Parameters`: a table `Parameter | Description`; defaults go into the description.
3. `## Returns`
4. `## Errors`: what fails and how (`0`, runtime error message).
5. `## Differences to Blitz3D`: required when `compat` is not `original`.
6. `## Example`: a short program. Every `blitz` block in this section must compile
   on its own; `ide/scripts/help/check-examples.js` checks that. Excerpts go into
   other sections, a longer program into `example`.
7. `## See also` is generated from `see`, do not write it.

## Markdown subset

Allowed:

- Paragraphs, `##` and `###` headings
- `*emphasis*`, `**strong**`, `` `code` ``
- Lists with `-` or `1.`, one level of nesting
- Fenced code blocks with a language: `blitz` (highlighted like the editor), `text`, `sh`, `bat`
- Tables (GitHub style, header row required)
- Block quotes for notes: `> **Note:** …`, `> **Warning:** …`
- Links: `[text](help:<id>)` to another article (the ID must exist), `[text](help:<id>#<heading>)`,
  and `https://` links to the web, which open in the system browser and are marked as external

Not allowed, the generator reports an error:

- Raw HTML of any kind, including comments
- Images (later, local files under `ide/help/images/` only)
- Relative or `file:` links, `http://`, `javascript:` and any other scheme
- Footnotes, task lists, definition lists, nested block quotes

## Output of the generator

`node ide/scripts/help/build.js` writes to `ide/public/help/` (not in Git). Vite serves
this folder in development and copies it into `ide/dist/help/` when building, so the
IDE reads it in both cases with `fetch('help/index.json')`. `npm run build` and
`npm run dev` call the generator first.

```text
ide/public/help/
├── index.json             all metadata, search terms, symbol snapshot
├── report.json            errors, warnings and coverage
└── <lang>/<id>.html       one sanitized HTML fragment per article and language
```

`index.json`:

```json
{
  "format": 1,
  "bltznxt": "0.11.0",
  "languages": ["en", "de"],
  "articles": {
    "command.loadmesh": {
      "kind": "command", "symbol": "LoadMesh", "category": "commands/3d/meshes",
      "plugin": null, "compat": "extended", "since": "0.6.0",
      "see": ["command.loadanimmesh"], "example": "examples/loadmesh.bb", "samples": [],
      "text": {
        "en": { "title": "LoadMesh", "summary": "Loads a mesh …", "headings": ["Syntax", "Parameters"] },
        "de": null
      }
    }
  },
  "symbols": { "loadmesh": "command.loadmesh" },
  "tree": [{ "name": "commands", "children": [] }],
  "search": { "en": [["loadmesh", "command.loadmesh", 10]] },
  "snapshot": {
    "compiler": "0.11.0",
    "commands": [{ "name": "LoadMesh", "signature": "( file$[,parent] )", "plugin": null }],
    "keywords": ["If"],
    "constants": [{ "name": "SteamEventQuit", "value": "5", "plugin": "bltzsteam" }]
  }
}
```

- `text.<lang>` is `null` when the language has no own version; the help then shows
  English and says so.
- `symbols` maps the lower-case symbol to the ID: the lookup for F1 and hover.
- `search` lists `[term, id, weight]` per language: symbol 10, title 8, alias 6,
  heading 3, word of the summary 2. The help tab ranks with it, no full text at runtime.
- `snapshot` is what the compiler said when the index was built (`+k`, `-plugin-list`
  without a source, plus the Steam catalog). The IDE uses it only when no compiler
  answers; then it shows "from help index <version>".
- The HTML fragments contain only `h2 h3 p em strong code pre ul ol li table thead
  tbody tr th td blockquote a`. Code blocks come as `<pre data-lang="blitz"><code>`;
  the help tab highlights them with the editor's own tokenizer (`monaco.editor.colorize`),
  the generator does not. Internal links are `<a data-help="<id>">` (with
  `data-anchor="<heading>"` for a section), external ones `<a href="https://…" data-external>`.

## Checks

Errors (the generator exits with 1):

- Front matter missing, unknown key, missing required key, invalid `id` or `kind`
- The same `id` twice in one language, the same `symbol` twice in one language
- An ID in `see` or in a `help:` link that does not exist
- `example` or `samples` path that does not exist
- Markdown outside the subset
- A German article whose `id` has no English article

Warnings (in `report.json`, error only with `--strict`):

- A built-in command or keyword of the compiler without an article (coverage)
- `compat` other than `original` without `## Differences to Blitz3D`
- An article for a symbol the compiler does not know (removed or misspelled)
