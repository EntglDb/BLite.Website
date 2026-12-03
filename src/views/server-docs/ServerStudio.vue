<template>
  <div class="doc-page">
    <h1>Studio</h1>
    <p class="lead">BLite.Server includes a Blazor Server admin UI on port <code>2628</code>, served by the same process: tenants, collections, documents, users, the key-value store and live server metrics. This page describes release 1.0.1.</p>

    <section>
      <h2>Enabling the Studio</h2>
      <p>The Studio is on in the default <code>appsettings.json</code> and in both installers, and off in the Docker image. Turn it on or off in configuration:</p>
      <pre><code>{
  <span class="keyword">"Studio"</span>: {
    <span class="keyword">"Enabled"</span>: <span class="keyword">true</span>
  }
}</code></pre>
      <p>or with an environment variable:</p>
      <pre><code>Studio__Enabled=<span class="string">true</span></code></pre>
      <p>The port is set by <code>Kestrel:Endpoints:Studio</code>. When the Studio sits behind a reverse proxy on its own host name, set <code>Studio:Host</code> to that name.</p>
      <div class="info-box">
        <div class="info-header">Exposure</div>
        <p>Anyone who reaches the Studio port can try admin keys against it. Keep it off the public internet unless you need remote administration.</p>
      </div>
    </section>

    <section>
      <h2>First-run setup</h2>
      <p>When no root key was configured, the Studio redirects to the setup wizard:</p>
      <pre><code>http://localhost:2628/setup</code></pre>
      <ol>
        <li>Enter a root API key or generate a random one, and confirm it.</li>
        <li>Save. The server creates the <code>root</code> user with all permissions on <code>*</code>.</li>
        <li>Copy the key from the confirmation page. It is not shown again.</li>
      </ol>
      <p>If <code>Auth:RootKey</code> is set at first start, the root user is created from it and the wizard is skipped.</p>
      <div class="warning-box">
        <div class="warning-header">Keep the root key</div>
        <p>Keys are stored only as hashes. A lost key cannot be recovered; another admin can rotate it from the Users page or with <code>AdminService.RotateKey</code> over gRPC.</p>
      </div>
    </section>

    <section>
      <h2>Signing in</h2>
      <p>Open <code>/login</code> and paste an API key; there is no username field. Only keys whose user is active and holds <code>Admin</code> on <code>*</code> are accepted.</p>
      <p>A successful sign-in sets an HTTP-only cookie, <code>blite_studio</code>, that lasts 7 days and is renewed while you use the Studio.</p>
    </section>

    <section>
      <h2>Pages</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Path</th><th>Page</th><th>What it does</th></tr>
          </thead>
          <tbody>
            <tr><td><code>/setup</code></td><td>Setup</td><td>Creates the root user on first run</td></tr>
            <tr><td><code>/login</code></td><td>Sign in</td><td>Admin key sign-in</td></tr>
            <tr><td><code>/</code></td><td>Dashboard</td><td>Live server metrics and a system database backup</td></tr>
            <tr><td><code>/tenants</code></td><td>Tenants</td><td>Provision and deprovision tenant databases, download backups</td></tr>
            <tr><td><code>/collections</code></td><td>Collections</td><td>List, create and drop collections; insert JSON documents</td></tr>
            <tr><td><code>/collection/{name}</code></td><td>Collection</td><td>Document count, ID type, indexes, vector source, time series, schema, BLQL queries</td></tr>
            <tr><td><code>/documents/{name}</code></td><td>Documents</td><td>Paged list with a JSON editor to edit and delete documents</td></tr>
            <tr><td><code>/kv</code></td><td>Key-value</td><td>Browse keys, set, edit and delete entries, purge expired ones</td></tr>
            <tr><td><code>/users</code></td><td>Users</td><td>Create users, rotate keys, revoke and delete users, edit permissions</td></tr>
            <tr><td><code>/embedding</code></td><td>Embedding</td><td>Load the ONNX embedding model, test embeddings, compare cosine similarity</td></tr>
          </tbody>
        </table>
      </div>
      <p>Collections and key-value pages take a tenant: <code>/collections/{databaseId}</code>, <code>/kv/{databaseId}</code>, or <code>?db=</code> on the collection and documents pages.</p>
    </section>

    <section>
      <h2>Dashboard</h2>
      <p>The dashboard samples the server every 10 seconds and shows:</p>
      <ul>
        <li><strong>System</strong> and <strong>Process</strong>: uptime, CPU, memory</li>
        <li><strong>GC and managed runtime</strong>: heap and collection counters</li>
        <li><strong>Traffic</strong>: requests per second and total RPCs</li>
        <li><strong>Query cache</strong>: hit ratio, hits and misses</li>
        <li><strong>Active transactions</strong>: open sessions</li>
        <li><strong>Storage</strong>: database file sizes</li>
        <li><strong>Maintenance</strong>: download a backup of the system database</li>
      </ul>
      <p>Sparklines draw from the last 72 samples, about 12 minutes. Each sample is also written to the system key-value store with a 2-hour TTL, so the history survives a restart.</p>
    </section>

    <section>
      <h2>Users</h2>
      <p>The Users page lists each user with its namespace, database and status. From it you can:</p>
      <ul>
        <li>create a user with an optional namespace and tenant database, and receive its key once</li>
        <li>rotate a key; the old key stops working immediately</li>
        <li>revoke a user, keeping the record, or delete it</li>
        <li>edit permission rules per collection, including an all-permissions rule on <code>*</code></li>
      </ul>
    </section>

    <section>
      <h2>Security notes</h2>
      <ul>
        <li>The Studio cookie only signs you in to the Studio. gRPC and REST calls still need an <code>x-api-key</code> header.</li>
        <li>The Studio uses the same Kestrel certificate as the other endpoints. With the default plain-HTTP configuration it is served over HTTP; use a TLS proxy or configure a certificate.</li>
        <li>Collections whose names start with <code>_</code> are reserved and need <code>Admin</code> permission.</li>
      </ul>
    </section>
  </div>
</template>
