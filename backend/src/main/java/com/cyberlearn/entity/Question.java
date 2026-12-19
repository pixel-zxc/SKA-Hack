package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "questions")
public class Question {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long sectionId;
  public String prompt;
  public String kind;
  public String difficulty;
  public String explanation;
  public int points;
  public boolean published;
  public boolean deleted;
}
