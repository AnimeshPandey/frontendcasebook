# Rules for screens the assistant sends

Versions: The page draws version 1. The assistant sends only what a version 1 page can check, or a part with a fallback.
New types: A new type ships with a fallback made only of version 1 parts. The page never guesses how to draw a type it does not know.
Changing a type: Props are strict, so a new prop means a new version. An existing prop never changes what it means or allows.
Removing a type: Say so one version ahead, keep its fallback working, then remove it from the page and the assistant together.
Actions: book, refine and dismiss only. Each sends the action and every field once, and the reply is a run that ends.
