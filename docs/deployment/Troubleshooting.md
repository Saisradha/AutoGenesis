# Production Troubleshooting & Diagnostics

---

## 1. Quick Diagnostics Command

Run the automated health check script:
```bash
./scripts/healthcheck.sh
```

---

## 2. Common Production Issues & Resolutions

### Issue 1: Port Binding Conflict
- **Symptoms**: Docker container fails to launch due to `address already in use`.
- **Resolution**: Check port usage with `netstat -ano | findstr :5000` or `lsof -i :5000` and stop conflicting background processes.

### Issue 2: WebSocket Connection Failures
- **Symptoms**: Frontend workspace UI displays "Socket disconnected".
- **Resolution**: Verify Nginx reverse proxy configuration includes `Upgrade` and `Connection` headers for `/socket.io/`.
