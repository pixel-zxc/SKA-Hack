package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "achievements")
public class Achievement {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public String code;
  public String title;
  public String description;
}
