// An exercise on the guide of the same name. tests/unit/exercises.mjs runs the solution and checks the page.

export default {
  "slug": "streaming-through-your-server",
  "fn": "parseEvents",
  "write": {
    "starter": "function parseEvents(chunks) {\n  // Return [{ event, data }] for every event that is complete.\n  return [];\n}\n",
    "tests": [
      {
        "name": "one whole event",
        "call": "parseEvents",
        "args": [
          [
            "data: hi\n\n"
          ]
        ],
        "expected": [
          {
            "event": "message",
            "data": "hi"
          }
        ]
      },
      {
        "name": "split in the middle of a line",
        "call": "parseEvents",
        "args": [
          [
            "event: do",
            "ne\ndata: 1",
            "\n",
            "\n"
          ]
        ],
        "expected": [
          {
            "event": "done",
            "data": "1"
          }
        ]
      },
      {
        "name": "two data lines",
        "call": "parseEvents",
        "args": [
          [
            "data: a\ndata: b\n\n"
          ]
        ],
        "expected": [
          {
            "event": "message",
            "data": "a\nb"
          }
        ]
      },
      {
        "name": "a comment and a name",
        "call": "parseEvents",
        "args": [
          [
            ": ping\n\nevent: delta\ndata:x\n\ndata:  y\n\n"
          ]
        ],
        "expected": [
          {
            "event": "delta",
            "data": "x"
          },
          {
            "event": "message",
            "data": " y"
          }
        ]
      },
      {
        "name": "cut off before the blank line",
        "call": "parseEvents",
        "args": [
          [
            "data: a\n\ndata: b\n"
          ]
        ],
        "expected": [
          {
            "event": "message",
            "data": "a"
          }
        ]
      },
      {
        "name": "a name with no data",
        "call": "parseEvents",
        "args": [
          [
            "event: ping\n\ndata: z\n\n"
          ]
        ],
        "expected": [
          {
            "event": "message",
            "data": "z"
          }
        ]
      },
      {
        "name": "windows line ends, split between them",
        "call": "parseEvents",
        "args": [
          [
            "data: q\r",
            "\n\r\n"
          ]
        ],
        "expected": [
          {
            "event": "message",
            "data": "q"
          }
        ]
      },
      {
        "name": "a colon inside the data",
        "call": "parseEvents",
        "args": [
          [
            "data: {\"a\":1}\n\n"
          ]
        ],
        "expected": [
          {
            "event": "message",
            "data": "{\"a\":1}"
          }
        ]
      },
      {
        "name": "an empty data line still counts",
        "call": "parseEvents",
        "args": [
          [
            "data:\n\n"
          ]
        ],
        "expected": [
          {
            "event": "message",
            "data": ""
          }
        ]
      }
    ]
  }
};

export const solution = "function parseEvents(chunks) {\n  const events = [];\n  let event = '';\n  let data = [];\n  let rest = '';\n  for (const chunk of chunks) {\n    const lines = (rest + chunk).split('\\n');\n    // The last piece may be half a line. Keep it for the next chunk.\n    rest = lines.pop();\n    for (let line of lines) {\n      if (line.endsWith('\\r')) line = line.slice(0, -1);\n      if (line === '') {\n        if (data.length) events.push({ event: event || 'message', data: data.join('\\n') });\n        event = '';\n        data = [];\n        continue;\n      }\n      const colon = line.indexOf(':');\n      if (colon === 0) continue;\n      const field = colon < 0 ? line : line.slice(0, colon);\n      let value = colon < 0 ? '' : line.slice(colon + 1);\n      if (value.startsWith(' ')) value = value.slice(1);\n      if (field === 'event') event = value;\n      if (field === 'data') data.push(value);\n    }\n  }\n  return events;\n}";
