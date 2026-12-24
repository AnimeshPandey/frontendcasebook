# Incident note

What people saw: by the afternoon the fish stuttered, and by closing time the buttons stopped answering. After Remove, the count was wrong.
The cause: removed fish were never stopped. Each kept its 16 ms timer and its resize listener, so the page ran one more timer for every fish ever added.
How it was proved: adding and removing 10 fish five times left 50 timers and 50 resize listeners alive. After the fix, both went back to where they started.
The fix: Remove takes fish out of the list and stops them. One animation loop moves every fish, measures the tank once, and stops when nobody can see it.
What would have caught it: a test that adds and removes fish, then checks that live timers and listeners are back where they started.
