---
title: "V8 Memory and the Node Event Loop"
layout: post
date: 2026-07-28 00:10
description: "Why a Node.js callback can run late even when the file is ready. Explore V8 garbage collection and the event loop with two interactive guides."
tag:
- V8
- Node.js
- Garbage Collection
- Event Loop
blog: true
archived: true
jemoji:
---

Suppose I call `fs.readFile` and its callback runs 100 ms later. How much of that time did Node spend reading the file?

I can’t tell from those two timestamps. The read might have waited for a thread to become available. Or the data might have been ready while JavaScript was paused.

## The V8 heap

In the first guide, follow a young object through a garbage collection. Click inside either guide and press `↓` to advance one step.

<div class="interactive-explainer">
  <iframe src="{{ '/assets/files/v8-memory-and-the-node-event-loop/v8-memory.html' | relative_url }}"
          title="Interactive explainer: how V8 manages memory"
          loading="lazy"
          allowfullscreen></iframe>
  <div class="interactive-explainer-mobile">
    <span class="interactive-explainer-mobile__eyebrow">Interactive diagram</span>
    <strong>Explore how V8 manages memory</strong>
    <span>Open the guided animation in a full-screen, mobile-friendly view.</span>
    <a href="{{ '/assets/files/v8-memory-and-the-node-event-loop/v8-memory.html' | relative_url }}">Open interactive diagram <span aria-hidden="true">→</span></a>
  </div>
</div>

Imagine a server that creates an object for each request. After the response goes out, V8 can collect the object if it’s no longer reachable. Put it in a long-lived cache and V8 has to keep it alive.

That distinction matters during a minor garbage collection. The collector shown here, V8’s **Scavenger**, copies the young objects it can still reach. The more objects survive, the more it has to copy. Even if most die quickly, allocating faster fills the space sooner, so collections happen more often.

JavaScript pauses during a scavenge. Other work, like concurrent marking during a major collection, can happen while JavaScript runs.

The file itself adds another wrinkle. By default, the `fs.readFile` callback receives the data in a `Buffer`. Its bytes live outside the managed heap. If memory grows while `heapUsed` stays flat, check `process.memoryUsage().arrayBuffers`. With workers, `rss` covers the whole process, while the other figures describe the calling thread.

## The Node event loop

In step 6, the code schedules a timer before a Promise handler and a `nextTick` callback. Which one runs first?

<div class="interactive-explainer">
  <iframe src="{{ '/assets/files/v8-memory-and-the-node-event-loop/node-concurrency.html' | relative_url }}"
          title="Interactive explainer: how Node.js runs your code"
          loading="lazy"
          allowfullscreen></iframe>
  <div class="interactive-explainer-mobile">
    <span class="interactive-explainer-mobile__eyebrow">Interactive diagram</span>
    <strong>Explore how Node.js runs your code</strong>
    <span>Open the guided animation in a full-screen, mobile-friendly view.</span>
    <a href="{{ '/assets/files/v8-memory-and-the-node-event-loop/node-concurrency.html' | relative_url }}">Open interactive diagram <span aria-hidden="true">→</span></a>
  </div>
</div>

When I call `fs.readFile`, Node sends file operations to **libuv’s thread pool**. If all the threads are busy, those operations wait in line. Even a small read can end up behind expensive work like password hashing with `crypto.pbkdf2`.

Once the data is ready, the callback still needs a turn on the event loop that requested the read.

When there’s nothing ready to run, the loop thread can sleep in **poll**. An I/O completion can wake it. If that same thread is busy parsing a large JSON document, the callback has to wait for the parse to finish.

Even a series of tiny callbacks can keep the loop busy. At an ordinary callback boundary, Node drains the `process.nextTick` queue, then runs microtasks such as Promise handlers. That’s why step 6 shows **nextTick → Promise → timer**. At the top level of an ES module, the Promise handler runs before `nextTick` because module evaluation is already running as a microtask.

A function that keeps scheduling itself with `process.nextTick` can prevent the loop from returning to I/O altogether.

A **worker thread** can run that JSON parse on its own JavaScript heap and event loop. Moving the file read there won’t give it a new pool. All the event loops in a process share the same libuv pool.

## Where the two halves meet

Suppose the file data was ready after 80 ms. If the loop was asleep in poll, it could wake up then. If V8 had paused that loop’s JavaScript thread until the 100 ms mark, the callback would have spent the last 20 ms waiting even though the read was done.

Both guides simplify what happens inside V8 and libuv. When I see a slow read, the first question I’d ask is **what else ran late on the same loop?** If unrelated timers and socket callbacks slipped too, I’d look for synchronous work or a GC pause alongside the file timings.

## References

- [The Node.js event loop](https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick)
- [Node 20.3.0 release notes](https://nodejs.org/en/blog/release/v20.3.0)
- [libuv 1.45 event-loop implementation](https://github.com/libuv/libuv/blob/v1.45.0/src/unix/core.c)
- [libuv thread pool](https://docs.libuv.org/en/v1.x/threadpool.html)
- [Node worker threads and resource limits](https://nodejs.org/api/worker_threads.html)
- [Node process memory usage](https://nodejs.org/api/process.html#processmemoryusage)
- [Node cluster scheduling](https://nodejs.org/api/cluster.html#how-it-works)
- [V8's Orinoco garbage collector](https://v8.dev/blog/trash-talk)
- [Concurrent marking in V8](https://v8.dev/blog/concurrent-marking)
