<template>
  <div class="doc-page">
    <h1>Audit trail</h1>
    <p class="lead">A sink interface for insert, query, commit and slow-operation events, in-process counters, and <code>System.Diagnostics</code> spans for OpenTelemetry. When audit is not configured, each hook costs a null check.</p>

    <section>
      <h2>Overview</h2>
      <p>Call <code>ConfigureAudit</code> on a <code>BLiteEngine</code> or a <code>DocumentDbContext</code> right after constructing it. The options turn on three independent outputs:</p>
      <ul>
        <li><strong>Sink</strong>: your <code>IBLiteAuditSink</code> receives an event after every insert, every LINQ query on a typed collection, every transaction commit, and every operation slower than a threshold. Updates and deletes are not reported one by one; they show up in the commit that writes them.</li>
        <li><strong>Metrics</strong>: a <code>BLiteMetrics</code> instance with counters and averages, read without I/O.</li>
        <li><strong>Spans</strong>: <code>Activity</code> spans on the <code>BLiteDiagnostics.ActivitySource</code> (.NET 5 and later), which OpenTelemetry and Application Insights pick up.</li>
      </ul>
    </section>

    <section>
      <h2>Enabling the audit sink</h2>
      <pre><code><span class="keyword">using</span> BLite.Core.Audit;

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"mydb.blite"</span>);

engine.ConfigureAudit(<span class="keyword">new</span> <span class="type">BLiteAuditOptions</span>
{
    Sink                   = <span class="keyword">new</span> <span class="type">MyAuditSink</span>(),   <span class="comment">// your IBLiteAuditSink, or null</span>
    EnableMetrics          = <span class="keyword">true</span>,                <span class="comment">// populate engine.AuditMetrics</span>
    SlowOperationThreshold = <span class="type">TimeSpan</span>.FromMilliseconds(<span class="number">100</span>),
    EnableDiagnosticSource = <span class="keyword">true</span>,                <span class="comment">// emit Activity spans</span>
    ContextProvider        = <span class="keyword">null</span>                 <span class="comment">// null = AmbientAuditContext</span>
});</code></pre>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Option</th><th>Default</th><th>Effect</th></tr></thead>
          <tbody>
            <tr><td><code>Sink</code></td><td><code>null</code></td><td>Receives the audit events; <code>null</code> invokes no callbacks</td></tr>
            <tr><td><code>EnableMetrics</code></td><td><code>false</code></td><td>Populates <code>AuditMetrics</code> on the engine or context</td></tr>
            <tr><td><code>ContextProvider</code></td><td><code>null</code></td><td>Supplies the caller identity; <code>null</code> uses <code>AmbientAuditContext</code></td></tr>
            <tr><td><code>SlowOperationThreshold</code></td><td><code>null</code></td><td>Emits <code>OnSlowOperation</code> for inserts, queries and commits slower than this</td></tr>
            <tr><td><code>EnableDiagnosticSource</code></td><td><code>false</code></td><td>Emits <code>Activity</code> spans when a listener is attached</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Custom audit sink</h2>
      <p>Every method of <code>IBLiteAuditSink</code> has an empty default implementation, so a sink overrides only the events it needs. The methods run synchronously on the thread doing the work: queue anything slow.</p>
      <pre><code><span class="keyword">public sealed class</span> <span class="type">ChannelAuditSink</span> : <span class="type">IBLiteAuditSink</span>
{
    <span class="keyword">private readonly</span> <span class="type">Channel</span>&lt;<span class="keyword">string</span>&gt; _channel = <span class="type">Channel</span>.CreateUnbounded&lt;<span class="keyword">string</span>&gt;();

    <span class="keyword">public void</span> OnInsert(<span class="type">InsertAuditEvent</span> e) =&gt;
        <span class="comment">// e.TransactionId, e.CollectionName, e.DocumentSizeBytes, e.Elapsed, e.UserId</span>
        _channel.Writer.TryWrite(<span class="string">$"insert {e.CollectionName} by {e.UserId}"</span>);

    <span class="keyword">public void</span> OnCommit(<span class="type">CommitAuditEvent</span> e) =&gt;
        <span class="comment">// e.TransactionId, e.CollectionName, e.PagesWritten, e.WalSizeBytes, e.Elapsed, e.UserId</span>
        _channel.Writer.TryWrite(<span class="string">$"commit {e.TransactionId} by {e.UserId}"</span>);

    <span class="keyword">public void</span> OnSlowOperation(<span class="type">SlowOperationEvent</span> e) =&gt;
        <span class="comment">// e.OperationType (Insert, Query, Commit), e.CollectionName, e.Elapsed, e.Detail</span>
        _channel.Writer.TryWrite(<span class="string">$"slow {e.OperationType} on {e.CollectionName}: {e.Elapsed}"</span>);
}</code></pre>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Method</th><th>Called</th></tr></thead>
          <tbody>
            <tr><td><code>OnInsert(InsertAuditEvent)</code></td><td>After each document insert, typed or schema-less</td></tr>
            <tr><td><code>OnQuery(QueryAuditEvent)</code></td><td>After each LINQ query on a typed collection, with the strategy used (<code>IndexScan</code>, <code>BsonScan</code>, <code>FullScan</code>), the index name and the result count</td></tr>
            <tr><td><code>OnCommit(CommitAuditEvent)</code></td><td>After each transaction commit; <code>CollectionName</code> is empty when the commit spans several collections</td></tr>
            <tr><td><code>OnSlowOperation(SlowOperationEvent)</code></td><td>When an insert, query or commit exceeds <code>SlowOperationThreshold</code></td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Caller context</h2>
      <p>Each event carries a <code>UserId</code> taken from the context provider. The default, <code>AmbientAuditContext</code>, keeps it in an <code>AsyncLocal</code>, so a value set at the start of a request flows through every <code>await</code>:</p>
      <pre><code><span class="comment">// e.g. in ASP.NET Core middleware, before the request touches the database</span>
<span class="type">AmbientAuditContext</span>.CurrentUserId = httpContext.User.FindFirst(<span class="string">"sub"</span>)?.Value;</code></pre>
      <p>To read the identity from somewhere else, implement <code>IAuditContextProvider</code> and pass it as <code>ContextProvider</code>:</p>
      <pre><code><span class="keyword">public sealed class</span> <span class="type">HttpUserContextProvider</span> : <span class="type">IAuditContextProvider</span>
{
    <span class="keyword">private readonly</span> <span class="type">IHttpContextAccessor</span> _http;
    <span class="keyword">public</span> <span class="type">HttpUserContextProvider</span>(<span class="type">IHttpContextAccessor</span> http) =&gt; _http = http;

    <span class="keyword">public string</span>? GetCurrentUserId() =&gt; _http.HttpContext?.User.Identity?.Name;
}

engine.ConfigureAudit(<span class="keyword">new</span> <span class="type">BLiteAuditOptions</span>
{
    Sink            = sink,
    ContextProvider = <span class="keyword">new</span> <span class="type">HttpUserContextProvider</span>(httpContextAccessor)
});</code></pre>
      <p>A <code>null</code> identity is not an error: an embedded database has no authentication layer of its own.</p>
    </section>

    <section>
      <h2>Engine metrics</h2>
      <p>With <code>EnableMetrics = true</code>, <code>AuditMetrics</code> returns a <code>BLiteMetrics</code> whose counters are updated with interlocked operations; reading them does no I/O. It is <code>null</code> while metrics are off.</p>
      <pre><code><span class="keyword">var</span> m = engine.AuditMetrics!;
Console.WriteLine(<span class="string">$"Inserts:            {m.TotalInserts}  (avg {m.AvgInsertMs:F2} ms)"</span>);
Console.WriteLine(<span class="string">$"Index-scan queries: {m.TotalQueriesIndexScan}"</span>);
Console.WriteLine(<span class="string">$"BSON-scan queries:  {m.TotalQueriesBsonScan}"</span>);
Console.WriteLine(<span class="string">$"Full-scan queries:  {m.TotalQueriesFullScan}"</span>);
Console.WriteLine(<span class="string">$"All queries:        {m.TotalQueries}  (avg {m.AvgQueryMs:F2} ms)"</span>);
Console.WriteLine(<span class="string">$"Commits:            {m.TotalCommits}"</span>);</code></pre>
      <p>BLite.Server exposes engine metrics at <code>GET /api/v1/{dbId}/metrics</code> (requires the <code>Admin</code> permission).</p>
    </section>

    <section>
      <h2>OpenTelemetry spans</h2>
      <p>With <code>EnableDiagnosticSource = true</code>, BLite starts a <code>blite.commit</code> span for each commit and a <code>blite.query</code> span for each LINQ query, on the activity source named <code>"BLite"</code>. Spans are created only when a listener is attached. Register the source in your tracing setup:</p>
      <pre><code>services.AddOpenTelemetry()
    .WithTracing(b =&gt; b.AddSource(<span class="type">BLiteDiagnostics</span>.ActivitySourceName));</code></pre>
      <p>The activity source exists on .NET 5 and later targets; on <code>netstandard2.1</code> no spans are emitted.</p>
      <p>BLite.Server adds a span for every gRPC call through its <code>TelemetryInterceptor</code>. Configure its OTLP exporter in <code>appsettings.json</code>:</p>
      <pre><code><span class="string">"Telemetry"</span>: {
  <span class="string">"Enabled"</span>: <span class="keyword">true</span>,
  <span class="string">"ServiceName"</span>: <span class="string">"blite-server"</span>,
  <span class="string">"Otlp"</span>: { <span class="string">"Endpoint"</span>: <span class="string">"http://localhost:4317"</span> }
}</code></pre>
    </section>
  </div>
</template>
