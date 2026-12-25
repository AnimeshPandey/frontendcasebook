# Public data

Other sites read these files, so their shape is a promise. The JSON Schema beside each one is checked against the built file in CI (`tests/static/assert-data-contracts.mjs`).

| URL | Schema | Read by |
|---|---|---|
| `/data/cases.json` | [cases.schema.json](cases.schema.json) | anmshpndy.com build |
| `/data/tracks.json` | [tracks.schema.json](tracks.schema.json) | anmshpndy.com build |
| `/data/questions.json` | [questions.schema.json](questions.schema.json) | the quiz builder at `/quiz/`, in the browser |
| `/data/symptoms.json` | [symptoms.schema.json](symptoms.schema.json) | the `find-case` skill in the casebook plugin |
| `/casebook-stats.json` | [stats.schema.json](stats.schema.json) | anmshpndy.com home page, in the browser |
| `/feed.json` | [JSON Feed 1.1](https://www.jsonfeed.org/version/1.1/) | feed readers |

Adding a field is safe: add it to the schema in the same change. Renaming or removing one breaks readers, so publish it under a new `version` and keep the old file until every reader has moved.
