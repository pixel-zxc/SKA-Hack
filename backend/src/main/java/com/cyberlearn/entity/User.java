package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "users")
public class User {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public String name;
  public String email;
  public String passwordHash;
  public String role;
  public Long lastLessonId;
  public java.time.Instant lastActive;
  public int points;
}
