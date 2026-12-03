<template>
  <div class="doc-page">
    <h1>Change data capture</h1>
    <p class="lead">Subscribe to the inserts, updates and deletes of a collection. Events are published after the transaction commits, one channel per subscriber, so a slow subscriber does not hold up the others.</p>

    <section>
      <h2>What CDC is for</h2>
      <p><code>Watch()</code> returns an <code>IObservable</code> of change events for one collection. Typical uses:</p>
      <ul>
        <li>Updating a UI when data changes</li>
        <li>Invalidating a cache</li>
        <li>Feeding an event-driven pipeline</li>
        <li>Writing an audit log</li>
      </ul>
    </section>

    <section>
      <h2>Basic usage</h2>
      <p>Both collection types have the same two overloads: <code>Watch(WatchOptions? options = null)</code> and <code>Watch(bool capturePayload)</code>. Without options an event carries only metadata (operation, id, transaction); with <code>capturePayload: true</code> it also carries the document.</p>
      <pre><code><span class="comment">// Typed: db is your DocumentDbContext subclass</span>
<span class="type">IObservable</span>&lt;<span class="type">ChangeStreamEvent</span>&lt;<span class="type">ObjectId</span>, <span class="type">User</span>&gt;&gt; users = db.Users.Watch(capturePayload: <span class="keyword">true</span>);

<span class="comment">// Schema-less: DynamicCollection</span>
<span class="keyword">var</span> orders = engine.GetOrCreateCollection(<span class="string">"orders"</span>);
<span class="type">IObservable</span>&lt;<span class="type">BsonChangeEvent</span>&gt; orderChanges = orders.Watch(capturePayload: <span class="keyword">true</span>);</code></pre>
      <p>BLite does not depend on System.Reactive. <code>IObservable&lt;T&gt;.Subscribe</code> takes an <code>IObserver&lt;T&gt;</code>; the lambda overloads (<code>Subscribe(e =&gt; …)</code>) and operators such as <code>Where</code> used below come from the <code>System.Reactive</code> package, or from a small extension method of your own.</p>
    </section>

    <section>
      <h2>Event types</h2>
      <p>A typed collection emits <code>ChangeStreamEvent&lt;TId, T&gt;</code>, a <code>DynamicCollection</code> emits <code>BsonChangeEvent</code>. Both are readonly structs:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Property</th><th>ChangeStreamEvent&lt;TId, T&gt;</th><th>BsonChangeEvent</th></tr>
          </thead>
          <tbody>
            <tr><td><code>Type</code></td><td><code>OperationType</code></td><td><code>OperationType</code></td></tr>
            <tr><td>Document id</td><td><code>DocumentId</code> (<code>TId</code>)</td><td><code>IdType</code> + <code>IdBytes</code></td></tr>
            <tr><td>Document</td><td><code>Entity</code> (<code>T?</code>)</td><td><code>Payload</code> (<code>BsonDocument?</code>)</td></tr>
            <tr><td><code>TransactionId</code></td><td><code>ulong</code></td><td><code>ulong</code></td></tr>
            <tr><td><code>CollectionName</code></td><td><code>string</code></td><td><code>string</code></td></tr>
            <tr><td><code>Timestamp</code></td><td><code>long</code> (UTC ticks)</td><td><code>long</code> (UTC ticks)</td></tr>
          </tbody>
        </table>
      </div>
      <p><code>Entity</code> and <code>Payload</code> are null when the payload was not requested, and for deletes.</p>
      <pre><code><span class="keyword">using var</span> subscription = db.Users.Watch(capturePayload: <span class="keyword">true</span>).Subscribe(change =&gt;
{
    <span class="keyword">switch</span> (change.Type)
    {
        <span class="keyword">case</span> <span class="type">OperationType</span>.Insert:
            Console.WriteLine(<span class="string">$"Inserted {change.DocumentId}: {change.Entity?.Name}"</span>);
            <span class="keyword">break</span>;
        <span class="keyword">case</span> <span class="type">OperationType</span>.Update:
            Console.WriteLine(<span class="string">$"Updated {change.DocumentId}"</span>);
            <span class="keyword">break</span>;
        <span class="keyword">case</span> <span class="type">OperationType</span>.Delete:
            Console.WriteLine(<span class="string">$"Deleted {change.DocumentId}"</span>);
            <span class="keyword">break</span>;
    }
});</code></pre>
    </section>

    <section>
      <h2>Filtering events</h2>

      <h3>By operation</h3>
      <pre><code><span class="comment">// System.Reactive: only inserts</span>
db.Users.Watch()
    .Where(c =&gt; c.Type == <span class="type">OperationType</span>.Insert)
    .Subscribe(change =&gt; { <span class="comment">/* ... */</span> });</code></pre>

      <h3>By document</h3>
      <pre><code><span class="comment">// Needs the payload: Entity is null otherwise</span>
db.Users.Watch(capturePayload: <span class="keyword">true</span>)
    .Where(c =&gt; c.Entity?.Age &gt; <span class="number">18</span>)
    .Subscribe(change =&gt;
    {
        Console.WriteLine(<span class="string">$"Adult user changed: {change.Entity!.Name}"</span>);
    });</code></pre>

      <h3>Masking the payload</h3>
      <p><code>WatchOptions</code> controls what the payload contains. Fields marked <code>[PersonalData]</code> (or registered with <code>HasPersonalData</code>) are masked by default:</p>
      <pre><code><span class="keyword">var</span> options = <span class="keyword">new</span> <span class="type">WatchOptions</span>
{
    CapturePayload = <span class="keyword">true</span>,
    RevealPersonalData = <span class="keyword">false</span>,          <span class="comment">// default: personal fields become "***"</span>
    ExcludeFields = [<span class="string">"internalNotes"</span>],     <span class="comment">// removed from the payload</span>
    <span class="comment">// IncludeOnlyFields = ["name", "status"] would deliver only these fields</span>
};

db.Users.Watch(options).Subscribe(change =&gt; { <span class="comment">/* ... */</span> });</code></pre>
      <p>On a <code>DynamicCollection</code> there is no type to read <code>[PersonalData]</code> from, so only <code>ExcludeFields</code> and <code>IncludeOnlyFields</code> apply.</p>
    </section>

    <section>
      <h2>Async processing</h2>
      <p>The callback is synchronous. An <code>async</code> lambda passed to <code>Subscribe</code> becomes <code>async void</code>: the subscriber does not wait for it, and an exception it throws is not observed. Catch inside the handler, or hand the event to a queue that a background task drains:</p>
      <pre><code><span class="keyword">var</span> queue = <span class="type">Channel</span>.CreateUnbounded&lt;<span class="type">ChangeStreamEvent</span>&lt;<span class="type">ObjectId</span>, <span class="type">User</span>&gt;&gt;();

<span class="keyword">using var</span> subscription = db.Users.Watch().Subscribe(change =&gt; queue.Writer.TryWrite(change));

<span class="keyword">await foreach</span> (<span class="keyword">var</span> change <span class="keyword">in</span> queue.Reader.ReadAllAsync(ct))
{
    <span class="keyword">await</span> SendNotificationAsync(change);
    <span class="keyword">await</span> UpdateCacheAsync(change);
}</code></pre>
    </section>

    <section>
      <h2>Disposing subscriptions</h2>
      <pre><code><span class="keyword">var</span> subscription = db.Users.Watch().Subscribe(change =&gt;
{
    <span class="comment">// Handle change</span>
});

<span class="comment">// Later: stop watching</span>
subscription.Dispose();</code></pre>
      <p>Disposing removes the subscriber's channel and stops its delivery task. When the last watcher of a collection is gone, writes to it stop producing events.</p>
    </section>

    <section>
      <h2>How delivery works</h2>
      <p>CDC uses one channel per subscriber:</p>
      <ul>
        <li><strong>After commit</strong>: a write records its event in the transaction. The events are published only when <code>CommitAsync</code> succeeds; a rollback or a write-write conflict discards them.</li>
        <li><strong>Per-subscriber channels</strong>: a dispatcher copies each event into every subscriber's own unbounded channel, and a task per subscriber calls its observer. A subscriber that blocks delays only its own events (<code>CdcScalabilityTests</code>).</li>
        <li><strong>Nothing to do without watchers</strong>: a write to a collection nobody watches creates no event. The document bytes are copied into the event only when at least one watcher asked for the payload.</li>
        <li><strong>Tested with 1,000 subscribers</strong>: a test subscribes 1,000 observers to one collection and checks that each receives every event.</li>
      </ul>
      <div class="warning-box">
        <div class="warning-header">Unbounded per-subscriber queues</div>
        <p>A subscriber that is slower than the write rate does not slow writers down, but its channel grows in memory until it catches up. Keep the callback short, or move the work to your own bounded queue.</p>
      </div>
    </section>

    <section>
      <h2>Full example</h2>
      <pre><code><span class="comment">// AppDbContext extends DocumentDbContext and exposes typed collections</span>
<span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">AppDbContext</span>(<span class="string">"mydb.blite"</span>);

<span class="comment">// Cache updater: needs the document</span>
<span class="keyword">var</span> cacheSubscription = db.Users.Watch(capturePayload: <span class="keyword">true</span>)
    .Subscribe(change =&gt;
    {
        <span class="keyword">if</span> (change.Type == <span class="type">OperationType</span>.Delete)
            cache.Remove(change.DocumentId);
        <span class="keyword">else</span>
            cache.Set(change.DocumentId, change.Entity);
    });

<span class="comment">// Audit trail: metadata is enough</span>
<span class="keyword">var</span> auditSubscription = db.Users.Watch()
    .Subscribe(change =&gt; auditQueue.Writer.TryWrite(<span class="keyword">new</span> <span class="type">AuditEntry</span>(
        <span class="keyword">new</span> <span class="type">DateTime</span>(change.Timestamp, <span class="type">DateTimeKind</span>.Utc),
        change.Type,
        change.DocumentId,
        change.TransactionId)));

<span class="comment">// Clean up on shutdown</span>
cacheSubscription.Dispose();
auditSubscription.Dispose();</code></pre>
    </section>

    <section>
      <h2>Good practice</h2>
      <ul>
        <li>Ask for the payload only when the handler needs the document; metadata-only events skip the copy and the deserialization.</li>
        <li>Filter early, so handlers run only for events they care about.</li>
        <li>Catch exceptions in the handler. One thrown from <code>OnNext</code> is passed to the observer's <code>OnError</code>, and a System.Reactive observer stops receiving events after that.</li>
        <li>Dispose subscriptions you no longer need.</li>
        <li>Keep the callback short and move I/O to a queue drained by a background task.</li>
      </ul>
    </section>
  </div>
</template>
