<template>
  <div class="doc-page">
    <h1>BLite.Server</h1>
    <p class="lead">
      BLite.Server runs the BLite engine as a network service: a gRPC endpoint, a REST API and a
      Blazor admin UI in one ASP.NET Core process, with API-key authentication and one engine per
      tenant database. It is in preview; the latest release is 1.0.1, built on BLite 4.1.1.
    </p>

    <section>
      <h2>What it adds to the engine</h2>
      <p>
        BLite is embedded: it runs inside your .NET process and only that process opens the file.
        BLite.Server hosts the same engine behind a network interface so several clients, in
        several languages, can share one set of databases.
      </p>
      <ul>
        <li><strong>gRPC</strong> on port <code>2626</code>: the protocol of the official client SDKs, with streaming queries</li>
        <li><strong>REST API</strong> on port <code>2627</code>: JSON under <code>/api/v1</code>, with an OpenAPI document and a Scalar UI</li>
        <li><strong>Studio</strong> on port <code>2628</code>: a Blazor Server admin UI</li>
        <li><strong>Tenants</strong>: one database file and one <code>BLiteEngine</code> per tenant</li>
        <li><strong>API keys</strong> with per-collection permissions, namespaces and database isolation</li>
        <li><strong>BLQL</strong> queries over REST; LINQ-style query descriptors over gRPC</li>
        <li><strong>Transactions</strong> that span several write calls, each in its own engine session</li>
        <li><strong>Key-value store</strong> with TTL, over gRPC and REST</li>
      </ul>
    </section>

    <section>
      <h2>Release status</h2>
      <p>
        BLite.Server 1.0.1 (2026-04-03) references BLite <code>4.1.1</code>. Engine features released
        after that, including encryption at rest, the audit trail, GDPR primitives, full-text search
        and WAL sync modes, are not exposed by any server release.
      </p>
      <p>
        The server repository's main branch carries an untagged <code>2.0.0</code> commit on BLite
        5.0.0 that adds GDPR inspection and subject export, metrics and vacuum endpoints, and a
        Studio GDPR page. It has no GitHub release, Docker image or packages yet, so these pages
        describe 1.0.1. See the <router-link to="/server/version-matrix">version matrix</router-link>.
      </p>
    </section>

    <section>
      <h2>Architecture</h2>
      <p>One ASP.NET Core 10 host serves the three endpoints. Every operation goes through a registry that keeps one engine per database:</p>
      <pre><code>┌──────────────────────────────────────────────────────┐
│                     BLite.Server                     │
│                                                      │
│  ┌──────────┐   ┌─────────────────┐   ┌──────────┐   │
│  │   gRPC   │   │   REST /api/v1  │   │  Studio  │   │
│  │  :2626   │   │      :2627      │   │  :2628   │   │
│  └────┬─────┘   └─────────┬───────┘   └────┬─────┘   │
│       │                   │                │         │
│       └──────────┬────────┘                │         │
│                  ▼                         │         │
│         ┌────────────────┐                 │         │
│         │ EngineRegistry │◄────────────────┘         │
│         │  (singleton)   │                           │
│         └───────┬────────┘                           │
│                 │  one BLiteEngine per database      │
│                 ▼                                    │
│         ┌────────────────┐                           │
│         │  BLiteEngine   │  (embedded BLite core)    │
│         └────────────────┘                           │
└──────────────────────────────────────────────────────┘</code></pre>
    </section>

    <section>
      <h2>Endpoints</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Endpoint</th>
              <th>Default port</th>
              <th>Protocol</th>
              <th>Use</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>gRPC</strong></td>
              <td><code>2626</code></td>
              <td>HTTP/2</td>
              <td>Client SDKs. Streaming queries, bulk writes, transactions, key-value store, admin.</td>
            </tr>
            <tr>
              <td><strong>REST API</strong></td>
              <td><code>2627</code></td>
              <td>HTTP/1.1 and HTTP/2</td>
              <td>JSON CRUD and BLQL queries under <code>/api/v1</code>. OpenAPI at <code>/openapi/v1.json</code>, Scalar UI at <code>/scalar</code>.</td>
            </tr>
            <tr>
              <td><strong>Studio</strong></td>
              <td><code>2628</code></td>
              <td>HTTP/1.1 and HTTP/2</td>
              <td>Blazor Server admin UI for tenants, collections, documents, users and the key-value store.</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>The shipped configuration listens on plain HTTP. Put a TLS-terminating proxy in front, or give the Linux or Windows installer a certificate to switch every endpoint to HTTPS.</p>
    </section>

    <section>
      <h2>Key concepts</h2>

      <h3>Databases and collections</h3>
      <p>
        Each tenant database is a separate file served by its own <code>BLiteEngine</code>.
        The system database (key <code>""</code>, written <code>default</code> in REST paths)
        holds the reserved <code>_users</code> collection. Collections whose names start with
        <code>_</code> need <code>Admin</code> permission.
      </p>

      <h3>Namespaces</h3>
      <p>
        A user with a <code>Namespace</code> works inside a transparent prefix: the logical
        collection <code>orders</code> is stored as <code>tenant1:orders</code>. Several tenants
        can share one database without seeing each other's collections. A user with a
        <code>DatabaseId</code> is restricted to that tenant database.
      </p>

      <h3>API keys</h3>
      <p>
        Every request carries an API key in the <code>x-api-key</code> header, or in
        <code>Authorization: Bearer &lt;key&gt;</code> on REST. Keys are stored as SHA-256 hashes;
        the plaintext is shown once, when the key is created or rotated.
      </p>

      <h3>Open mode before setup</h3>
      <p>
        While the user store is empty, the server accepts every request as a synthetic root user
        with all permissions. The store stops being empty as soon as a root key exists: from the
        setup wizard, or from <code>Auth:RootKey</code> at first start.
      </p>
      <div class="warning-box">
        <div class="warning-header">Set your own root key</div>
        <p>The <code>appsettings.json</code> shipped with 1.0.1, including the Docker image, sets <code>Auth:RootKey</code> to <code>ChangeMe!123</code>. Unless you override it, for example with <code>Auth__RootKey</code>, the root user is created with that key on first start and the setup wizard is skipped.</p>
      </div>
    </section>

    <section>
      <h2>Next</h2>
      <div class="next-links">
        <router-link to="/server/installation" class="next-card">
          <h4>Installation</h4>
          <p>Docker, Windows installer, Linux with systemd</p>
        </router-link>
        <router-link to="/server/protocol" class="next-card">
          <h4>Protocol and API</h4>
          <p>Authentication, permissions, gRPC services, REST routes</p>
        </router-link>
        <router-link to="/server/studio" class="next-card">
          <h4>Studio</h4>
          <p>The Blazor admin UI</p>
        </router-link>
        <router-link to="/server/clients" class="next-card">
          <h4>Client SDKs</h4>
          <p>.NET, TypeScript and Java</p>
        </router-link>
        <router-link to="/server/version-matrix" class="next-card">
          <h4>Version matrix</h4>
          <p>Server, engine and client versions</p>
        </router-link>
      </div>
    </section>
  </div>
</template>
