package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "courses")
public class Course {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public String title;
  public String description;
  public int position;
  public boolean published;
  public boolean deleted;
}
