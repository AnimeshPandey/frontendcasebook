# Rules for screens the assistant sends

Versions: This page draws version 1 of the parts in format.md, and nothing else.
New types: Every new type comes with a fallback made of version 1 parts, so this page shows that instead.
Changing a type: Props are strict. A prop this page does not know gets the whole part left out, so add props only in a new version.
Removing a type: Keep sending its fallback until no page in use draws it.
Actions: Only book, refine and dismiss. Book and refine send every field's value, once.
