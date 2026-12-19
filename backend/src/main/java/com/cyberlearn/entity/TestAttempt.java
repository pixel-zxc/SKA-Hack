package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "test_attempts")
public class TestAttempt {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long userId;
  public Long testId;
  public java.time.Instant started;
  public java.time.Instant finished;
  public String snapshot;
  public String title;
  public int score;
  public int maximum;
  public int total;
  public int hits;
}
