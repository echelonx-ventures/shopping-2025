# Alerting & Incident Response

> **EasyShop E-Commerce Platform** — Alert rules, notification channels, runbooks, and escalation policy.

---

## 1. Alert Rules

| Rule ID  | Condition                              | Severity  | Evaluation Interval | For Duration |
|----------|----------------------------------------|-----------|---------------------|--------------|
| ERR-001  | Error rate > 5% over 5 min            | Critical  | 1 min               | 5 min        |
| LAT-002  | p99 latency > 2s over 5 min           | High      | 1 min               | 5 min        |
| DISK-003 | Available disk space < 10%            | Critical  | 5 min               | 10 min       |
| CPU-004  | CPU usage > 90% for 15 min            | Warning   | 5 min               | 15 min       |
| MEM-005  | Memory usage > 85% for 10 min         | Warning   | 5 min               | 10 min       |
| SVC-006  | Service endpoint returns 5xx > 1%     | Critical  | 1 min               | 3 min        |
| SVC-007  | Health check fails (service down)     | Critical  | 30 s                | 1 min        |
| DB-008   | DB connection pool exhausted (>90%)    | High      | 1 min               | 5 min        |
| QUEUE-09 | Queue length > 1000 messages          | High      | 1 min               | 5 min        |
| SSL-010  | SSL certificate expires in < 14 days  | Warning   | 6 h                 | —            |

### Severity Definitions

| Severity | Meaning                                   | SLA to acknowledge | SLA to resolve |
|----------|-------------------------------------------|--------------------|----------------|
| Critical | Service unavailable or data loss imminent | 5 min              | 30 min         |
| High     | Significant degradation                   | 15 min             | 2 h            |
| Warning  | Potential issue, needs investigation      | 1 h                | 8 h            |

---

## 2. Alert Channels

### 2.1 Email
- **Recipients**: `ops@easyshop.echelonxventures.org`, `dev@easyshop.echelonxventures.org`
- **Protocol**: SMTP via Hostinger (port 587, STARTTLS)
- **Format**: Plain text with severity prefix in subject line, e.g. `[CRITICAL] ERR-001 — High error rate detected`
- **Rate limit**: Max 5 emails per alert per hour

### 2.2 Slack Webhook
- **Workspace**: EasyShop Ops
- **Channel**: `#alerts`
- **Webhook URL**: `${{ secrets.SLACK_WEBHOOK_URL }}`
- **Format**: Slack Block Kit with severity colour coding
  - Critical → Red banner
  - High → Orange banner
  - Warning → Yellow banner
- **Mentions**: `@here` for Critical, `@channel` for Critical + > 10 min unresolved

### 2.3 PagerDuty
- **Service Name**: EasyShop Production
- **Integration**: Events API v2
- **Routing Key**: `${{ secrets.PAGERDUTY_ROUTING_KEY }}`
- **Deduplication Key**: `easyshop-{rule_id}`
- **Escalation Policy**: SRE Level 1 → SRE Level 2 → Engineering Manager
- **Only Critical and High alerts** trigger PagerDuty (Warning alerts go to Slack only)

---

## 3. Response Runbooks

### 3.1 ERR-001: High Error Rate (>5%)

**Symptoms**: Error rate spike in Grafana, degraded user experience, failed transactions.

**Steps**:
1. **Check dashboards**: Open Grafana → EasyShop Production → Error Rate panel
2. **Identify failing endpoint**: Filter by endpoint, status code, and service
3. **Check logs**:
   ```bash
   tail -n 200 /home/opc/easyshop/logs/*-error.log
   ```
4. **Check recent deployments**: Was a new version deployed in the last hour?
5. **Rollback if necessary**:
   ```bash
   cd /home/opc/easyshop && git revert HEAD && pm2 reload ecosystem.config.js
   ```
6. **Escalate to engineering** if root cause is not found within 15 min

### 3.2 LAT-002: High Latency (>2s p99)

**Symptoms**: Slow page loads, API timeouts, users reporting slowness.

**Steps**:
1. **Check latency panels**: Grafana → p50/p95/p99 latency per service
2. **Identify the slowest service**: Compare latency across all services
3. **Check database**:
   ```bash
   mysqladmin status -h $DB_HOST -u $DB_USER -p
   ```
4. **Check slow queries**: `SHOW FULL PROCESSLIST;` in MySQL
5. **Check Redis cache hit ratio**: `redis-cli INFO stats | grep hit_rate`
6. **Scale if needed**: Increase service instances / upgrade DB tier

### 3.3 DISK-003: Low Disk Space (<10%)

**Symptoms**: Services failing to write logs, uploads failing, application errors.

**Steps**:
1. **Check disk usage**:
   ```bash
   df -h
   du -sh /home/opc/easyshop/logs/
   ```
2. **Rotate and compress logs**:
   ```bash
   find /home/opc/easyshop/logs/ -name "*.log" -mtime +7 -exec gzip {} \;
   ```
3. **Remove old releases**:
   ```bash
   docker system prune -af --volumes   # if using Docker
   ```
4. **Clear PM2 logs**:
   ```bash
   pm2 flush
   ```
5. **If urgent**: Add temporary swap space or attach additional block volume

### 3.4 SVC-007: Service Down

**Symptoms**: Health check returns non-200, users see 502/503 errors, monitoring alerts fire.

**Steps**:
1. **Identify the service**: Check which health endpoint is failing
2. **Check PM2 process**:
   ```bash
   pm2 status
   pm2 logs <service-name> --lines 50
   ```
3. **Restart the service**:
   ```bash
   pm2 restart <service-name>
   ```
4. **Check system resources**:
   ```bash
   top -b -n1 | head -20
   free -m
   ```
5. **Check port availability**:
   ```bash
   ss -tlnp | grep <service-port>
   ```
6. **If down after restart**: Check for binding issues, DB connectivity, env vars
7. **Escalate**: If unresolved in 10 min → Page SRE Level 2

### 3.5 DB-008: Connection Pool Exhausted

**Steps**:
1. **Check active connections**:
   ```sql
   SHOW PROCESSLIST;
   SELECT COUNT(*) FROM information_schema.processlist;
   ```
2. **Kill idle connections**: `KILL <thread_id>;`
3. **Reduce pool size in all services** or scale up DB instance
4. **Set up connection pooling** (e.g. ProxySQL) if recurring

---

## 4. Escalation Policy

### Level 1 — SRE on-call
- **Hours**: 24/7
- **Response time**: Critical ≤ 5 min, High ≤ 15 min
- **Actions**: Diagnose, mitigate, rollback, restart
- **Handles**: 80% of incidents

### Level 2 — Senior SRE / Backend Lead
- **Escalated after**: 15 min unresolved Critical, 30 min unresolved High
- **Actions**: Deep debugging, DB scaling, code hotfix
- **Handles**: 15% of incidents

### Level 3 — Engineering Manager
- **Escalated after**: 1 h unresolved Critical
- **Actions**: Cross-team coordination, infrastructure changes, vendor support
- **Handles**: 5% of incidents

### Level 4 — CTO / VP Engineering
- **Escalated after**: 2 h unresolved Critical outage
- **Actions**: Business continuity decision, public communication

### Communication Cadence
| Time after alert | Update via       | Audience        |
|------------------|------------------|-----------------|
| 5 min            | Slack #alerts    | Operations      |
| 15 min           | PagerDuty notify | SRE team        |
| 30 min           | Email            | Engineering     |
| 1 h              | Email + Slack    | All stakeholders|
| Every 30 min     | Slack #alerts    | Status update   |

---

## 5. Maintenance & Testing

- **Alert rules reviewed**: Monthly
- **Runbook drills**: Quarterly (simulate ERR-001, SVC-007, DISK-003)
- **PagerDuty test notification**: Weekly (Monday 09:00 UTC)
- **Silence window**: Maintenance window can be set in Grafana → Alerting → Silences