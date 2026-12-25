# Incident note

What people saw: stuttering by the afternoon, buttons that stopped answering by closing time, and a count that stayed wrong after Remove.
The cause: removed fish kept their timers and resize listeners, and stayed in the list. Work grew with every fish ever added, not with the fish on screen.
How it was proved: five rounds of adding and removing 10 fish left 50 timers and 50 listeners alive. The same test after the fix leaves none behind.
The fix: one loop, started and stopped by one function that knows every reason to rest: no fish, hidden page, reduced motion. Counting yields every few fish and can be cancelled.
What would have caught it: that same test, run before release: add, remove, then compare live timers, listeners and loops.
