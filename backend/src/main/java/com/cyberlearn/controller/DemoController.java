package com.cyberlearn.controller;

import com.cyberlearn.dto.request.Inputs.Login;
import com.cyberlearn.dto.response.Views.Auth;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@ConditionalOnProperty(name = "app.demo", havingValue = "true")
public class DemoController {
  private final AuthController auth;

  @Value("${DEMO_USER_EMAIL}")
  String email;

  @Value("${DEMO_USER_PASSWORD}")
  String password;

  public DemoController(AuthController auth) {
    this.auth = auth;
  }

  @PostMapping(value = "/api/auth/demo", headers = "X-CyberLearn=1")
  ResponseEntity<Auth> demo() {
    return auth.login(new Login(email, password));
  }
}
