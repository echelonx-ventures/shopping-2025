# Monitoring & Observability

> **EasyShop E-Commerce Platform** — Metrics, stack, dashboards, logs, and uptime monitoring.

---

## 1. Metrics to Track

### 1.1 Business / Application Metrics

| Metric              | Type      | Source                         | Why It Matters                        |
|---------------------|-----------|--------------------------------|---------------------------------------|
| Request Rate        | Gauge     | API Gateway / Nginx            | Traffic volume, scale decisions       |
| Error Rate          | Counter   | All services / Nginx           | Service health, bug detection         |
| p50 Latency         | Histogram | All API endpoints              | Typical user experience               |
| p95 Latency         | Histogram | All API endpoints              | Tail latency for most users           |
| p99 Latency         | Histogram | All API endpoints              | Worst-case performance                |
| Active Users        | Gauge     | User Service / Auth            | Platform load / concurrency           |
| Order Rate          | Counter   | Order Service                  | Business throughput                   |
| Payment Success Rate| Gauge     | Payment Service                | Revenue health                        |
| Cart Abandonment    | Gauge     | Redis / Session                | UX friction                           |

### 1.2 Infrastructure Metrics

| Metric                 | Type      | Source                      | Threshold          |
|------------------------|-----------|-----------------------------|--------------------|
| CPU Usage              | Gauge     | Node Exporter               | < 80% avg          |
| Memory Usage           | Gauge     | Node Exporter               | < 85%              |
| Disk Usage             | Gauge     | Node Exporter               | < 90%              |
| Disk I/O               | Gauge     | Node Exporter               | —                  |
| Network In/Out         | Counter   | Node Exporter               | —                  |
| DB Connection Pool     | Gauge     | MySQL Exporter              | < 80% of max       |
| DB Query Time          | Histogram | MySQL Exporter              | p95 < 500ms        |
| Redis Hit Rate         | Gauge     | Redis Exporter              | > 80%              |
| Queue Length           | Gauge     | RabbitMQ / Bull Exporter    | < 1000             |
| SSL Expiry Days        | Gauge     | Blackbox Exporter           | > 14 days          |

### 1.3 Service Health Metrics

| Metric             | Type    | Source              | Endpoint              |
|--------------------|---------|---------------------|-----------------------|
| Service Up         | Gauge   | Health endpoint     | `/health`             |
| Uptime             | Counter | PM2 / Systemd       | `pm2 status`          |
| Restart Count      | Counter | PM2                 | `pm2 jlist`           |
| Memory per Process | Gauge   | PM2                 | `pm2 monit`           |

---

## 2. Monitoring Stack

### 2.1 Prometheus + Grafana

| Component         | Purpose                          | Port      | Config Path                   |
|-------------------|----------------------------------|-----------|-------------------------------|
| Prometheus        | Metrics collection & alerting    | 9090      | `/etc/prometheus/prometheus.yml` |
| Grafana           | Visualization & dashboards       | 3000      | `/etc/grafana/grafana.ini`    |
| Node Exporter     | OS-level metrics                 | 9100      | `/etc/node_exporter/`         |
| MySQL Exporter    | Database metrics                 | 9104      | —                             |
| Redis Exporter    | Cache metrics                    | 9121      | —                             |
| Blackbox Exporter | Endpoint/SSL checks              | 9115      | —                             |

**Prometheus scrape config** (`/etc/prometheus/prometheus.yml`):
```yaml
scrape_configs:
  - job_name: 'easyshop-services'
    static_configs:
      - targets:
        - 'localhost:3001'  # user-service
        - 'localhost:3002'  # product-service
        - 'localhost:3003'  # order-service
        - 'localhost:3004'  # payment-service
        - 'localhost:3005'  # notification-service
        - 'localhost:3006'  # admin-config-service
        - 'localhost:3007'  # reviews-service
        - 'localhost:3008'  # currency-service
        - 'localhost:3009'  # language-service
        - 'localhost:3010'  # loyalty-service
        - 'localhost:3011'  # admin-seller-service
        - 'localhost:8000'  # ai-service
    metrics_path: '/metrics'

  - job_name: 'node'
    static_configs:
      - targets: ['localhost:9100']

  - job_name: 'mysql'
    static_configs:
      - targets: ['localhost:9104']

  - job_name: 'redis'
    static_configs:
      - targets: ['localhost:9121']
```

### 2.2 Health Endpoints

Each service exposes `/health` returning HTTP 200 with:
```json
{
  "status": "ok",
  "service": "user-service",
  "version": "1.0.0",
  "uptime": 123456,
  "db_connected": true,
  "redis_connected": true,
  "timestamp": "2025-01-01T00:00:00Z"
}
```

Aggregate health check (Nginx → API Gateway → all services):
```bash
curl -s https://api.easyshop.echelonxventures.org/health
```

---

## 3. Dashboard Layout Recommendations

### 3.1 Overview Dashboard (Ops Team)
- **Row 1**: Service uptime (12 services + API Gateway), overall error rate gauge
- **Row 2**: Request rate per service (bar chart), p50/p95/p99 latency (line chart, per service)
- **Row 3**: CPU / Memory / Disk (per host), network I/O
- **Row 4**: Alert firing panel, recent deployment annotations

### 3.2 Service Detail Dashboard (Developers)
- **Per-service row**: Request rate, error rate, latency distribution
- **DB panel**: Connection pool usage, query time, slow queries
- **Redis panel**: Hit rate, memory usage, command rate
- **Process panel**: Memory per PM2 process, restart events

### 3.3 Business Dashboard (Stakeholders)
- **Row 1**: Total orders (24h), revenue (24h), active users
- **Row 2**: Order breakdown by status, payment methods
- **Row 3**: Top products, conversion funnel (visit → cart → checkout → purchase)

### 3.4 Grafana Datasource Setup
1. Add Prometheus datasource → URL: `http://localhost:9090`
2. Import dashboards from JSON files in `monitoring/grafana-dashboards/`
3. Set up alerting: Grafana → Alerting → Contact points → Link to Slack & PagerDuty

---

## 4. Log Aggregation (ELK Stack)

### 4.1 Stack Components

| Component     | Purpose                         | Port      |
|---------------|---------------------------------|-----------|
| Filebeat      | Ship logs from all services     | —         |
| Logstash      | Parse and transform logs        | 5044      |
| Elasticsearch | Store and index logs            | 9200      |
| Kibana        | Search and visualize logs       | 5601      |

### 4.2 Filebeat Configuration (per service)

```yaml
# /etc/filebeat/filebeat.yml
filebeat.inputs:
  - type: log
    enabled: true
    paths:
      - /home/opc/easyshop/logs/*-error.log
      - /home/opc/easyshop/logs/*-out.log
    multiline:
      pattern: '^\d{4}-\d{2}-\d{2}'
      negate: true
      match: after

output.logstash:
  hosts: ["localhost:5044"]
```

### 4.3 Log Index Pattern (Kibana)

- **Index pattern**: `easyshop-*`
- **Log level field**: `log.level` (ERROR, WARN, INFO, DEBUG)
- **Service field**: `service.name`
- **Trace ID field**: `trace.id` (for distributed tracing)

### 4.4 Log Retention Policy

| Index Type         | Retention | Shrink | Delete After |
|--------------------|-----------|--------|-------------|
| ERROR logs         | 90 days   | No     | 90 days     |
| WARN logs          | 30 days   | Yes    | 30 days     |
| INFO logs          | 7 days    | Yes    | 7 days      |
| DEBUG logs         | 1 day     | No     | 1 day       |
| Nginx access logs  | 30 days   | Yes    | 30 days     |

---

## 5. Uptime Monitoring

### 5.1 External Monitoring (Synthetic Checks)

| Check Type       | Target URL                                | Interval | Regions               |
|------------------|-------------------------------------------|----------|-----------------------|
| Homepage         | `https://easyshop.echelonxventures.org`   | 1 min    | US, EU, Asia          |
| API Health       | `https://api.easyshop.echelonxventures.org/health` | 1 min | US, EU          |
| Login Flow       | `POST https://api/.../login`              | 5 min    | US                    |
| Checkout Flow    | `POST https://api/.../checkout`           | 5 min    | US                    |
| SSL Expiry       | `https://easyshop.echelonxventures.org`   | 6 h      | US                    |

### 5.2 Status Page

**Recommended**: Use [Upptime](https://upptime.js.org) (open-source, GitHub Actions based) or [Checkly](https://www.checklyhq.com/) (free tier available).

**Upptime setup**:
1. Fork [upptime/upptime](https://github.com/upptime/upptime)
2. Configure `.upptimerc.yml` with all EasyShop endpoints
3. Status page will be hosted at `https://status.easyshop.echelonxventures.org`
4. Subscribers get email/Slack notifications on status changes

**Alternatively**: [Better Uptime](https://betteruptime.com) — free plan with status page, SMS, email, and Slack alerts.

### 5.3 Ongoing Monitoring Tasks

| Task                         | Frequency | Tool              |
|------------------------------|-----------|-------------------|
| SSL certificate renewal      | Monthly   | Certbot / Let's Encrypt |
| Dependency vulnerability scan| Weekly    | `npm audit` + GitHub Dependabot |
| Load test                    | Monthly   | k6 or Artillery   |
| Disaster recovery drill      | Quarterly | Manual            |
| Audit alert rules            | Monthly   | Grafana / PagerDuty |