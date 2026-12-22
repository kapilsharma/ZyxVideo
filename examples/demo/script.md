# What is a message queue?

Target length: 60–90 seconds. Read each paragraph in order; a short pause between paragraphs is fine.
The text must match `narration` in `scenes.json` (small slips are tolerated, different sentences are not).

**s1 · title**
What is a message queue? It is a buffer that lets two services talk without waiting for each other.

**s2 · flow diagram (producer → queue → consumer)**
A producer sends messages to the queue. A consumer receives them later, at its own pace.

**s2b · image (diagram-offline.svg)**
Neither side needs the other to be online.

**s3 · table: Direct call vs queue**
Teams add a queue for three reasons. It decouples services, it absorbs traffic spikes, and it retries failed work.

**s4 · line chart: incoming requests**
Here is a traffic spike. Requests jump from two hundred to twelve hundred per second for a few minutes. Without a queue, the database would fall over.

**s5 · 3D chart: consumers vs backlog**
With a queue, the extra work simply waits. The backlog grows during the spike, then the consumers drain it once traffic calms down.

**s6 · code: producer**
In code, producing a message is one call. The order service saves the order, sends an event, and returns straight away.

**s7 · split: happy path vs crash before ack**
The consumer handles each message and then acknowledges it. If it crashes before the acknowledgement, the queue delivers the message again.

**s8 · bullets: Watch out for**
Queues have trade-offs. Expect duplicate deliveries, do not assume ordering, and monitor queue depth so you notice when consumers fall behind.

**s9 · title**
So, a message queue decouples your services, buffers load, and retries failures. That is the core idea.
