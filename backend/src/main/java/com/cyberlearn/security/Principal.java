package com.cyberlearn.security;

import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;

public class Principal {
  public static long uid() {
    return Long.parseLong(
        ((Jwt) SecurityContextHolder.getContext().getAuthentication().getPrincipal()).getSubject());
  }
}
