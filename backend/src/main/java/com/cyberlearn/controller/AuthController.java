package com.cyberlearn.controller;

import com.cyberlearn.dto.request.Inputs.*;
import com.cyberlearn.dto.response.Views.*;
import com.cyberlearn.service.AuthService;
import jakarta.validation.Valid;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
  private final AuthService auth;

  @Value("${app.secure}")
  boolean secure;

  @Value("${app.demo}")
  boolean demo;

  public AuthController(AuthService auth) {
    this.auth = auth;
  }

  private String cookie(String value, long days) {
    return ResponseCookie.from("refresh", value)
        .path("/api/auth")
        .httpOnly(true)
        .secure(secure)
        .sameSite("Strict")
        .maxAge(Duration.ofDays(days))
        .build()
        .toString();
  }

  ResponseEntity<Auth> respond(AuthService.Session session) {
    return ResponseEntity.ok()
        .header("Set-Cookie", cookie(session.refresh(), 14))
        .body(session.auth());
  }

  @GetMapping("/config")
  Map<String, Boolean> config(@CookieValue(defaultValue = "") String refresh) {
    return Map.of("demo", demo, "session", !refresh.isBlank());
  }

  @PostMapping("/register")
  ResponseEntity<Auth> register(@RequestBody @Valid Register form) {
    return respond(auth.register(form));
  }

  @PostMapping("/login")
  ResponseEntity<Auth> login(@RequestBody @Valid Login form) {
    return respond(auth.login(form));
  }

  @PostMapping(value = "/refresh", headers = "X-CyberLearn=1")
  ResponseEntity<Auth> refresh(@CookieValue(defaultValue = "") String refresh) {
    return respond(auth.refresh(refresh));
  }

  @PostMapping(value = "/logout", headers = "X-CyberLearn=1")
  ResponseEntity<Void> logout(@CookieValue(defaultValue = "") String refresh) {
    auth.logout(refresh);
    return ResponseEntity.noContent().header("Set-Cookie", cookie("", 0)).build();
  }
}
