---
title: "API Design Lessons from Building Libraries"
date: "2026-05-09T10:00:00Z"
description: "What building public libraries and SDKs taught me about binary compatibility, choosing defaults, and giving callers control."
tags:
- Libraries
- Open Source
- Software Engineering
blog: true
---

Building public libraries and SDKs has made me think twice about adding even one optional parameter.

People who need it can set it. Everyone else can ignore it. What could break?

## What am I shipping?

In an application, I can usually change a function and update its callers in the same pull request. With a library, most of those callers live in repositories I’ll never see.

Suppose I add a timeout to a Kotlin function.

```kotlin
// Before
fun connect(url: String)

// After
fun connect(
    url: String,
    timeoutMs: Long = 5_000
)
```

The existing Kotlin call `connect(url)` still compiles. If I rebuild the app in CI, all my tests might pass.

But on the JVM, I ship bytecode. An app compiled against the old JAR looks for a method that takes one argument. Swap in the new JAR without recompiling the app and that lookup fails with a `NoSuchMethodError`.

That’s the difference between [source and binary compatibility](https://kotlinlang.org/docs/api-guidelines-backward-compatibility.html#avoid-adding-arguments-to-existing-api-functions):

| Compatibility | What has to keep working |
| --- | --- |
| Source | Existing source still compiles. This applies when the library and its callers are always rebuilt together from source; there is no old binary to link against the new library. |
| Binary | Existing compiled callers still link. An app built against the old JAR looks for the one-argument method and fails with `NoSuchMethodError` if it is gone. |

I can keep the original method and have it call the new one with the default timeout. If the old timeout was five seconds, I’ve preserved both the signature and the behavior.

For a stable API under [Semantic Versioning](https://semver.org/), breaking changes require a major release. But a new version number doesn’t make migration any easier. I’d rather:

- Deprecate the old API.
- Show the smallest change needed to replace it.
- Leave unrelated changes for another day.

## How much should I decide for the caller?

Even when I can add an option safely, I still have to decide whether I should.

Jake Wharton gave me a useful way to think about this in [Slope-intercept library design](https://jakewharton.com/slope-intercept-library-design/). The intercept is how much you have to learn to get started. The slope is how quickly the complexity grows as your needs change. Both extremes have a cost:

- **Low intercept, steep slope:** a one-line API is great until changing a timeout means rewriting your networking code.
- **High intercept, shallow slope:** I don’t want to learn about retry policies, proxies, and HTTP engines just to make my first request.

I prefer to build the simple API out of components users can compose themselves.

In [`openai-kotlin`](https://github.com/aallam/openai-kotlin), you can create a client with just a token.

```kotlin
OpenAI(token)
```

That call builds an `OpenAIConfig` and passes it to `OpenAI(config)`. If you already have an HTTP engine you want to use, you can build that configuration yourself.

```kotlin
val config = OpenAIConfig(
    token = token,
    engine = engine
)
OpenAI(config)
```

You’ve taken over one decision. You still get all the other defaults.

Every public building block is another contract. My test for the design is to write two examples. How simple is the first call? When someone outgrows a default, how much of that first example can they keep?
