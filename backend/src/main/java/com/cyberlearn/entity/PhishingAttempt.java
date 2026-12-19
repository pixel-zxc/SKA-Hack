package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "phishing_attempts")
public class PhishingAttempt {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long userId;
  public Long scenarioId;
  public boolean choice;
  public String selected;
  public boolean correct;
  public int earned;
  public java.time.Instant answered;
}
