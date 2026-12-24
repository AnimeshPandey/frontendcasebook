# Incident note

What people saw: the tank slowed down over the day, then stopped answering clicks. Remove seemed to do nothing the second time.
The cause: a fish that left the tank kept running. Its timer and its resize listener were never removed, and it stayed in the list, so work grew all day.
How it was proved: the live timers after five rounds of add and remove went from 0 to 50. With the fix they stay at 0.
The fix: the tank owns the list, one loop and its size. Counting works in small pieces and can be cancelled.
What would have caught it: a test that counts timers, listeners and loops after removing everything.
