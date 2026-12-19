package com.cyberlearn.security;

import com.github.benmanes.caffeine.cache.*;
import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.web.filter.OncePerRequestFilter;

public class RateFilter extends OncePerRequestFilter {
  private final boolean trustProxy;

  public RateFilter(boolean trustProxy) {
    this.trustProxy = trustProxy;
  }

  private final Cache<String, AtomicInteger> counters =
      Caffeine.newBuilder().maximumSize(50000).expireAfterWrite(Duration.ofMinutes(1)).build();

  private boolean over(String key, int max) {
    return counters.get(key, k -> new AtomicInteger()).incrementAndGet() > max;
  }

  @Override
  protected void doFilterInternal(
      HttpServletRequest req, HttpServletResponse res, FilterChain chain)
      throws IOException, ServletException {
    String path = req.getServletPath(), ip = req.getRemoteAddr();
    if (trustProxy && req.getHeader("X-Real-IP") != null) ip = req.getHeader("X-Real-IP");
    if (over(ip, 480)
        || (path.matches("/api/auth/(login|register|demo)") && over("login" + ip, 15))) {
      res.setStatus(429);
      res.setContentType("application/json;charset=UTF-8");
      res.getWriter().write("{\"message\":\"Слишком много запросов. Повторите через минуту\"}");
      return;
    }
    chain.doFilter(req, res);
  }
}
