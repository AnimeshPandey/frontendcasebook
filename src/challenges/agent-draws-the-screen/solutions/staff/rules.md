# Rules for screens the assistant sends

Versions: Every run starts with screen.version and the types and actions this page draws. The assistant sends only those, or a part with a fallback.
New types: The page learns a type first and lists it; only then may the assistant send it there. Older pages get the fallback, built from version 1 parts.
Changing a type: Props are strict, so a new optional prop is a new version, and a new meaning is a new type.
Removing a type: Stop sending it, wait until no page in use lists it, then remove its maker.
Actions: The shop owns the list: book, refine, dismiss. Each sends every field once and waits for the reply. Nothing in an answer becomes a new action.
