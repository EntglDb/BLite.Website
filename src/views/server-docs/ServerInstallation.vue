<template>
  <div class="doc-page">
    <h1>Installation</h1>
    <p class="lead">BLite.Server ships as a Docker image, a Windows installer and a Linux tarball with a systemd installer. Every GitHub release publishes all three; the commands below use 1.0.1, the latest release.</p>

    <section>
      <h2>Docker</h2>
      <p>The image is published to GitHub Container Registry and Docker Hub with the version tag (no <code>v</code> prefix) and <code>latest</code>. It is built for <code>linux/amd64</code>.</p>
      <pre><code>docker pull ghcr.io/entgldb/blite-server:1.0.1
<span class="comment"># or: docker pull mrdevrobotentgldb/blite-server:1.0.1</span>

docker run -d \
  --name blite \
  -e Auth__RootKey=<span class="string">&lt;your-secret-key&gt;</span> \
  -p 2626:2626 \
  -p 2627:2627 \
  -v blite-data:/data \
  ghcr.io/entgldb/blite-server:1.0.1</code></pre>
      <p>The image declares <code>/data</code> as a volume and keeps the system database at <code>/data/blite.db</code> and tenant databases in <code>/data/tenants</code>. Mount a named volume or a host directory there, or the data goes away with the container.</p>
      <div class="warning-box">
        <div class="warning-header">Always set Auth__RootKey</div>
        <p>The Studio is disabled in the image, so the setup wizard is not reachable, and the bundled <code>appsettings.json</code> sets the root key to <code>ChangeMe!123</code>. Pass your own key with <code>Auth__RootKey</code> on first start. After that the root user lives in the system database and the variable is no longer read.</p>
      </div>
      <p>The container listens on plain HTTP; terminate TLS in a reverse proxy or ingress.</p>

      <h3>Docker Compose with the Studio</h3>
      <pre><code><span class="keyword">services</span>:
  <span class="type">blite</span>:
    <span class="keyword">image</span>: <span class="string">ghcr.io/entgldb/blite-server:1.0.1</span>
    <span class="keyword">restart</span>: <span class="string">unless-stopped</span>
    <span class="keyword">ports</span>:
      - <span class="string">"2626:2626"</span>   <span class="comment"># gRPC</span>
      - <span class="string">"2627:2627"</span>   <span class="comment"># REST</span>
      - <span class="string">"2628:2628"</span>   <span class="comment"># Studio</span>
    <span class="keyword">volumes</span>:
      - <span class="string">blite-data:/data</span>
    <span class="keyword">environment</span>:
      - <span class="string">Auth__RootKey=${BLITE_ROOT_KEY}</span>
      - <span class="string">Studio__Enabled=true</span>

<span class="keyword">volumes</span>:
  <span class="type">blite-data</span>:</code></pre>
      <p>Behind a reverse proxy that serves the Studio on its own host name, also set <code>Studio__Host</code> to that host name.</p>
    </section>

    <section>
      <h2>Windows installer</h2>
      <p>Download <code>blite-server-1.0.1-win-x64-setup.exe</code> from the <a href="https://github.com/EntglDb/BLite.Server/releases/latest" target="_blank" rel="noopener">latest release</a> and run it as Administrator. The wizard asks for:</p>
      <ul>
        <li>the gRPC, REST and Studio ports (defaults <code>2626</code>, <code>2627</code>, <code>2628</code>)</li>
        <li>a root API key of at least 16 characters</li>
        <li>the source URL required by AGPLv3 §13</li>
        <li>whether to enable the Studio (on by default)</li>
        <li>an optional <code>.pfx</code> certificate and password; with one, every endpoint switches to HTTPS</li>
      </ul>
      <p>It installs a self-contained build under <code>Program Files\BLite Server</code>, writes the answers to <code>appsettings.Production.json</code> in that folder, creates <code>data\tenants</code> there, and registers the <code>BLiteServer</code> Windows service with automatic start. Edit <code>appsettings.Production.json</code> and restart the service to change a setting.</p>
    </section>

    <section>
      <h2>Linux with systemd</h2>
      <p>Download the tarball from the release, extract it and run the installer as root:</p>
      <pre><code>tar -xzf blite-server-1.0.1-linux-x64.tar.gz
cd blite-server-1.0.1-linux-x64
sudo ./install.sh</code></pre>
      <p>The installer prompts for the same settings as the Windows wizard. For unattended installs pass them as options:</p>
      <pre><code>sudo ./install.sh --non-interactive \
  --root-key <span class="string">&lt;your-secret-key&gt;</span> \
  --grpc-port 2626 --rest-port 2627 --studio-port 2628 \
  --data-dir /var/lib/blite-server \
  --cert-path /etc/ssl/blite.pfx --cert-password <span class="string">&lt;password&gt;</span>   <span class="comment"># optional</span>
<span class="comment"># --no-studio disables the Studio, --source-url overrides the AGPL source URL</span></code></pre>
      <p>It then:</p>
      <ul>
        <li>creates the <code>blite</code> system user</li>
        <li>copies the self-contained binary to <code>/opt/blite-server</code></li>
        <li>uses <code>/var/lib/blite-server</code> for data (<code>blite.db</code> and <code>tenants/</code>)</li>
        <li>writes the settings to <code>/etc/blite-server/environment</code></li>
        <li>installs, enables and starts <code>blite-server.service</code></li>
      </ul>

      <h3>The service unit</h3>
      <pre><code>[<span class="type">Unit</span>]
<span class="keyword">Description</span>=BLite Server — self-hosted database (gRPC + REST + Studio)
<span class="keyword">After</span>=network-online.target
<span class="keyword">Wants</span>=network-online.target

[<span class="type">Service</span>]
<span class="keyword">Type</span>=notify
<span class="keyword">User</span>=blite
<span class="keyword">Group</span>=blite
<span class="keyword">WorkingDirectory</span>=<span class="string">/opt/blite-server</span>
<span class="keyword">ExecStart</span>=<span class="string">/opt/blite-server/BLite.Server</span>
<span class="keyword">EnvironmentFile</span>=<span class="string">-/etc/blite-server/environment</span>
<span class="keyword">Restart</span>=on-failure
<span class="keyword">RestartSec</span>=5s
<span class="keyword">NoNewPrivileges</span>=true
<span class="keyword">ProtectSystem</span>=full
<span class="keyword">ProtectHome</span>=true
<span class="keyword">ReadWritePaths</span>=<span class="string">/var/lib/blite-server</span>
<span class="keyword">TimeoutStartSec</span>=120
<span class="keyword">TimeoutStopSec</span>=30

[<span class="type">Install</span>]
<span class="keyword">WantedBy</span>=multi-user.target</code></pre>
      <p>Change a setting in <code>/etc/blite-server/environment</code>, then run <code>systemctl restart blite-server</code>. Logs are in <code>journalctl -u blite-server</code>. Once the server has started, the root key line in the environment file is no longer needed and can be removed.</p>
    </section>

    <section>
      <h2>Configuration</h2>
      <p>Settings come from <code>appsettings.json</code> next to the binary, then <code>appsettings.Production.json</code>, then environment variables. These are the main sections and their 1.0.1 defaults:</p>
      <pre><code>{
  <span class="keyword">"Auth"</span>: { <span class="keyword">"RootKey"</span>: <span class="string">"ChangeMe!123"</span> },        <span class="comment">// root key used on first start; override it</span>
  <span class="keyword">"BLiteServer"</span>: {
    <span class="keyword">"DatabasePath"</span>:       <span class="string">"blite.db"</span>,       <span class="comment">// system database</span>
    <span class="keyword">"MaxPageSizeBytes"</span>:   <span class="number">16384</span>,            <span class="comment">// engine page size, a power of 2</span>
    <span class="keyword">"DatabasesDirectory"</span>: <span class="string">"data/tenants"</span>    <span class="comment">// tenant database files</span>
  },
  <span class="keyword">"Studio"</span>: { <span class="keyword">"Enabled"</span>: <span class="keyword">true</span> },              <span class="comment">// false in the Docker image</span>
  <span class="keyword">"Kestrel"</span>: {
    <span class="keyword">"Endpoints"</span>: {
      <span class="keyword">"Grpc"</span>:   { <span class="keyword">"Url"</span>: <span class="string">"http://*:2626"</span>, <span class="keyword">"Protocols"</span>: <span class="string">"Http2"</span> },
      <span class="keyword">"Rest"</span>:   { <span class="keyword">"Url"</span>: <span class="string">"http://*:2627"</span>, <span class="keyword">"Protocols"</span>: <span class="string">"Http1AndHttp2"</span> },
      <span class="keyword">"Studio"</span>: { <span class="keyword">"Url"</span>: <span class="string">"http://*:2628"</span>, <span class="keyword">"Protocols"</span>: <span class="string">"Http1AndHttp2"</span> }
    }
  },
  <span class="keyword">"Transactions"</span>: { <span class="keyword">"TimeoutSeconds"</span>: <span class="number">60</span> },    <span class="comment">// idle transactions roll back after this</span>
  <span class="keyword">"QueryCache"</span>: { <span class="keyword">"Enabled"</span>: <span class="keyword">true</span>, <span class="keyword">"MaxSizeBytes"</span>: <span class="number">67108864</span> },
  <span class="keyword">"Telemetry"</span>: { <span class="keyword">"Enabled"</span>: <span class="keyword">true</span>, <span class="keyword">"Otlp"</span>: { <span class="keyword">"Endpoint"</span>: <span class="string">""</span> } },  <span class="comment">// set an OTLP endpoint to export</span>
  <span class="keyword">"License"</span>: { <span class="keyword">"SourceUrl"</span>: <span class="string">"https://github.com/EntglDb/BLite.Server"</span> }
}</code></pre>

      <h3>Environment variables</h3>
      <p>Any setting can be overridden with an environment variable, using <code>__</code> between sections:</p>
      <pre><code>Auth__RootKey=<span class="string">my-secret-key</span>
BLiteServer__DatabasePath=<span class="string">/data/blite.db</span>
Studio__Enabled=<span class="string">true</span>
Transactions__TimeoutSeconds=<span class="string">120</span>
Kestrel__Certificates__Default__Path=<span class="string">/etc/ssl/blite.pfx</span></code></pre>
      <div class="note-box">
        <p>Leaving <code>License:SourceUrl</code> empty puts the server into restricted mode at startup: AGPLv3 §13 requires the source of a network service to be disclosed. The server exposes the URL at <code>/source</code> and <code>/.well-known/source</code> on every port.</p>
      </div>
    </section>

    <section>
      <h2>First run</h2>
      <p>If a root key was configured (Docker, either installer, or <code>Auth__RootKey</code>), the root user already exists: use that key in the <code>x-api-key</code> header or to sign in to the Studio.</p>
      <p>Otherwise open the Studio setup wizard:</p>
      <pre><code>http://localhost:2628/setup</code></pre>
      <p>Enter a root API key or generate one, confirm it and save. The key is shown once; store it before leaving the page.</p>
      <div class="info-box">
        <div class="info-header">Open mode</div>
        <p>Until a root user exists, the server accepts every request as a synthetic root user with all permissions. Do not expose a server in that state.</p>
      </div>
    </section>

    <section>
      <h2>Next</h2>
      <div class="next-links">
        <router-link to="/server/protocol" class="next-card">
          <h4>Protocol and API</h4>
          <p>Authentication, permissions, gRPC services and REST routes</p>
        </router-link>
        <router-link to="/server/studio" class="next-card">
          <h4>Studio</h4>
          <p>Sign in and manage tenants, users and data</p>
        </router-link>
      </div>
    </section>
  </div>
</template>
