package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "sections")
public class Section {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long courseId;
  public String title;
  public String description;
  public int position;
  public boolean published;
  public boolean deleted;
}
