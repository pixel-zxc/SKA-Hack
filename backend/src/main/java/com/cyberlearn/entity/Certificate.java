package com.cyberlearn.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "certificates")
public class Certificate {
  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;

  public Long userId;
  public Long courseId;
  public java.util.UUID number;
  public String name;
  public String title;
  public java.time.Instant issued;
}
