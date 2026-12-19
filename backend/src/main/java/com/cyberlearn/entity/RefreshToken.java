package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "refresh_tokens")
public class RefreshToken {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long userId;
  public String digest;
  public java.util.UUID family;
  public java.time.Instant expires;
  public boolean revoked;
}
