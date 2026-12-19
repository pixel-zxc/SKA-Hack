package com.cyberlearn.config;

import com.fasterxml.jackson.databind.JsonNode;
import java.time.Duration;
import java.util.*;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.cache.*;
import org.springframework.cache.annotation.CachingConfigurer;
import org.springframework.cache.interceptor.*;
import org.springframework.context.annotation.*;
import org.springframework.data.redis.cache.*;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.*;

@Configuration
public class Caching implements CachingConfigurer {
  @Bean
  @ConfigurationProperties("app.cache")
  Map<String, Duration> lifetimes() {
    return new HashMap<>();
  }

  @Bean
  CacheManager manager(RedisConnectionFactory redis) {
    var defaults =
        RedisCacheConfiguration.defaultCacheConfig()
            .disableCachingNullValues()
            .serializeValuesWith(
                RedisSerializationContext.SerializationPair.fromSerializer(
                    new Jackson2JsonRedisSerializer<>(JsonNode.class)));
    Map<String, RedisCacheConfiguration> configs = new HashMap<>();
    lifetimes().forEach((name, ttl) -> configs.put(name, defaults.entryTtl(ttl)));
    var writer =
        RedisCacheWriter.lockingRedisCacheWriter(
            redis,
            Duration.ofMillis(25),
            (k, v) -> Duration.ofSeconds(5),
            BatchStrategies.scan(250));
    return RedisCacheManager.builder(writer)
        .withInitialCacheConfigurations(configs)
        .disableCreateOnMissingCache()
        .build();
  }

  @Override
  public CacheErrorHandler errorHandler() {
    return new LoggingCacheErrorHandler();
  }
}
