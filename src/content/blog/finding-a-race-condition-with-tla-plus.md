---
date: "2026-12-20T00:00:00Z"
title: "Finding a Race Condition with TLA+"
description: "A workspace switches to French, then reads English again. A small TLA+ model shows how a delayed cache fill can bring back an old setting."
tags:
- TLA+
- Caching
- Concurrency
blog: true
---

Imagine you change a workspace’s default language from English to French. You read the configuration back and get French. You read it again and get English. Nobody changed it back. Could that happen if every write succeeded and nothing expired?

I built a small model to find out. It has one configuration key, one update and three readers. I’ll use **V1** for the original setting (`en`) and **V2** for the new one (`fr`). The numbers tell us which value came first.

In this example, the application stores the configuration in PostgreSQL and caches it in Redis. On a cache miss, it reads the setting from PostgreSQL, caches a copy and returns it. The model describes this simplified design, not a particular deployed application.

## What should a read promise?

Here’s the rule I want. Once a reader has seen V2, **any read that starts afterwards must return V2**. A request already in flight can still return V1.

That rule applies across readers, not just to repeated reads by the same person. It is the contract I’m choosing to investigate here; a system that only promises eventual freshness might accept a stale read for longer.

To test it, I need three readers:

- **A** starts before the update and holds on to the old setting.
- **B** sees the update.
- **C** reads after B and tells me whether the value has gone backwards.

I used [TLA+](https://lamport.azurewebsites.net/video/videos.html) to describe the steps each reader and the writer can take. TLC, the model checker, explores different orders of those steps, including orders I might miss when writing a test by hand. The rule I want to hold in every reachable state is called an *invariant*.

The model stays small:

- **State:** one key, updated once from V1 to V2.
- **Readers:** three readers, each making one request.
- **Write order:** the writer saves to the database before publishing V2 to the cache.
- **Steps:** each modeled step happens atomically, and requests can interleave between steps.

These choices define what TLC can explore, so a result depends on how well they match the system we care about.

The most important modeling decision was where to let another request take a turn. Consider a cache miss.

```js
const config = await db.read(workspaceId);
await cache.set(workspaceId, config);
return config;
```

What if the language changes between those first two lines? If I model the whole function as a single step, TLC never gets to ask that question.

## Which read breaks the rule?

TLC found a way for the old setting to come back in seven steps. Watch what happens while A is holding the value it fetched from PostgreSQL.

This is a counterexample in the model: it shows that the modeled design permits this ordering, not that a particular production system has experienced it.

<figure style="margin: 1.5em auto; max-width: min(100%, 56rem)">
<!-- diagram:cache-sequence -->
<figcaption style="top: 0; margin-top: 1rem; font-size: 1.5rem">B reads French before A caches English.</figcaption>
</figure>

**C breaks the rule.** A started before anyone saw French, so it could still return English. C started after B had seen V2.

When a request starts, it records the highest version any reader has returned so far. That’s its `floor`. C returns 1 even though its floor is 2.

What if C had read just before A refilled the cache? TLC can explore both orders from the same point.

<figure style="margin: 1.5em auto; max-width: min(100%, 56rem)">
<!-- diagram:cache-order -->
<figcaption style="top: 0; margin-top: 1rem; font-size: 1.5rem">Both leave Redis stale. Only one gives C a stale read.</figcaption>
</figure>

<details>

<summary style="display: list-item; cursor: pointer; color: var(--color-accent)">Run the TLA+ model and inspect the trace</summary>

Save both files alongside `tla2tools.jar` from the [TLA+ tools v1.7.4 release](https://github.com/tlaplus/tlaplus/releases/tag/v1.7.4). I used Java 21.0.2 and TLC 2.19.

**CacheRace.tla**

```tla
---- MODULE CacheRace ----
EXTENDS Naturals
CONSTANTS OnlyIfEmpty, AllowExpiry
Readers == {"A", "B", "C"}
VARIABLES db, cache, published, stage, floor, version
state == <<db, cache, published, stage, floor, version>>

Init ==
  /\ db = 1 /\ cache = 0 /\ published = FALSE
  /\ stage = [s \in Readers |-> "idle"]
  /\ floor = [s \in Readers |-> 0]
  /\ version = [s \in Readers |-> 0]

Seen == IF \E s \in Readers :
             stage[s] = "done" /\ version[s] = 2
        THEN 2 ELSE 1

Visit(s) ==
  /\ stage[s] = "idle"
  /\ floor' = [floor EXCEPT ![s] = Seen]
  /\ version' = [version EXCEPT ![s] = cache]
  /\ stage' = [stage EXCEPT ![s] =
       IF cache = 0 THEN "miss" ELSE "done"]
  /\ UNCHANGED <<db, cache, published>>

Fetch(s) ==
  /\ stage[s] = "miss"
  /\ version' = [version EXCEPT ![s] = db]
  /\ stage' = [stage EXCEPT ![s] = "ready"]
  /\ UNCHANGED <<db, cache, published, floor>>

Fill(s) ==
  /\ stage[s] = "ready"
  /\ cache' = IF OnlyIfEmpty /\ cache # 0
              THEN cache ELSE version[s]
  /\ stage' = [stage EXCEPT ![s] = "done"]
  /\ UNCHANGED <<db, published, floor, version>>

SaveSetting ==
  /\ db = 1 /\ db' = 2
  /\ UNCHANGED <<cache, published, stage, floor, version>>

Publish ==
  /\ db = 2 /\ ~published
  /\ cache' = db /\ published' = TRUE
  /\ UNCHANGED <<db, stage, floor, version>>

Expire ==
  /\ AllowExpiry /\ cache # 0 /\ cache' = 0
  /\ UNCHANGED <<db, published, stage, floor, version>>

Next ==
  \/ SaveSetting \/ Publish \/ Expire
  \/ \E s \in Readers : Visit(s) \/ Fetch(s) \/ Fill(s)

TypeOK ==
  /\ db \in 1..2 /\ cache \in 0..2 /\ published \in BOOLEAN
  /\ stage \in [Readers -> {"idle", "miss", "ready", "done"}]
  /\ floor \in [Readers -> 0..2]
  /\ version \in [Readers -> 0..2]

SettingFreshness ==
  \A s \in Readers : stage[s] = "done" => version[s] >= floor[s]
====
```

**CacheRace.cfg**

```tla
CONSTANTS
  OnlyIfEmpty = FALSE
  AllowExpiry = FALSE
INIT Init
NEXT Next
INVARIANT TypeOK SettingFreshness
CHECK_DEADLOCK FALSE
```

On macOS or Linux, run TLC from the folder with all three files.

```bash
java -cp tla2tools.jar tlc2.TLC -workers 1 -metadir "$(mktemp -d)" CacheRace
```

Look for `Invariant SettingFreshness is violated`. In the final state, compare C’s entry in `version` with its entry in `floor`. Zero means empty or unset. The readers are interchangeable, so their names may differ in your trace.

The model ends once everyone has finished and no more actions are possible. I disabled deadlock checking to allow that stopping point. TLC still checks the types and freshness rule.

For the next two experiments, set `OnlyIfEmpty` to `TRUE` and rerun. Then keep it on and set `AllowExpiry` to `TRUE`. TLC can report any violating order. The earlier failure remains possible with expiry enabled.

</details>

Could the same thing happen in code? I used two promises to pause A after the database read and release it once B had returned. The database still held V2, but C got V1.

<details>

<summary style="display: list-item; cursor: pointer; color: var(--color-accent)">Reproduce the failed assertion in Node.js</summary>

Save this as `cache-race.mjs`. The two stores are variables in memory. This tests the ordering without relying on network delays or a running database; it does not test the behavior of a PostgreSQL and Redis deployment.

```js
// A late cache fill makes a later read go backward
import assert from 'node:assert/strict';

let database = 1;
let cache;

async function read(afterFetch = () => {}) {
  if (cache !== undefined) return cache;
  const snapshot = database;
  await afterFetch();
  cache = snapshot;
  return snapshot;
}

function updateConfig() {
  database = 2;
  cache = database;
}

const loaded = Promise.withResolvers();
const resume = Promise.withResolvers();

const a = read(() => {
  loaded.resolve();
  return resume.promise;
});

await loaded.promise;
updateConfig();
const b = await read();
assert.equal(b, 2);

resume.resolve();
assert.equal(await a, 1);
const c = await read();
assert.equal(database, 2);
console.log({ database, cache, b, c });
assert.equal(c, b);
```

Run the script with Node.js. I used version 24.13.1.

```bash
node cache-race.mjs
```

The last assertion fails with `1 !== 2`. To isolate the cause, remove just `cache = snapshot;` and rerun. A still returns V1, but C now gets V2. Skipping the fill entirely would defeat the purpose of caching a miss.

</details>

## What if we only fill an empty cache?

That would stop A from overwriting V2 in the first sequence. I changed the model to make the check and the fill a single atomic step, then ran TLC again.

**It still failed, even with expiry disabled.**

This time the writer saved V2 in PostgreSQL but hadn’t reached Redis yet. The order went like this:

1. B checked the empty cache.
2. Before B could fetch the setting, A filled the cache with V1.
3. B fetched V2 from PostgreSQL, saw the cache was full, and skipped the fill.
4. B returned V2.
5. C got English again.

<figure style="margin: 1.5em auto; max-width: min(100%, 56rem)">
<!-- diagram:cache-conditional-fill -->
<figcaption style="top: 0; margin-top: 1rem; font-size: 1.5rem">B returns V2, but the cache keeps V1.</figcaption>
</figure>

When I allowed entries to expire, TLC found another way through. In the original sequence, let V2 expire just after B reads it. Now A can fill the empty cache with V1. That requires A to outlive the cache entry, something the model allows. Whether that can happen in a real system depends on its cache TTL and request timeouts.

A regression test for the first sequence would pass. Rerunning the invariant showed me what I’d missed. I’d stopped an old read from overwriting a new value. I’d also stopped a new read from replacing an old one.
