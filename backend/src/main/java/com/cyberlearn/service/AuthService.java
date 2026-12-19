package com.cyberlearn.service;

import com.cyberlearn.dto.request.Inputs.*;
import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.entity.*;
import com.cyberlearn.exception.Problem;
import com.cyberlearn.repository.*;
import com.github.benmanes.caffeine.cache.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.time.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class AuthService {
  public record Session(String refresh, Auth auth) {}

  private final Users users;
  private final Revisions revisions;
  private final Sessions sessions;
  private final BCryptPasswordEncoder bcrypt;
  private final JwtEncoder encoder;
  private final SecureRandom random = new SecureRandom();
  private final Cache<String, AtomicInteger> failures =
      Caffeine.newBuilder().maximumSize(20000).expireAfterWrite(Duration.ofMinutes(5)).build();
  private final String dummy;

  public AuthService(
      Users u, Sessions s, BCryptPasswordEncoder b, JwtEncoder e, Revisions revisions) {
    this.revisions = revisions;
    users = u;
    sessions = s;
    bcrypt = b;
    encoder = e;
    dummy = b.encode(UUID.randomUUID().toString());
  }

  private String digest(String value) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(value.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException(e);
    }
  }

  public User create(String name, String email, String password, String role) {
    if (password.getBytes(StandardCharsets.UTF_8).length > 72 || password.length() < 10)
      throw Problem.invalid("Пароль должен содержать от 10 символов до 72 байт");
    User u = new User();
    u.name = name.strip();
    u.email = email.toLowerCase(Locale.ROOT);
    u.passwordHash = bcrypt.encode(password);
    u.role = role;
    u.lastActive = Instant.now();
    users.saveAndFlush(u);
    if (role.equals("USER")) revisions.rankingChanged();
    return u;
  }

  public Session register(Register data) {
    if (users.findByEmail(data.email().toLowerCase(Locale.ROOT)).isPresent())
      throw Problem.conflict("Этот email уже зарегистрирован");
    return issue(create(data.name(), data.email(), data.password(), "USER"), UUID.randomUUID());
  }

  public Session login(Login data) {
    String email = data.email().toLowerCase(Locale.ROOT);
    var count = failures.get(email, k -> new AtomicInteger());
    if (count.get() >= 8) throw new Problem(429, "Повторите вход через пять минут");
    var u = users.findByEmail(email).orElse(null);
    if (data.password().getBytes(StandardCharsets.UTF_8).length > 72
        || !bcrypt.matches(data.password(), u == null ? dummy : u.passwordHash)
        || u == null) {
      count.incrementAndGet();
      throw new Problem(401, "Неверный email или пароль");
    }
    failures.invalidate(email);
    return issue(u, UUID.randomUUID());
  }

  private Session issue(User u, UUID sid) {
    Instant now = Instant.now();
    byte[] raw = new byte[48];
    random.nextBytes(raw);
    String value = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
    RefreshToken token = new RefreshToken();
    token.userId = u.id;
    token.family = sid;
    token.digest = digest(value);
    token.expires = now.plus(Duration.ofDays(14));
    sessions.save(token);
    var claims =
        JwtClaimsSet.builder()
            .issuer("cyberlearn")
            .subject(u.id.toString())
            .issuedAt(now)
            .expiresAt(now.plusSeconds(600))
            .claim("sid", sid.toString())
            .claim("role", u.role)
            .build();
    var jwt =
        encoder.encode(
            JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims));
    return new Session(value, new Auth(jwt.getTokenValue(), Me.of(u)));
  }

  @Transactional(noRollbackFor = Problem.class)
  public Session refresh(String raw) {
    var token = sessions.findByDigest(digest(raw));
    if (token == null || token.expires.isBefore(Instant.now())) throw Problem.denied();
    if (token.revoked) {
      sessions.revoke(token.family);
      throw Problem.denied();
    }
    token.revoked = true;
    return issue(users.findById(token.userId).orElseThrow(Problem::denied), token.family);
  }

  public void logout(String raw) {
    var t = sessions.findByDigest(digest(raw));
    if (t != null) sessions.revoke(t.family);
  }

  @Scheduled(fixedDelay = 3600000)
  public void cleanup() {
    sessions.deleteByExpiresBefore(Instant.now().minus(Duration.ofDays(14)));
  }
}
