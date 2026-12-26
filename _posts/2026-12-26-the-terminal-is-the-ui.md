---
layout: post
title: "The Terminal Is the UI: A Headless Agent Orchestrator"
date: 2026-12-26 01:50:00 -0800
category:
  - Technical
tags:
  - AI
  - Agents
  - Terminal
license: CC-BY
---

*Lessons from T3 Code and Orca, rebuilt around Rex*

## A year with T3 Code

For most of 2026, my agent work ran through T3 Code. Credit where it's due: it pushed this whole category forward, and a lot of the agent-first ideas people treat as obvious now showed up there first. A few things I really liked:

- One front end for every harness on every server.
- An orchestration layer that handles context handoff between models and coordination across threads.
- A clean UI with the right tools built in (the inline HTML preview is great).
- Workflow logic that knows what needs my attention and what should just run.

After months of daily use, though, the mismatch between a general-purpose product and my own workflow started to get in the way:

- Things I rely on are missing because the creators have different priorities. LaTeX support is a good example: I respect the decision not to add it, but it's still how people write formulas in science.
- Meanwhile, it ships plenty of features I never touch. It stays impressively fast, yet the settings and configs inevitably pile up.

I forked it early on and quickly learned what it costs to keep a fork of a fast-moving app in sync. Other ADEs like Orca run into the same trade-offs.

## Back to the terminal

Around the end of 2026, a wave of new terminals showed up: Herdr, Rex, Tern, and others. With native multiplexing built in, they span local and remote machines in one window, let you embed a browser or file manager right inside a pane, and expose CLIs and APIs that scripts and agents can drive directly.

Going back to the terminal over a full GUI turned out to solve both problems at once. It's lighter and much easier to bend to my own workflow: adding or changing something usually means a short script or skill rather than maintaining a fork of an app. And each agent runs directly in its native TUI (Claude Code, Pi, or whatever comes next), so there's no wrapper forever chasing upstream features.

Around the same time, I read [@ErwinWu000](https://x.com/ErwinWu000)'s *How to Build a Multi-Agent Orchestrator from Scratch* ([Part 1](https://x.com/ErwinWu000/status/2127418399672463751), [Part 2](https://x.com/ErwinWu000/status/2128133510900883789)), the clearest breakdown of T3 Code and Orca I've seen. Reading those two posts made the next step obvious: decouple the orchestrator from the UI. If the terminal handles the workspace and each harness handles its own TUI, the orchestrator doesn't need a UI at all. By December, I had moved to a small headless orchestration layer. This post covers the ideas behind it, borrowing Erwin's vocabulary.

## How it works

### What I borrowed

Erwin breaks T3 Code and Orca down layer by layer. Most of my setup is just picking sides on the trade-offs he lays out:

- **CLI + Skill instead of MCP** (Orca's choice). Agents call the same CLI I use from their own shell, with per-session credentials and permissions. Skills load on demand (no upfront schema bloat), long text goes over stdin, and everything composes with Unix pipes.
- **Persistent mailboxes instead of an RPC tree** (Orca's choice). Every session has an inbox: mail wakes an idle agent, queues for a busy one, or reopens a closed one. Workers in the same task tree can talk to each other instead of routing every question through a coordinator. One rule I added: **never wait inside a turn.** Start the job or ask the question, register what should wake you up (a reply, a timer, or a check that passes), and end the turn.
- **One append-only log for state and memory.** Every message, turn, report, and wake-up goes into one database log, and current state is rebuilt from it. Full-text indexing turns that same log into shared memory that agents search before asking.
- **Hard gates in code, workflows in prompts.** As Erwin puts it: put guardrails in deterministic code and leave execution to the model. Identity, routing, and permissions are code; roles are just folders (a prompt, skills, tools, and a default harness/model), and a coordinator is just another role.

One thing I skipped is T3 Code's mid-thread context handoff between models. When I want to switch models, I just start a fresh session with a brief and let the shared log cover the history.

### Decoupled around Rex

T3 Code and Orca are full apps: they own the UI and drive the harnesses underneath. With Rex as the front end, the orchestrator can stay headless:

<pre class="mermaid">
%%{init: {
  "look": "handDrawn",
  "theme": "base",
  "themeVariables": {
    "fontFamily": "Excalifont, Comic Sans MS, cursive",
    "fontSize": "18px",
    "primaryColor": "#ffffff",
    "primaryTextColor": "#1e1e1e",
    "primaryBorderColor": "#1e1e1e",
    "lineColor": "#1e1e1e",
    "clusterBkg": "#ffffff",
    "clusterBorder": "#1e1e1e",
    "edgeLabelBackground": "#ffffff"
  },
  "flowchart": {
    "curve": "basis",
    "nodeSpacing": 60,
    "rankSpacing": 70,
    "wrappingWidth": 750,
    "padding": 12
  }
}}%%
flowchart TB
    subgraph T["Next-gen terminal: tabs · panes · many machines · badges · in-pane browser"]
        direction LR
        A["<span style='display: inline-block; width: 118px'>Claude Code<br/>(coordinator)</span>"]
        C["<span style='display: inline-block; width: 118px'>Claude Code<br/>(worker)</span>"]
        B["<span style='display: inline-block; width: 118px'>Pi<br/>(worker)</span>"]
    end

    O["<span style='padding: 0 58px'>Headless orchestrator: identity · mailboxes · wakeups · one log</span>"]

    A <--> O
    C <-->|"CLI<br/>hooks/extensions"| O
    B <--> O
</pre>

The terminal owns layout, machines, and attention. The harnesses own the conversation, tools, and permission prompts. The orchestrator owns the rest: who each agent is, where messages go, when an agent wakes, and what happened.

Rex makes this easy because almost everything it does is scriptable via its CLI and server API: sessions (`rex new`, `rex session`), tabs and panes (`rex run`, `rex split`), screen capture and interrupts (`rex capture`, `rex send-key`), event streams (`rex events`), remote servers (`-S`), and "needs attention" tab badges. In practice, the orchestrator only needs a handful of those (open/rename/close a tab, send an interrupt, find a pane, badge a tab), so plugging in another modern terminal like Herdr or Tern is just a small adapter.

### Interface around Rex

On top of Rex, the day-to-day workflow rests on three pieces:

- **Rex sessions for grouping and attention.** Each task tree gets its own Rex session, spawned workers open as tabs next to their parent across machines, and the session title tracks the root task. Attention flows up the same tree: a stuck worker asks its spawner, which handles what it can and escalates only what actually needs me. When a root session needs input, the harness signals Rex and the tab lights up. That way my attention scales with how many tasks I started, not how many agents are running.

  <pre class="mermaid">
%%{init: {
  "look": "handDrawn",
  "theme": "base",
  "themeVariables": {
    "fontFamily": "Excalifont, Comic Sans MS, cursive",
    "fontSize": "18px",
    "primaryColor": "#ffffff",
    "primaryTextColor": "#1e1e1e",
    "primaryBorderColor": "#1e1e1e",
    "lineColor": "#1e1e1e",
    "edgeLabelBackground": "#ffffff"
  },
  "flowchart": {
    "curve": "basis",
    "nodeSpacing": 45,
    "rankSpacing": 65,
    "padding": 12
  }
}}%%
flowchart BT
      W1["worker"] --> RA["root A"]
      W2["worker"] --> RA
      W3["worker"] -->|"asks spawner<br/>(answers or<br/>escalates)"| RB["root B"]
      RA --> U["you"]
      RB -->|"only root sessions ask<br/>you"| U
  </pre>

- **Native harness sessions, attached instead of driven.** In Part 2, Erwin lists three ways orchestrators drive harnesses downward (headless CLI, SDKs, ACP). All three make the orchestrator act as a client that has to re-render the UI. Instead, each agent runs as a normal TUI inside a Rex pane, with a thin hook or extension attached (Claude Code hooks, Pi extensions) to report turns and deliver mail cleanly without sending blind keystrokes into a pane. Two practical perks come with keeping sessions native:
  - **Full visibility and easy jump-in.** Every agent runs live right in front of me, shared with the orchestrator. I can glance at any pane to see what it's doing, or just start typing to steer it.
  - **Lower policy risk on subscriptions.** Model providers have gotten stricter about using subscription accounts through third-party wrappers, SDKs, or ACP bridges rather than their official CLIs. Running directly inside each vendor's own CLI avoids that gray area.
- **Artifacts + terminal browser for rich reports.** Long tables, diagrams, and interactive outputs are rough to read in scrolling terminal text. Agents write self-contained HTML artifacts and pop them open in the terminal browser next to the conversation, which brings back T3 Code's inline preview without tying the two tools together.

## Closing

The parts I don't own (the terminal, the harnesses, the models) keep improving, and my setup improves with them for free. The part I own stays small and fits my workflow exactly: it routes work, and it remembers.

{% include js-mermaid.html %}
