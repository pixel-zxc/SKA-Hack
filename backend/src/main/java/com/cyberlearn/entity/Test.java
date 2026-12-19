package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "tests")
public class Test {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long sectionId;
  public String title;
  public String description;
  public int maxAttempts;
  public boolean available;
  public boolean published;
  public boolean deleted;
}
