package com.cyberlearn.service;

import org.springframework.cache.annotation.CacheEvict;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

@Service("revisions")
public class Revisions {
  private final JdbcTemplate db;

  public Revisions(JdbcTemplate db) {
    this.db = db;
  }

  public long current(String scope) {
    return db.queryForObject("select version from revisions where scope=?", Long.class, scope);
  }

  @CacheEvict(
      value = {"courses", "sections", "lessons", "materials", "tests"},
      allEntries = true)
  public void contentChanged() {
    db.update("update revisions set version=version+1 where scope='content'");
  }

  @CacheEvict(value = "rank", allEntries = true)
  public void rankingChanged() {
    db.update("update revisions set version=version+1 where scope='rank'");
  }
}
