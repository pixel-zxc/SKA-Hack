package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "lessons")
public class Lesson {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long sectionId;
  public String title;
  public String content;
  public String cardPrompt;
  public String cardAnswer;
  public int minutes;
  public int position;
  public boolean published;
  public boolean deleted;
}
