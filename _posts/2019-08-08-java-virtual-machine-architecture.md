---
title: "JVM Architecture"
layout: post
date: 2019-08-08 16:16
description: "Overview of Java 8 JVM architecture: class loading, runtime data areas, execution, JIT compilation, garbage collection, and JNI in HotSpot."
tag:
- Java
- JVM
blog: true
jemoji:
---

I wrote this article while learning how the JVM works. It describes the Java 8 JVM specification and the Java 8 HotSpot implementation; other JVMs can make different implementation choices. Java source files become portable bytecode when `javac` compiles them. A JVM loads the resulting `.class` files and executes their instructions. HotSpot can interpret bytecode or compile frequently used code into native machine code.

The [JVM specification](https://docs.oracle.com/javase/specs/jvms/se8/html/jvms-2.html) defines an abstract machine rather than a concrete implementation. It leaves decisions about memory layout, garbage collection, and native-code optimization to each implementation.

<figure class="text-center">
<div class="diagram-scroll">
{% include diagrams/jvm-architecture.svg %}
</div>
<figcaption class="caption">Java 8 JVM architecture overview. The diagram shows one implementation; the specification does not require this layout.</figcaption>
</figure>

## Class loading

A class goes through loading, linking, and initialization before it is used, although loading can happen earlier. The three stages are distinct, and the JVM may schedule them at different times.

### Loading

In Java 8 HotSpot, class loaders find class definitions and create their runtime representation:

* The **bootstrap loader** loads core Java classes from the bootstrap class path, which usually includes `rt.jar` in a Java 8 installation.
* The **extension loader** searches extension directories after delegating to its parent.
* The **application loader** searches the application class path after delegating to its parent.
* **Custom loaders** can choose different behavior. Parent delegation is the usual pattern, not a requirement, so the hierarchy above is typical rather than mandatory.

<figure class="text-center">
<div class="diagram-scroll">
{% include diagrams/jvm-class-loaders.svg %}
</div>
<figcaption class="caption">Typical Java 8 HotSpot class-loader hierarchy.</figcaption>
</figure>

### Linking

Linking connects the loaded class to the rest of the runtime in three stages:

| Stage | What happens | Key detail |
| --- | --- | --- |
| **Verification** | Checks that a class file is structurally correct and follows bytecode type rules. | Failure throws `VerifyError`. Basic file-format errors are caught earlier during loading. |
| **Preparation** | Allocates storage for static fields and sets them to their default values. | Java initializers do not run yet. |
| **Resolution** | Replaces symbolic references with direct references. | A JVM may resolve a reference when first needed instead of during initial linking. |

### Initialization

Initialization runs the class or interface initialization method, named `<clinit>` in bytecode, if it exists. For a class, the compiler builds this method from static field initializers and `static` blocks; interfaces can have `<clinit>` for field initializers but cannot contain `static` blocks. For example, `static int count = 42;` assigns `42` during initialization, after preparation first assigns `0`.

* **Triggers:** Creating an instance, invoking a static method, or accessing a nonconstant static field initializes the class or interface that declares the member. Reading a compile-time constant can avoid initialization.
* **Object creation:** Instance field initializers and constructors run when an object is constructed. Cloning and deserialization can create objects without running them.
* **Thread coordination:** The JVM coordinates initialization across threads, and a class or interface is initialized at most once per defining class loader. See the [initialization rules](https://docs.oracle.com/javase/specs/jvms/se8/html/jvms-5.html#jvms-5.5) for exact triggers, ordering, and failure behavior.

## Runtime data areas

The specification defines shared and per-thread data areas without prescribing their physical layout in memory.

| Area | Scope | Contents and details |
| --- | --- | --- |
| **Method area** | Shared | Per-class structures: runtime constant pool, field and method data, and method code. |
| **Heap** | Shared | All class instances and arrays. Each instance has its own instance fields; a class has one set of static fields. |
| **JVM stack** | Per thread | A stack of frames. Each method call creates a frame with local variables, an operand stack, and return and dynamic-linking information. The frame is removed when the call completes normally or abruptly. A stack can have a fixed size or grow dynamically; exceeding the stack limit throws `StackOverflowError`, and failure to create or expand a stack can throw `OutOfMemoryError`. |
| **PC register** | Per thread | Identifies the current JVM instruction for a nonnative method. Its value is undefined while the thread executes a native method. |
| **Native method stack** | Per thread | Used for native calls. The specification requires neither a separate native stack per Java thread nor a one-to-one mapping to operating-system threads; Java 8 HotSpot maps each Java thread to one native operating-system thread. |

**Metaspace** is HotSpot's Java 8 implementation for most class metadata. It uses native memory; static fields and interned strings live in the Java heap. The specification leaves the placement of static field values to the implementation.

<figure class="text-center">
<div class="diagram-scroll">
{% include diagrams/jvm-stack-frame.svg %}
</div>
<figcaption class="caption">A thread’s JVM stack contains a frame for each active method call.</figcaption>
</figure>

## Execution engine

### Interpreter and JIT compiler

The specification defines bytecode instruction behavior, while implementations choose how to execute it. HotSpot can run bytecode in two ways and moves from one to the other as code gets hot:

| Mode | How HotSpot uses it | Trade-off |
| --- | --- | --- |
| **Interpreter** | Executes bytecode as methods run. | Avoids initial compilation cost, but repeated execution costs more. |
| **JIT compiler** | Profiles running code and compiles selected methods or loops into native machine code. | Compilation takes time, and compiled code can be replaced or deoptimized when assumptions change. |

A JIT compiler is an implementation choice, not a JVM requirement. Interpretation favors fast startup; compiled code favors long-running throughput.

### Garbage collection

* **Finding unreachable objects:** HotSpot's collectors use tracing, following references from roots such as live stack references and static fields.
* **Reclaiming memory:** If no root reaches an object, the collector can reclaim its memory. Two objects that refer only to each other can both be reclaimed when no root reaches their cycle.
* **Specification scope:** The JVM specification does not require garbage collection or prescribe an algorithm. HotSpot's collectors differ in pause time, throughput, and memory use, and HotSpot runs garbage collection on internal threads separate from bytecode execution.

## Native code

* **JNI:** The Java Native Interface lets Java code call platform-specific native libraries, usually written in C or C++, and lets native code interact with the JVM.
* **Responsibility:** Native code must manage its own memory and safety.

> [!WARNING]
> A native crash can terminate the JVM.

## Threads

* **Application threads:** These threads execute Java code. The `main` thread invokes the program's `main` method, but other application threads are not necessarily created by it; a thread pool worker, for example, can create another thread.
* **HotSpot internal threads:** Java 8 HotSpot uses internal threads for tasks such as JIT compilation and garbage collection. Their names and counts depend on configuration and collector, and the JVM specification does not require the same internal threads in every implementation.

## Summary

* `javac` compiles source into portable bytecode.
* A Java 8 JVM loads, verifies, and initializes classes, manages runtime data, and executes instructions.
* HotSpot combines interpretation, JIT compilation, and garbage collection to balance startup time, throughput, pause time, and memory use.

## Useful commands

These commands and `-XX` options describe the Java 8 HotSpot toolchain, and availability varies by JDK build. `jps` and `jcmd` only see processes that the tool can inspect on the local machine.

| Command | Purpose |
| --- | --- |
| `javac` | Compile Java source files. |
| `javap -c ClassName` | Inspect bytecode instructions. |
| `jps` | List instrumented HotSpot JVMs visible to the tool. |
| `jcmd` | List visible Java processes and send diagnostic commands. |
| `jcmd [PID] help` | List commands supported by that JVM. |
| `jcmd [PID] GC.heap_dump <path>` | Write a heap dump. |
| `jcmd [PID] Thread.print` | Print thread stacks. |
| `-XX:+PrintCompilation` | Log HotSpot compilation activity. |
| `-XX:+UnlockDiagnosticVMOptions -XX:+PrintInlining` | Log HotSpot inlining decisions. |

> [!WARNING]
> `PrintInlining` is a diagnostic option and is not supported for production tuning.

## Sources

* [Java 8 JVM specification: runtime data areas](https://docs.oracle.com/javase/specs/jvms/se8/html/jvms-2.html#jvms-2.5)
* [Java 8 JVM specification: loading, linking, and initialization](https://docs.oracle.com/javase/specs/jvms/se8/html/jvms-5.html)
* [JEP 122: Remove the Permanent Generation](https://openjdk.org/jeps/122)
* [JVM Internals](https://blog.jamesdbloom.com/JVMInternals.html)
