package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "phishing_scenarios")
public class PhishingScenario {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public String sender;
  public String subject;
  public String message;
  public boolean phishing;
  public String signs;
  public String explanation;
}
